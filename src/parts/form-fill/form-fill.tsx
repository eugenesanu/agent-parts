'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Check } from 'lucide-react';

import { DocIcon } from '@/parts/kit/icons';

import { CornerGlow, Finished, holdOnce, Shimmer, Spinner, usePress } from '@/parts/kit/ui';

import './form-fill.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The words in the file a value was read from: the page, the words themselves, and which match when they come up twice. */
export interface FieldSource {
  /** Pages count from 1. */
  page: number;
  quote: string;
  /** 0 for the first time the words appear on the page, 1 for the second. */
  nth?: number;
}

export interface FormField {
  id: string;
  label: string;
  /** What is in the field. Empty until the agent finds it, and for good when the file does not have it. */
  value: string;
  /** Where in the file the agent read the value. Left out when it found nothing. */
  from?: FieldSource;
  /** Why a person should look at the value before it is used: "Not the company's full name". */
  check?: string;
  /** Set once a person said a value to check looks right. A second press on its mark takes it back. */
  checked?: boolean;
  /** "you" once a person has typed in the field. */
  by?: 'agent' | 'you';
  /** Takes a whole row. The others share a row, two by two. */
  wide?: boolean;
  type?: 'text' | 'email' | 'tel';
  autoComplete?: string;
}

export interface FormFillProps {
  /** Without it, `words.title`. */
  title?: string;
  /** What the form is for: "Bank and tax details, to pay them". */
  subtitle?: string;
  fields: FormField[];
  /** Called with every field when a person types, or says a value looks right. */
  onFieldsChange?: (fields: FormField[]) => void;
  /** The file the form is filled from. Null until one is dropped: the part shows where to drop it. */
  file?: { name: string } | null;
  /** Called with a file a person dropped on the card or chose. Read it, then fill the fields. */
  onFile?: (file: File) => void;
  /** True while the agent reads the file. Fields fill as their values come in. */
  reading?: boolean;
  /** The field whose words are lit in the file. Leave out to let the part keep it. */
  lit?: string | null;
  onLitChange?: (id: string | null) => void;
  /** A file held over the card. Leave out to let the part follow a drag itself. */
  dragging?: boolean;
  /** True once the form was sent. Leave out to let the part keep it. */
  sent?: boolean;
  /**
   * Called once with every field. Return the request: the key and the fields wait until it has settled, and the card
   * says it is sent only once it went through. One that fails leaves the form as it was, to be sent again. If you
   * catch the error to say why, throw it again, or the card takes it as sent.
   */
  onSend?: (fields: FormField[]) => void | Promise<unknown>;
  /** What the row says after its words once the form was sent, softer: the supplier’s name. */
  sentNote?: ReactNode;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Plays the part's way in: what it opens with moves into place. Off, it stands in place from the first frame, for a
   *  part that takes over from a picture of itself. */
  arrive?: boolean;
  /** The file's pages: one FilePage each. */
  children?: ReactNode;
}

const WORDS = {
  title: 'Form',
  /** Where to drop a file, before there is one. */
  drop: 'Drop their invoice here',
  dropSub: 'PDF, PNG or JPG. The agent fills the form from it.',
  dropping: 'Drop it to fill the form',
  choose: 'Choose a file',
  /** The corner, while the agent reads. */
  reading: 'Reading',
  ok: 'Looks right',
  /** Under a field the file does not have. */
  missing: 'Not in the file. Add it yourself.',
  /** For a screen reader, after a field: where its value came from. */
  fromFile: (quote: string) => `From the file: “${quote}”`,
  /** Under a field once a person has answered its note, and for a screen reader. */
  you: 'Filled by you',
  checked: 'Checked by you',
  /** The name over a checked field's mark: a press puts the check back. */
  uncheck: 'Back to check',
  /** Under the form once the file is read. */
  hint: 'Point at a field to see where it came from',
  /** The main key while fields still need a person: a press goes to the next one. */
  left: (count: number) => `See the ${count} left`,
  send: 'Add supplier',
  sent: 'Supplier added',
  /** For a screen reader, while the app answers. */
  sending: 'Sending',
  file: 'File',
};

type Status = 'empty' | 'agent' | 'check' | 'checked' | 'missing' | 'you';

function statusOf(field: FormField, read: boolean): Status {
  // Emptied again, a field the file never had is missing as before.
  if (!field.value) return read && (field.by !== 'you' || !field.from) ? 'missing' : 'empty';
  if (field.by === 'you') return 'you';
  if (field.check) return field.checked ? 'checked' : 'check';
  return 'agent';
}

/** What still needs a person before the form can go. */
const waits = (status: Status) => status === 'empty' || status === 'missing' || status === 'check';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a field's words stand: their lines on their page, how far down the sheet they are, and the text itself. */
interface Spot {
  page: number;
  boxes: Box[];
  top: number;
  bottom: number;
  ranges: Range[];
}

interface Pages {
  register: (page: number, node: HTMLElement | null) => void;
  marks: (page: number) => { id: string; tone: 'plain' | 'check'; boxes: Box[]; lit: boolean; fresh: boolean }[];
  /** True while the pointer is on words a field was read from. */
  over: boolean;
  move: (page: number, event: ReactPointerEvent) => void;
  leave: () => void;
  press: (page: number, event: ReactPointerEvent) => void;
}

const PagesContext = createContext<Pages | null>(null);

const round = (value: number) => Math.round(value * 2) / 2;

/** A page's words as a reader meets them: every piece of text in order, without what the page marks as not its own. */
function textOf(root: HTMLElement) {
  const nodes: { node: Text; from: number }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = '';
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (node.parentElement?.closest('[data-skip]')) continue;
    nodes.push({ node, from: text.length });
    text += node.data;
  }
  return { nodes, text };
}

/**
 * One box per line of the words, in the page's own pixels, and the stretches of text under them. Divided by how much
 * the page is scaled, so it holds when the part is drawn smaller on a card.
 */
function measure(page: HTMLElement, source: FieldSource) {
  const index = textOf(page);
  let start = -1;
  for (let turn = 0; turn <= (source.nth ?? 0); turn += 1) {
    start = index.text.indexOf(source.quote, start + 1);
    if (start < 0) return null;
  }
  const end = start + source.quote.length;
  const frame = page.getBoundingClientRect();
  const scale = page.offsetWidth ? frame.width / page.offsetWidth : 1;
  const lines: Box[] = [];
  const ranges: Range[] = [];
  for (const { node, from } of index.nodes) {
    const first = Math.max(start, from) - from;
    const last = Math.min(end, from + node.data.length) - from;
    if (last <= first) continue;
    const range = document.createRange();
    range.setStart(node, first);
    range.setEnd(node, last);
    ranges.push(range);
    for (const rect of range.getClientRects()) {
      if (rect.width < 0.5) continue;
      const box = {
        left: (rect.left - frame.left) / scale,
        top: (rect.top - frame.top) / scale,
        width: rect.width / scale,
        height: rect.height / scale,
      };
      const line = lines.find((item) => Math.abs(item.top + item.height / 2 - (box.top + box.height / 2)) < 5);
      if (!line) {
        lines.push(box);
        continue;
      }
      const right = Math.max(line.left + line.width, box.left + box.width);
      const bottom = Math.max(line.top + line.height, box.top + box.height);
      line.left = Math.min(line.left, box.left);
      line.top = Math.min(line.top, box.top);
      line.width = right - line.left;
      line.height = bottom - line.top;
    }
  }
  const boxes = lines.map((line) => ({
    left: round(line.left),
    top: round(line.top),
    width: round(line.width),
    height: round(line.height),
  }));
  return boxes.length ? { boxes, ranges } : null;
}

/**
 * The words under a lit mark are drawn white, with the browser's own highlight for a stretch of text, so the page's
 * markup is never touched. The document has one list of such stretches, shared by every copy of the part on it.
 */
const INK = 'fm-ink';
const inked = new Map<object, Range[]>();
const canInk = () => typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
const never = () => () => {};
function ink(owner: object, ranges: Range[]) {
  if (!canInk()) return;
  if (ranges.length) inked.set(owner, ranges);
  else inked.delete(owner);
  const all = [...inked.values()].flat();
  if (all.length) CSS.highlights.set(INK, new Highlight(...all));
  else CSS.highlights.delete(INK);
}

/** Types a value in, one letter after the other, with a caret, in a little over half a second at most. */
function Typed({ text, onDone }: { text: string; onDone: () => void }) {
  const [count, setCount] = useState(0);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (reducedMotion()) {
      done.current();
      return;
    }
    const tick = Math.min(30, 560 / Math.max(text.length, 1));
    let shown = 0;
    const timer = window.setInterval(() => {
      shown += 1;
      setCount(shown);
      if (shown >= text.length) {
        window.clearInterval(timer);
        done.current();
      }
    }, tick);
    return () => window.clearInterval(timer);
  }, [text]);

  return (
    <span className="fm-typed" aria-hidden>
      {text.slice(0, count)}
      <span className="fm-caret" />
    </span>
  );
}

/** A small block that opens and closes on the drawer curve. Once the form is sent it goes, with the keys. */
function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="fm-fold kit-finished-until" data-open={open} inert={!open}>
      <div className="fm-fold-in">{children}</div>
    </div>
  );
}

/** A line of words that fades in with a short slide each time it changes. */
function Swap({ text, className }: { text: string; className?: string }) {
  return (
    <span key={text} className={`fm-swap ${className ?? ''}`}>
      {text}
    </span>
  );
}

/**
 * A field's mark, so its state is not told by colour alone: a ring for a value read from the file, an amber ring with
 * a point for one to check, a dashed ring for one the file does not have, a filled dot for one a person gave.
 */
function Mark({
  status,
  label,
  onUncheck,
  ref,
}: {
  status: Status;
  label: string;
  onUncheck: (event: MouseEvent) => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  if (status === 'empty') return null;
  if (status === 'checked') {
    return (
      <button ref={ref} type="button" className="fm-mark-key" data-tip={label} aria-label={label} onClick={onUncheck}>
        <span className="fm-dot" data-kind="you" />
      </button>
    );
  }
  if (status === 'missing') {
    // Drawn, not a dashed border: six even dashes, one at the top, so the ring never looks cut.
    return (
      <svg className="fm-dot" data-kind="missing" viewBox="0 0 10 10" aria-hidden>
        <circle cx="5" cy="5" r="4.25" transform="rotate(-106.5 5 5)" />
      </svg>
    );
  }
  return <span className="fm-dot" data-kind={status} aria-hidden />;
}

function Field({
  field,
  status,
  read,
  lit,
  still,
  sent,
  words,
  inputRef,
  onLit,
  onFocusChange,
  onValue,
  onChecked,
}: {
  field: FormField;
  status: Status;
  /** The agent has read the file. */
  read: boolean;
  lit: boolean;
  still: boolean;
  sent: boolean;
  words: typeof WORDS;
  inputRef: (node: HTMLInputElement | null) => void;
  onLit: (on: boolean) => void;
  onFocusChange: (on: boolean) => void;
  onValue: (value: string) => void;
  onChecked: (checked: boolean) => void;
}) {
  const id = useId();
  // A value is typed in only if it came while the field was on the page. One that was there already just stands.
  const [waited] = useState(!field.value);
  const [typed, setTyped] = useState(false);
  const typing = waited && !typed && Boolean(field.value) && field.by !== 'you' && !still;
  const why = status === 'check' ? (field.check ?? '') : status === 'missing' ? words.missing : '';
  const said =
    status === 'you'
      ? words.you
      : status === 'checked'
        ? words.checked
        : field.from && field.value
          ? words.fromFile(field.from.quote)
          : '';

  // The note under a field keeps its room once it is answered, so nothing under it moves until the form is sent: its
  // words give way to one quiet line that says who answered it. Only a new file takes the room back.
  const answered = status === 'checked' || status === 'you';
  const [kept, setKept] = useState(() => {
    const open = Boolean(why || (answered && (field.check || (read && !field.from))));
    return { open, why: why || (open ? (field.check ?? words.missing) : '') };
  });
  if (why && (!kept.open || kept.why !== why)) setKept({ open: true, why });
  if (kept.open && !why && !answered && field.by !== 'you') setKept({ ...kept, open: false });

  // Looks right and Back to check each go once pressed: a keyboard on one is handed to the one that takes its place.
  const okKey = useRef<HTMLButtonElement>(null);
  const backKey = useRef<HTMLButtonElement>(null);
  const handOn = useRef(false);
  const press = usePress(status);
  useLayoutEffect(() => {
    if (!handOn.current) return;
    handOn.current = false;
    (status === 'checked' ? backKey : okKey).current?.focus({ preventScroll: true });
  }, [status]);

  return (
    <div
      className="fm-field"
      data-status={status}
      data-lit={lit}
      data-wide={Boolean(field.wide)}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onLit(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onLit(false)}
    >
      <div className="fm-label-row">
        <label htmlFor={id} className="fm-label">
          {field.label}
        </label>
        <Mark
          ref={backKey}
          status={status}
          label={words.uncheck}
          onUncheck={(event) =>
            press(event, () => {
              handOn.current = backKey.current === document.activeElement;
              onChecked(false);
            })
          }
        />
      </div>
      <div className="fm-box">
        <input
          ref={inputRef}
          id={id}
          className="fm-input"
          type={field.type ?? 'text'}
          autoComplete={field.autoComplete ?? 'off'}
          spellCheck={false}
          value={field.value}
          readOnly={sent}
          data-typing={typing}
          aria-describedby={why ? `${id}-why` : said ? `${id}-said` : undefined}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onValue(event.target.value)}
        />
        {typing && <Typed text={field.value} onDone={() => setTyped(true)} />}
      </div>
      {said && !why && (
        <span id={`${id}-said`} className="fm-sr">
          {said}
        </span>
      )}
      <Fold open={kept.open}>
        <div className="fm-why">
          <div className="fm-note">
            {/* A note answered by typing and then emptied again says its words once more, so its room is never blank. */}
            <p id={`${id}-why`} data-on={!answered}>
              {kept.why}
            </p>
            <p data-on={answered} aria-hidden>
              {status === 'you' ? words.you : words.checked}
            </p>
          </div>
          {field.check && (
            <button
              ref={okKey}
              type="button"
              className="fm-ok"
              data-on={status === 'check' && !sent}
              inert={status !== 'check' || sent}
              onClick={(event) =>
                press(event, () => {
                  handOn.current = okKey.current === document.activeElement;
                  onChecked(true);
                })
              }
            >
              <Check aria-hidden strokeWidth={2.25} />
              {words.ok}
            </button>
          )}
        </div>
      </Fold>
    </div>
  );
}

/**
 * One page of the file. Put anything with real text in it: your own markup, or the text layer of a PDF renderer.
 * Mark what is not the file's own words (a page number) with data-skip.
 */
export function FilePage({ number, children }: { number: number; children: ReactNode }) {
  const pages = useContext(PagesContext);
  const page = useRef<HTMLElement>(null);
  const register = pages?.register;

  useLayoutEffect(() => {
    register?.(number, page.current);
    return () => register?.(number, null);
  }, [number, register]);

  return (
    <article
      ref={page}
      className="fm-page"
      data-over={pages?.over ?? false}
      onPointerMove={(event) => pages?.move(number, event)}
      onPointerLeave={() => pages?.leave()}
      onPointerUp={(event) => pages?.press(number, event)}
    >
      <div className="fm-marks" aria-hidden>
        {pages?.marks(number).map((mark) =>
          mark.boxes.map((box, index) => (
            <span
              key={`${mark.id}-${index}`}
              className="fm-mark"
              data-tone={mark.tone}
              data-lit={mark.lit}
              data-fresh={mark.fresh}
              style={
                {
                  left: box.left - 2,
                  top: box.top - 1,
                  width: box.width + 4,
                  height: box.height + 2,
                  '--fm-i': index,
                } as CSSProperties
              }
            />
          )),
        )}
      </div>
      <div className="fm-text">{children}</div>
    </article>
  );
}

export function FormFill({
  title: ownTitle,
  subtitle,
  fields,
  onFieldsChange,
  file = null,
  onFile,
  reading = false,
  lit: litProp,
  onLitChange,
  dragging,
  sent: sentProp,
  onSend,
  sentNote,
  words: wordsProp,
  still = false,
  arrive = true,
  children,
}: FormFillProps) {
  const words = { ...WORDS, ...wordsProp };
  const title = ownTitle ?? words.title;
  const read = Boolean(file) && !reading;

  // The fields as last given, and as a person has changed them since.
  const [given, setGiven] = useState(fields);
  const [list, setList] = useState(fields);
  // The field whose value came in last, while the agent reads: its words are painted as the value lands.
  const [last, setLast] = useState<string | null>(null);
  if (given !== fields) {
    const arrived = fields.filter(
      (field) =>
        field.value && field.from && field.by !== 'you' && given.find((item) => item.id === field.id)?.value === '',
    );
    setGiven(fields);
    setList(fields);
    if (arrived.length && !still) setLast(arrived[arrived.length - 1]!.id);
  }

  const [sentOwn, setSentOwn] = useState(false);
  const sent = sentProp ?? sentOwn;
  // What was sent is what stands: nothing on the form changes while the app answers for it, or after.
  const [sending, setSending] = useState(false);
  const shut = sent || sending;

  const [hover, setHover] = useState<{ id: string; from: 'form' | 'file' } | null>(null);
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

  const change = (next: FormField[]) => {
    setList(next);
    onFieldsChange?.(next);
  };
  const update = (id: string, patch: Partial<FormField>) => {
    if (shut) return;
    change(list.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  };

  // The pages, and where each field's words stand on them.
  const nodes = useRef(new Map<number, HTMLElement>());
  const sheet = useRef<HTMLDivElement>(null);
  const doc = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // True once the first frame is drawn.
  const shown = useRef(false);
  const [pagesIn, setPagesIn] = useState(0);
  const [size, setSize] = useState(0);
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [tall, setTall] = useState(0);

  const register = useCallback((page: number, node: HTMLElement | null) => {
    if (node) nodes.current.set(page, node);
    else nodes.current.delete(page);
    setPagesIn((count) => count + 1);
  }, []);

  const sources = list
    .filter((field) => field.from)
    .map((field) => `${field.id}:${field.from?.page}:${field.from?.nth ?? 0}:${field.from?.quote}`)
    .join('|');

  useLayoutEffect(() => {
    const next: Record<string, Spot> = {};
    for (const field of list) {
      const page = field.from && nodes.current.get(field.from.page);
      if (!field.from || !page) continue;
      const found = measure(page, field.from);
      if (!found) continue;
      const top = Math.min(...found.boxes.map((box) => box.top)) + page.offsetTop;
      const bottom = Math.max(...found.boxes.map((box) => box.top + box.height)) + page.offsetTop;
      next[field.id] = { page: field.from.page, ...found, top, bottom };
    }
    setSpots(next);
    setTall(sheet.current?.scrollHeight ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- measured again only when the words, the pages or the sheet's width change, not on every typed letter.
  }, [sources, pagesIn, size, file]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      shown.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Off arrive, what is measured and drawn before the first frame stands in place, its way in already done.
  useLayoutEffect(() => {
    if (arrive || shown.current) return;
    for (const run of root.current?.getAnimations({ subtree: true }) ?? []) {
      if (run.effect?.getComputedTiming().iterations !== Infinity) run.finish();
    }
  });

  useEffect(() => {
    const node = sheet.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    let wide = node.offsetWidth;
    const watch = new ResizeObserver(() => {
      if (node.offsetWidth === wide) return;
      wide = node.offsetWidth;
      setSize((count) => count + 1);
    });
    watch.observe(node);
    return () => watch.disconnect();
  }, [file]);

  // Once the agent has read the whole file, the last words it painted settle a beat later.
  useEffect(() => {
    if (reading || !last) return;
    const timer = window.setTimeout(() => setLast(null), 900);
    return () => window.clearTimeout(timer);
  }, [reading, last]);

  const inks = useSyncExternalStore(never, canInk, () => false);
  const owner = useRef({});
  useEffect(() => {
    const painted = [lit, last].filter((id): id is string => Boolean(id && spots[id]));
    ink(
      owner.current,
      [...new Set(painted)].flatMap((id) => spots[id]!.ranges),
    );
  }, [lit, last, spots]);
  useEffect(() => {
    const mine = owner.current;
    return () => ink(mine, []);
  }, []);

  // A field lit from the form brings its words into view, if they are not.
  useEffect(() => {
    const spot = lit ? spots[lit] : null;
    const pane = doc.current;
    if (!spot || !pane || hover?.from === 'file') return;
    const scale = pane.offsetHeight ? pane.getBoundingClientRect().height / pane.offsetHeight : 1;
    const view = pane.clientHeight;
    if (spot.top >= pane.scrollTop + 12 && spot.bottom <= pane.scrollTop + view - 12) return;
    const top = Math.max(0, spot.top - view / 3);
    pane.scrollTo({ top, behavior: reducedMotion() || still || scale !== 1 ? 'auto' : 'smooth' });
  }, [lit, spots, hover, still]);

  /** The field whose words are under a point on a page, in the page's own pixels. */
  const hit = (page: number, event: ReactPointerEvent) => {
    const node = nodes.current.get(page);
    if (!node) return null;
    const frame = node.getBoundingClientRect();
    const scale = node.offsetWidth ? frame.width / node.offsetWidth : 1;
    const x = (event.clientX - frame.left) / scale;
    const y = (event.clientY - frame.top) / scale;
    for (const field of list) {
      const spot = spots[field.id];
      if (!spot || spot.page !== page || !field.value) continue;
      const near = spot.boxes.some(
        (box) =>
          x >= box.left - 3 && x <= box.left + box.width + 3 && y >= box.top - 3 && y <= box.top + box.height + 3,
      );
      if (near) return field.id;
    }
    return null;
  };

  const inputs = useRef(new Map<string, HTMLInputElement>());
  const walked = useRef(-1);

  const pages: Pages = {
    register,
    marks: (page) =>
      list
        .filter((field) => field.value && spots[field.id]?.page === page)
        .map((field) => ({
          id: field.id,
          tone: statuses.get(field.id) === 'check' ? 'check' : 'plain',
          boxes: spots[field.id]!.boxes,
          lit: lit === field.id,
          fresh: last === field.id,
        })),
    over: hover?.from === 'file',
    move: (page, event) => {
      if (event.pointerType !== 'mouse') return;
      const id = hit(page, event);
      if (id) {
        if (hover?.id !== id || hover.from !== 'file') setHover({ id, from: 'file' });
      } else if (hover?.from === 'file') setHover(null);
    },
    leave: () => {
      if (hover?.from === 'file') setHover(null);
    },
    press: (page, event) => {
      if (window.getSelection()?.toString()) return;
      const id = hit(page, event);
      if (id) inputs.current.get(id)?.focus({ preventScroll: true });
    },
  };

  // A file held over the card. Children fire their own enter and leave, so the drag is counted in and out.
  const [overOwn, setOverOwn] = useState(false);
  const depth = useRef(0);
  const over = dragging ?? overOwn;
  const chooser = useRef<HTMLInputElement>(null);
  const hasFiles = (event: DragEvent) => [...event.dataTransfer.types].includes('Files');
  const take = (picked: File | undefined) => {
    if (picked && onFile && !reading && !shut) onFile(picked);
  };

  // Choose a file goes with the drop zone once the file is in: the keyboard that chose it moves on to the file.
  const chose = useRef(false);
  useLayoutEffect(() => {
    if (!file || !chose.current) return;
    chose.current = false;
    if (!document.activeElement || document.activeElement === document.body)
      doc.current?.focus({ preventScroll: true });
  }, [file]);

  // Once nothing is left the same key sends, so it takes no press that was meant for what it said before.
  const press = usePress(`${sent}|${left.length > 0}`);
  const go = (event: MouseEvent) => {
    if (shut) return;
    if (left.length) {
      // Goes to the next field that needs a person, after the one it went to last.
      const order = list.map((field) => field.id);
      const next = left.find((field) => order.indexOf(field.id) > walked.current) ?? left[0]!;
      walked.current = order.indexOf(next.id);
      inputs.current.get(next.id)?.focus({ preventScroll: true });
      return;
    }
    press(event, () => {
      const answer = onSend?.(list);
      if (!(answer instanceof Promise)) {
        setSentOwn(true);
        return;
      }
      setSending(true);
      const free = () => setSending(false);
      answer.then(free, free);
      return answer.then(() => setSentOwn(true));
    });
  };

  const keyWords = read && left.length ? words.left(left.length) : words.send;

  const scanAt = (() => {
    if (!reading) return tall;
    const bottoms = list.filter((field) => field.value && spots[field.id]).map((field) => spots[field.id]!.bottom);
    return bottoms.length ? Math.max(...bottoms) + 6 : 14;
  })();
  const [scanning, setScanning] = useState(reading);
  if (reading && !scanning) setScanning(true);
  useEffect(() => {
    if (reading || !scanning) return;
    const timer = window.setTimeout(() => setScanning(false), 700);
    return () => window.clearTimeout(timer);
  }, [reading, scanning]);

  return (
    <div
      ref={root}
      className="fm"
      data-still={still}
      data-ink={inks}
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
        event.dataTransfer.dropEffect = onFile && !reading && !shut ? 'copy' : 'none';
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
      {/* Sent, the card is one row. A press opens the file and the form as they went. */}
      <Finished done={sent} words={words.sent} note={sentNote} flush>
        <div className="fm-head">
          <div className="fm-head-words">
            <div className="fm-title">{title}</div>
            {subtitle && <div className="fm-sub">{subtitle}</div>}
          </div>
          {file && (
            <div className="fm-pill" role="status">
              {reading ? (
                <Shimmer key="reading" className="fm-shine">
                  {words.reading}
                </Shimmer>
              ) : (
                <span key="file" className="fm-swap fm-pill-file">
                  <DocIcon />
                  <span className="fm-pill-name">{file.name}</span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="fm-body">
          <div className="fm-pane" data-empty={!file}>
            {file ? (
              <div ref={doc} className="fm-doc" role="region" aria-label={`${words.file}: ${file.name}`} tabIndex={-1}>
                <div ref={sheet} className="fm-sheet">
                  <PagesContext.Provider value={pages}>{children}</PagesContext.Provider>
                  <div
                    className="fm-scan"
                    data-on={reading}
                    data-shown={scanning}
                    style={{ '--fm-at': `${scanAt}px` } as CSSProperties}
                    aria-hidden
                  />
                </div>
              </div>
            ) : (
              <div className="fm-drop" data-over={over}>
                <DocIcon className="fm-drop-icon" />
                <p className="fm-drop-title">
                  <Swap text={over ? words.dropping : words.drop} />
                </p>
                <p className="fm-drop-sub">{words.dropSub}</p>
                <button type="button" className="fm-choose" onClick={() => chooser.current?.click()}>
                  {words.choose}
                </button>
                <input
                  ref={chooser}
                  type="file"
                  accept=".pdf,image/*"
                  hidden
                  onChange={(event) => {
                    chose.current = true;
                    take(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </div>
            )}
          </div>

          <div className="fm-form">
            {list.map((field) => (
              <Field
                key={field.id}
                field={field}
                status={statuses.get(field.id) ?? 'empty'}
                read={read}
                lit={lit === field.id}
                still={still}
                sent={shut}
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
              />
            ))}
          </div>
        </div>

        <div className="fm-foot kit-finished-until">
          <p className="fm-hint">
            {read && Object.keys(spots).length ? <span className="fm-swap">{words.hint}</span> : null}
          </p>
          <button
            type="button"
            className="fm-key"
            data-gone={reading}
            tabIndex={reading ? -1 : undefined}
            aria-hidden={reading}
            aria-busy={sending || undefined}
            aria-disabled={sending || undefined}
            onClick={go}
          >
            <Swap text={keyWords} />
            {/* Room for the other words, so the key keeps its width when they take turns. */}
            <span className="fm-room" aria-hidden>
              {keyWords === words.send ? words.left(Math.max(left.length, 1)) : words.send}
            </span>
            {sending && <Spinner />}
          </button>
        </div>
      </Finished>

      <span className="kit-sr" role="status">
        {sent ? words.sent : sending ? words.sending : ''}
      </span>
    </div>
  );
}
