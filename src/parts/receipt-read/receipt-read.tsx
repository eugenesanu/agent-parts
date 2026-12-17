'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Check } from 'lucide-react';

import { ReceiptIcon } from '@/parts/kit/icons';

import { CornerGlow, Finished, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './receipt-read.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Where on the photo a value was read: left, top, width and height, each a share of the photo from 0 to 1. The way an
 * OCR service hands back the box round a word, divided by the photo's size.
 */
export type PhotoBox = [number, number, number, number];

export interface ReceiptField {
  id: string;
  label: string;
  /** What is in the field. Empty until the agent reads it, and for good when the receipt does not have it. */
  value: string;
  /** Where on the photo the agent read the value, or what it based a guess on. Left out when it found nothing. */
  box?: PhotoBox;
  /** Why a person should look at the value before it is used: "The print is faded here". */
  check?: string;
  /** The readings the agent weighed, for a value it could not read for sure. One key each: a press takes that one. */
  options?: string[];
  /** Set once a person said a value to check is right. A second press on its mark takes it back. */
  checked?: boolean;
  /** Under a field the receipt does not have: what to add. */
  ask?: string;
  /** "you" once a person has typed in the field. */
  by?: 'agent' | 'you';
  /** Takes a whole row. The others share a row, two by two. */
  wide?: boolean;
}

export interface ReceiptPhoto {
  name: string;
  /** The photo's own size, in any unit: only its shape counts. */
  width: number;
  height: number;
  /** How far, in degrees, the receipt stood off straight in the photo as taken. It turns straight once its edges are found. */
  angle?: number;
}

export interface ReceiptReadProps {
  /** Without it, `words.title`. */
  title?: string;
  /** What the form is for: "To claim it back". */
  subtitle?: string;
  fields: ReceiptField[];
  /** Called with every field when a person types, picks a reading, or says a value is right. */
  onFieldsChange?: (fields: ReceiptField[]) => void;
  /** The photo the form is filled from. Null until one is dropped: the part shows where to drop it. */
  photo?: ReceiptPhoto | null;
  /** Called with a photo a person dropped on the card or chose. Read it, then fill the fields. */
  onPhoto?: (file: File) => void;
  /** False while the agent finds the receipt's edges: the photo stands as it was taken. True once it is squared. */
  squared?: boolean;
  /**
   * True while the agent reads the photo. Until its first value comes, a line sweeps down the photo and the empty
   * fields wait. Hand the values over one by one or all at once: those that come together land one after the other.
   */
  reading?: boolean;
  /** The field shown on the photo. Leave out to let the part keep it. */
  lit?: string | null;
  onLitChange?: (id: string | null) => void;
  /** A file held over the card. Leave out to let the part follow a drag itself. */
  dragging?: boolean;
  /** True once the form was sent. Leave out to let the part keep it. */
  sent?: boolean;
  /**
   * Called once with every field. Return the request and the key takes no second press until it has settled; left to
   * the part, the card folds once it went through.
   */
  onSend?: (fields: ReceiptField[]) => void | Promise<unknown>;
  /** What the row says after its words once the form was sent, softer: the total. */
  sentNote?: ReactNode;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /**
   * The photo, squared and cut to the receipt: an img, or anything drawn at the photo's shape. It is drawn twice, the
   * second time inside the lens.
   */
  children?: ReactNode;
}

const WORDS = {
  title: 'New expense',
  /** Where to drop a photo, before there is one. */
  drop: 'Drop a photo of the receipt',
  dropSub: 'Or take one with your phone. The agent fills the expense from it.',
  dropping: 'Drop it to fill the expense',
  choose: 'Choose a photo',
  /** The corner, while the agent finds the edges and reads. */
  reading: 'Reading',
  ok: 'Looks right',
  /** Under a field the receipt does not have, when the field says nothing of its own. */
  missing: 'Not on the receipt. Add it yourself.',
  /** For a screen reader, after a field: where its value came from. */
  fromPhoto: 'Read from the photo',
  /** Under a field once a person has answered its note, and for a screen reader. */
  you: 'Filled by you',
  checked: 'Checked by you',
  /** The name over a checked field's mark: a press puts the check back. */
  uncheck: 'Back to check',
  /** Under the form once the photo is read. */
  hint: 'Point at a field to see it on the receipt',
  /** The main key while fields still need a person: a press goes to the next one. */
  left: (count: number) => `See the ${count} left`,
  send: 'Add expense',
  sent: 'Expense added',
  photo: 'Photo',
};

type Status = 'empty' | 'agent' | 'check' | 'checked' | 'missing' | 'you';

function statusOf(field: ReceiptField, read: boolean): Status {
  // Emptied again, a field the receipt never had is missing as before.
  if (!field.value) return read && (field.by !== 'you' || !field.box) ? 'missing' : 'empty';
  if (field.by === 'you') return 'you';
  if (field.check) return field.checked ? 'checked' : 'check';
  return 'agent';
}

/** What still needs a person before the form can go. */
const waits = (status: Status) => status === 'empty' || status === 'missing' || status === 'check';

/** Where the photo stands on its table, in the table's own pixels. */
interface Geo {
  x: number;
  y: number;
  w: number;
  h: number;
  tw: number;
  th: number;
}

/** The lens over the photo: where it stands, how much it enlarges, and where the photo sits inside it. */
interface Lens {
  left: number;
  top: number;
  width: number;
  height: number;
  shiftX: number;
  shiftY: number;
  photoW: number;
  photoH: number;
  /** The photo inside is drawn once at its largest and scaled down to the zoom, so a glide never draws it again. */
  scale: number;
}

const LENS_MOST = 2.4;
/** One value lands this long after the one above it, when several come at once. */
const LAND_STEP = 130;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/**
 * A lens over the lit words, with a little of what stands round them, up to 2.4 times as large and never wider than
 * the table. It sits above the words, or under them when there is no room above.
 */
function lensOf(box: PhotoBox, geo: Geo): Lens {
  const bx = geo.x + box[0] * geo.w;
  const by = geo.y + box[1] * geo.h;
  const bw = box[2] * geo.w;
  const bh = box[3] * geo.h;
  const mx = geo.w * 0.035;
  const my = geo.h * 0.005;
  const rx = bx - mx;
  const ry = by - my;
  const rw = bw + mx * 2;
  const rh = bh + my * 2;
  const zoom = clamp((geo.tw - 24) / rw, 1.2, LENS_MOST);
  const width = rw * zoom;
  const height = rh * zoom;
  const above = by - height - 10;
  const top = above >= 10 ? above : clamp(by + bh + 10, 10, geo.th - 10 - height);
  return {
    left: Math.round(clamp(bx + bw / 2 - width / 2, 12, geo.tw - 12 - width)),
    top: Math.round(top),
    width: Math.round(width),
    height: Math.round(height),
    shiftX: Math.round((rx - geo.x) * zoom),
    shiftY: Math.round((ry - geo.y) * zoom),
    photoW: Math.round(geo.w * LENS_MOST),
    photoH: Math.round(geo.h * LENS_MOST),
    scale: zoom / LENS_MOST,
  };
}

const share = (value: number) => `${(value * 100).toFixed(3)}%`;

/** A sheet over the whole photo with an opening at a box: the outline of the photo, then the box the other way round. */
function cut(box: PhotoBox) {
  const [left, top, right, bottom] = [box[0], box[1], box[0] + box[2], box[1] + box[3]].map(share);
  return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${left} ${top}, ${left} ${bottom}, ${right} ${bottom}, ${right} ${top}, ${left} ${top})`;
}

/**
 * Types a value in, one letter after the other, with a caret, in a little over half a second at most. It waits its
 * turn first, so values that come together land one after the other.
 */
function Typed({
  text,
  wait,
  onStart,
  onDone,
}: {
  text: string;
  wait: number;
  onStart: () => void;
  onDone: () => void;
}) {
  const [count, setCount] = useState(0);
  const [begun, setBegun] = useState(false);
  const calls = useRef({ onStart, onDone });
  useLayoutEffect(() => {
    calls.current = { onStart, onDone };
  });
  const delay = useRef(wait);

  useEffect(() => {
    if (reducedMotion()) {
      calls.current.onStart();
      calls.current.onDone();
      return;
    }
    const tick = Math.min(30, 560 / Math.max(text.length, 1));
    let shown = 0;
    let timer = 0;
    const start = window.setTimeout(() => {
      setBegun(true);
      calls.current.onStart();
      timer = window.setInterval(() => {
        shown += 1;
        setCount(shown);
        if (shown >= text.length) {
          window.clearInterval(timer);
          calls.current.onDone();
        }
      }, tick);
    }, delay.current);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [text]);

  if (!begun) return null;
  return (
    <span className="rr-typed" aria-hidden>
      {text.slice(0, count)}
      <span className="rr-caret" />
    </span>
  );
}

/** A small block that opens and closes on the drawer curve. Once the form is sent it goes, with the keys. */
function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="rr-fold kit-finished-until" data-open={open} inert={!open}>
      <div className="rr-fold-in">{children}</div>
    </div>
  );
}

/** A line of words that fades in with a short slide each time it changes. */
function Swap({ text, className }: { text: string; className?: string }) {
  return (
    <span key={text} className={`rr-swap ${className ?? ''}`}>
      {text}
    </span>
  );
}

/**
 * A field's mark, so its state is not told by colour alone: a ring for a value read from the photo, an amber ring with
 * a point for one to check, a dashed ring for one the receipt does not have, a filled dot for one a person gave.
 */
function Mark({
  status,
  label,
  onUncheck,
  ref,
}: {
  status: Status;
  label: string;
  /** Left out once the form is sent: a check can no longer be put back. */
  onUncheck?: ((event: MouseEvent) => void) | undefined;
  ref?: Ref<HTMLButtonElement>;
}) {
  if (status === 'empty') return null;
  if (status === 'checked' && onUncheck) {
    return (
      <button ref={ref} type="button" className="rr-mark-key" data-tip={label} aria-label={label} onClick={onUncheck}>
        <span className="rr-dot" data-kind="you" />
      </button>
    );
  }
  if (status === 'missing') {
    // Drawn, not a dashed border: six even dashes, one at the top, so the ring never looks cut.
    return (
      <svg className="rr-dot" data-kind="missing" viewBox="0 0 10 10" aria-hidden>
        <circle cx="5" cy="5" r="4.25" transform="rotate(-106.5 5 5)" />
      </svg>
    );
  }
  return <span className="rr-dot" data-kind={status === 'checked' ? 'you' : status} aria-hidden />;
}

function Field({
  field,
  status: real,
  read,
  loading,
  wait,
  lit,
  still,
  sent,
  words,
  inputRef,
  onLit,
  onFocusChange,
  onValue,
  onChecked,
  onPick,
}: {
  field: ReceiptField;
  status: Status;
  /** The agent has read the photo. */
  read: boolean;
  /** The agent is still reading: a field with no value yet shows that one is on its way. */
  loading: boolean;
  /** How long its value waits before it is typed in, when several came at once. */
  wait: number;
  lit: boolean;
  still: boolean;
  sent: boolean;
  words: typeof WORDS;
  inputRef: (node: HTMLInputElement | null) => void;
  onLit: (on: boolean) => void;
  onFocusChange: (on: boolean) => void;
  onValue: (value: string) => void;
  onChecked: (checked: boolean) => void;
  onPick: (value: string) => void;
}) {
  const id = useId();
  // A value is typed in only if it came while the field was on the page. One that was there already just stands.
  const [waited, setWaited] = useState(!field.value);
  const [typed, setTyped] = useState(false);
  const [started, setStarted] = useState(false);
  // Emptied for a new read: the value that comes next is typed in again.
  if (!field.value && (!waited || typed || started)) {
    setWaited(true);
    setTyped(false);
    setStarted(false);
  }
  const typing = waited && !typed && Boolean(field.value) && field.by !== 'you' && !still;
  // Its value has come but its turn has not: it still waits, and says nothing about the value yet.
  const pending = typing && !started;
  const status: Status = pending ? 'empty' : real;
  const waiting = pending || (loading && !field.value && field.by !== 'you');
  // Why to check a value opens once the value is all there, not while it is typed.
  const why =
    status === 'check' ? (typing ? '' : (field.check ?? '')) : status === 'missing' ? (field.ask ?? words.missing) : '';
  const said =
    status === 'you'
      ? words.you
      : status === 'checked'
        ? words.checked
        : field.box && field.value
          ? words.fromPhoto
          : '';

  // The note under a field keeps its room once it is answered, so nothing under it moves until the form is sent: its
  // words give way to one quiet line that says who answered it. Only a new photo takes the room back.
  const answered = status === 'checked' || status === 'you';
  const [kept, setKept] = useState(() => {
    const open = Boolean(why || (answered && (field.check || (read && !field.box))));
    return { open, why: why || (open ? (field.check ?? field.ask ?? words.missing) : '') };
  });
  if (why && (!kept.open || kept.why !== why)) setKept({ open: true, why });
  if (kept.open && !why && !answered && field.by !== 'you') setKept({ ...kept, open: false });

  // A field's keys and Back to check each go once pressed: a keyboard on one is handed to what takes its place.
  const keys = useRef<HTMLDivElement>(null);
  const backKey = useRef<HTMLButtonElement>(null);
  const handOn = useRef(false);
  const press = usePress(status);
  useLayoutEffect(() => {
    if (!handOn.current) return;
    handOn.current = false;
    (status === 'checked' ? backKey.current : keys.current?.querySelector('button'))?.focus({ preventScroll: true });
  }, [status]);
  const asks = status === 'check' && !sent;
  // The keys stay in the page, unseen, once answered: a click that reaches one then does nothing.
  const answer = (event: MouseEvent, run: () => void) =>
    asks &&
    press(event, () => {
      handOn.current = Boolean(keys.current?.contains(document.activeElement));
      run();
    });

  return (
    <div
      className="rr-field"
      data-status={status}
      data-lit={lit}
      data-wide={Boolean(field.wide)}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onLit(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onLit(false)}
    >
      <div className="rr-label-row">
        <label htmlFor={id} className="rr-label">
          {field.label}
        </label>
        <Mark
          ref={backKey}
          status={status}
          label={words.uncheck}
          onUncheck={
            sent
              ? undefined
              : (event) =>
                  press(event, () => {
                    handOn.current = backKey.current === document.activeElement;
                    onChecked(false);
                  })
          }
        />
      </div>
      <div className="rr-box">
        <input
          ref={inputRef}
          id={id}
          className="rr-input"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={field.value}
          readOnly={sent}
          data-typing={typing}
          aria-describedby={why ? `${id}-why` : said ? `${id}-said` : undefined}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onValue(event.target.value)}
        />
        {waiting && <span className="rr-wait" aria-hidden />}
        {typing && (
          <Typed text={field.value} wait={wait} onStart={() => setStarted(true)} onDone={() => setTyped(true)} />
        )}
      </div>
      {said && !why && (
        <span id={`${id}-said`} className="rr-sr">
          {said}
        </span>
      )}
      <Fold open={kept.open}>
        <div className="rr-why">
          <div className="rr-note">
            <p id={`${id}-why`} data-on={Boolean(why) || !kept.open}>
              {kept.why}
            </p>
            <p data-on={answered} aria-hidden>
              {status === 'you' ? words.you : words.checked}
            </p>
          </div>
          {field.check && (
            <div ref={keys} className="rr-picks" data-on={asks} inert={!asks}>
              {field.options?.length ? (
                field.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="rr-ok rr-pick"
                    onClick={(event) => answer(event, () => onPick(option))}
                  >
                    {option}
                  </button>
                ))
              ) : (
                <button type="button" className="rr-ok" onClick={(event) => answer(event, () => onChecked(true))}>
                  <Check aria-hidden strokeWidth={2.25} />
                  {words.ok}
                </button>
              )}
            </div>
          )}
        </div>
      </Fold>
    </div>
  );
}

export function ReceiptRead({
  title: ownTitle,
  subtitle,
  fields,
  onFieldsChange,
  photo = null,
  onPhoto,
  squared = true,
  reading = false,
  lit: litProp,
  onLitChange,
  dragging,
  sent: sentProp,
  onSend,
  sentNote,
  words: wordsProp,
  still = false,
  children,
}: ReceiptReadProps) {
  const words = { ...WORDS, ...wordsProp };
  const title = ownTitle ?? words.title;
  const read = Boolean(photo) && !reading;

  // The fields as last given, and as a person has changed them since.
  const [given, setGiven] = useState(fields);
  const [list, setList] = useState(fields);
  // What the agent found in this read, with each one's turn to land: they keep their corners on the photo until the
  // read is over.
  const [found, setFound] = useState<{ id: string; wait: number }[]>([]);
  // Compared by what they say: an app that builds the array anew on every draw must not wipe what a person typed.
  if (given !== fields && JSON.stringify(given) !== JSON.stringify(fields)) {
    const arrived = fields.filter(
      (field) =>
        field.value && field.box && field.by !== 'you' && given.find((item) => item.id === field.id)?.value === '',
    );
    setGiven(fields);
    setList(fields);
    if (arrived.length && !still) {
      // Values that come together land in the order their words stand on the photo, top to bottom.
      const turns = [...arrived]
        .sort((a, b) => a.box![1] - b.box![1] || a.box![0] - b.box![0])
        .map((field, index) => ({ id: field.id, wait: index * LAND_STEP }));
      setFound((now) => [...now.filter((item) => !turns.some((turn) => turn.id === item.id)), ...turns]);
    }
  }

  const [sentOwn, setSentOwn] = useState(false);
  const sent = sentProp ?? sentOwn;

  const [hover, setHover] = useState<{ id: string; from: 'form' | 'photo' } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const own = hover?.id ?? focus;
  const lit = litProp !== undefined ? litProp : own;
  const told = useRef(own);
  useEffect(() => {
    if (told.current === own) return;
    told.current = own;
    onLitChange?.(own);
  }, [own, onLitChange]);

  const statuses = new Map(list.map((field) => [field.id, statusOf(field, read)]));
  const left = list.filter((field) => waits(statuses.get(field.id) ?? 'empty'));

  const change = (next: ReceiptField[]) => {
    setList(next);
    onFieldsChange?.(next);
  };
  const update = (id: string, patch: Partial<ReceiptField>) =>
    change(list.map((field) => (field.id === id ? { ...field, ...patch } : field)));

  // Once the read is over, what the agent found loses its corners a beat later and keeps a dotted line.
  useEffect(() => {
    if (reading || !found.length) return;
    const timer = window.setTimeout(() => setFound([]), 900);
    return () => window.clearTimeout(timer);
  }, [reading, found]);

  // Where the photo stands on its table, for the lens.
  const table = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  useLayoutEffect(() => {
    const room = table.current;
    const node = frame.current;
    if (!room || !node) {
      setGeo(null);
      return;
    }
    const take = () => {
      const next = {
        x: node.offsetLeft,
        y: node.offsetTop,
        w: node.offsetWidth,
        h: node.offsetHeight,
        tw: room.clientWidth,
        th: room.clientHeight,
      };
      setGeo((now) =>
        now && (Object.keys(next) as (keyof Geo)[]).every((key) => now[key] === next[key]) ? now : next,
      );
    };
    take();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(take);
    watch.observe(room);
    watch.observe(node);
    return () => watch.disconnect();
  }, [photo]);

  // The lit field's words, and the lens over them. Both keep their last place while they fade away.
  const litField = lit ? list.find((field) => field.id === lit) : undefined;
  const litBox = squared && litField?.value && litField.box ? litField.box : null;
  const litTone = lit && statuses.get(lit) === 'check' ? 'check' : 'plain';
  const lens = litBox && geo ? lensOf(litBox, geo) : null;
  const [keptBox, setKeptBox] = useState<PhotoBox | null>(null);
  const [keptLens, setKeptLens] = useState<Lens | null>(null);
  if (litBox && litBox.join() !== keptBox?.join()) setKeptBox(litBox);
  if (lens && JSON.stringify(lens) !== JSON.stringify(keptLens)) setKeptLens(lens);
  const hole = litBox ?? keptBox;
  const glass = lens ?? keptLens;

  /** The field whose words are under a point on the photo. */
  const hit = (event: ReactPointerEvent) => {
    const node = frame.current;
    if (!node || !squared) return null;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const pad = 4 / rect.width;
    for (const field of list) {
      const box = field.box;
      if (!box || !field.value) continue;
      if (x >= box[0] - pad && x <= box[0] + box[2] + pad && y >= box[1] - pad && y <= box[1] + box[3] + pad) {
        return field.id;
      }
    }
    return null;
  };

  const inputs = useRef(new Map<string, HTMLInputElement>());
  const walked = useRef(-1);

  // A file held over the card. Children fire their own enter and leave, so the drag is counted in and out.
  const [overOwn, setOverOwn] = useState(false);
  const depth = useRef(0);
  const over = dragging ?? overOwn;
  const chooser = useRef<HTMLInputElement>(null);
  const hasFiles = (event: DragEvent) => [...event.dataTransfer.types].includes('Files');
  const take = (picked: File | undefined) => {
    if (picked && onPhoto && !reading && !sent) onPhoto(picked);
  };
  // The key a photo was chosen with goes away with the drop zone, so the photo takes the keyboard instead.
  const chose = useRef(false);
  useLayoutEffect(() => {
    if (!photo) return;
    if (chose.current && (document.activeElement === document.body || document.activeElement === null)) {
      frame.current?.focus({ preventScroll: true });
    }
    chose.current = false;
  }, [photo]);

  // Once nothing is left the same key sends, so it takes no press that was meant for what it said before.
  const press = usePress(`${sent}|${left.length > 0}`);
  const go = (event: MouseEvent) =>
    press(event, () => {
      if (sent) return;
      if (left.length) {
        // Goes to the next field that needs a person, after the one it went to last.
        const order = list.map((field) => field.id);
        const next = left.find((field) => order.indexOf(field.id) > walked.current) ?? left[0]!;
        walked.current = order.indexOf(next.id);
        inputs.current.get(next.id)?.focus({ preventScroll: true });
        return;
      }
      const asked = onSend?.(list);
      if (!(asked instanceof Promise)) {
        setSentOwn(true);
        return;
      }
      // The card folds once the request went through. A failed one leaves the form as it was, to be sent again.
      return asked.then(() => setSentOwn(true));
    });
  const keyWords = read && left.length ? words.left(left.length) : words.send;

  // While the agent reads, a fine line sweeps down the receipt, again and again, until its first value comes.
  const scanOn = reading && squared && !list.some((field) => field.value && field.box && field.by !== 'you');
  const [scanning, setScanning] = useState(scanOn);
  if (scanOn && !scanning) setScanning(true);
  useEffect(() => {
    if (scanOn || !scanning) return;
    const timer = window.setTimeout(() => setScanning(false), 700);
    return () => window.clearTimeout(timer);
  }, [scanOn, scanning]);

  return (
    <div
      className="rr"
      data-still={still}
      data-sent={sent}
      onKeyDown={holdOnce}
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        depth.current += 1;
        setOverOwn(true);
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = onPhoto && !reading && !sent ? 'copy' : 'none';
      }}
      onDragLeave={(event) => {
        if (!hasFiles(event)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) setOverOwn(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setOverOwn(false);
        take(event.dataTransfer.files[0]);
      }}
    >
      {/* Its corner glows while the agent reads, and again once nothing waits for the person and only Send is left. */}
      <CornerGlow on={!sent && (reading || (read && left.length === 0))} />
      {/* Sent, the card is one row. A press opens the photo and the form as they went. */}
      <Finished done={sent} words={words.sent} note={sentNote} flush>
        <div className="rr-head">
          <div className="rr-head-words">
            <div className="rr-title">{title}</div>
            {subtitle && <div className="rr-sub">{subtitle}</div>}
          </div>
          {photo && (
            <div className="rr-pill" role="status">
              {reading ? (
                <Shimmer key="reading" className="rr-shine">
                  {words.reading}
                </Shimmer>
              ) : (
                <span key="photo" className="rr-swap rr-pill-file">
                  <ReceiptIcon />
                  <span className="rr-pill-name">{photo.name}</span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="rr-body">
          <div className="rr-pane" data-empty={!photo}>
            {photo ? (
              <div ref={table} className="rr-table">
                <div
                  ref={frame}
                  className="rr-photo"
                  role="img"
                  tabIndex={-1}
                  aria-label={`${words.photo}: ${photo.name}`}
                  data-squared={squared}
                  data-over={hover?.from === 'photo'}
                  style={
                    {
                      '--rr-ratio': `${photo.width} / ${photo.height}`,
                      '--rr-angle': `${photo.angle ?? 0}deg`,
                    } as CSSProperties
                  }
                  onPointerMove={(event) => {
                    if (event.pointerType !== 'mouse') return;
                    const id = hit(event);
                    if (id) {
                      if (hover?.id !== id || hover.from !== 'photo') setHover({ id, from: 'photo' });
                    } else if (hover?.from === 'photo') setHover(null);
                  }}
                  onPointerLeave={() => {
                    if (hover?.from === 'photo') setHover(null);
                  }}
                  onPointerUp={(event) => {
                    const id = hit(event);
                    if (id) inputs.current.get(id)?.focus({ preventScroll: true });
                  }}
                >
                  <div className="rr-picture">{children}</div>
                  <div className="rr-marks" aria-hidden>
                    {list
                      .filter((field) => field.value && field.box)
                      .map((field) => {
                        const box = field.box!;
                        return (
                          <span
                            key={field.id}
                            className="rr-mark"
                            data-tone={statuses.get(field.id) === 'check' ? 'check' : 'plain'}
                            data-fresh={found.some((item) => item.id === field.id)}
                            style={{
                              animationDelay: `${found.find((item) => item.id === field.id)?.wait ?? 0}ms`,
                              left: share(box[0]),
                              top: share(box[1]),
                              width: share(box[2]),
                              height: share(box[3]),
                            }}
                          />
                        );
                      })}
                  </div>
                  <div className="rr-scan" data-on={scanOn} data-shown={scanning} aria-hidden>
                    <span className="rr-scan-bar" />
                  </div>
                  <span className="rr-edges" aria-hidden>
                    {['tl', 'tr', 'bl', 'br'].map((corner) => (
                      <span key={corner} className="rr-edge" data-at={corner} />
                    ))}
                  </span>
                  {hole && (
                    <span className="rr-dim" data-on={Boolean(litBox)} style={{ clipPath: cut(hole) }} aria-hidden />
                  )}
                  {hole && (
                    <span
                      className="rr-hole"
                      data-on={Boolean(litBox)}
                      data-tone={litTone}
                      style={{
                        left: share(hole[0]),
                        top: share(hole[1]),
                        width: share(hole[2]),
                        height: share(hole[3]),
                      }}
                      aria-hidden
                    />
                  )}
                </div>
                {glass && (
                  <div
                    className="rr-lens"
                    data-on={Boolean(lens)}
                    style={{
                      width: glass.width,
                      height: glass.height,
                      transform: `translate(${glass.left}px, ${glass.top + (lens ? 0 : 5)}px)`,
                    }}
                    aria-hidden
                  >
                    <div
                      className="rr-lens-in"
                      style={{
                        width: glass.photoW,
                        height: glass.photoH,
                        transform: `translate(${-glass.shiftX}px, ${-glass.shiftY}px) scale(${glass.scale})`,
                      }}
                    >
                      {children}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rr-drop" data-over={over}>
                <ReceiptIcon className="rr-drop-icon" />
                <p className="rr-drop-title">
                  <Swap text={over ? words.dropping : words.drop} />
                </p>
                <p className="rr-drop-sub">{words.dropSub}</p>
                <button
                  type="button"
                  className="rr-choose"
                  onClick={() => {
                    chose.current = true;
                    chooser.current?.click();
                  }}
                >
                  {words.choose}
                </button>
                <input
                  ref={chooser}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) => {
                    take(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </div>
            )}
          </div>

          <div className="rr-form">
            {list.map((field) => (
              <Field
                key={field.id}
                field={field}
                status={statuses.get(field.id) ?? 'empty'}
                read={read}
                loading={reading}
                wait={found.find((item) => item.id === field.id)?.wait ?? 0}
                lit={lit === field.id}
                still={still}
                sent={sent}
                words={words}
                inputRef={(node) => {
                  if (node) inputs.current.set(field.id, node);
                  else inputs.current.delete(field.id);
                }}
                onLit={(on) =>
                  setHover((now) => (on ? { id: field.id, from: 'form' } : now?.id === field.id ? null : now))
                }
                onFocusChange={(on) => setFocus((now) => (on ? field.id : now === field.id ? null : now))}
                onValue={(value) => update(field.id, { value, by: 'you' })}
                onChecked={(checked) => update(field.id, { checked })}
                onPick={(value) => update(field.id, { value, checked: true })}
              />
            ))}
          </div>
        </div>

        <div className="rr-foot kit-finished-until">
          <p className="rr-hint">{read ? <span className="rr-swap">{words.hint}</span> : null}</p>
          <button
            type="button"
            className="rr-key"
            data-gone={reading}
            tabIndex={reading ? -1 : undefined}
            aria-hidden={reading}
            onClick={go}
          >
            <Swap text={keyWords} />
            {/* Room for the other words, so the key keeps its width when they take turns. */}
            <span className="rr-room" aria-hidden>
              {keyWords === words.send ? words.left(Math.max(left.length, 1)) : words.send}
            </span>
          </button>
        </div>
      </Finished>

      <span className="kit-sr" role="status">
        {sent ? words.sent : ''}
      </span>
    </div>
  );
}
