'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, RotateCcw, Search, X } from 'lucide-react';

import { ChecklistReview, type ChecklistVerdict } from '@/parts/checklist-review/checklist-review';
import { SearchNoneIcon } from '@/parts/kit/icons';
import { Segmented, tabId } from '@/site/segmented';
import { SHEET_H, SHEET_W, SheetArt } from './sheets';
import {
  PRODUCT,
  PROJECT,
  PROJECT_FACTS,
  RULES,
  SHEETS,
  TREES_NOTE,
  type Box,
  type Measure,
  type PlanRule,
  type SheetId,
} from './story';

import './flow.css';

type StepId = 'check' | 'review' | 'change' | 'send';
type Tab = 'checks' | 'project' | 'sheets';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'check', label: 'Check' },
  { id: 'review', label: 'Review' },
  { id: 'change', label: 'Change' },
  { id: 'send', label: 'Send' },
];

const TABS: { id: Tab; label: string }[] = [
  { id: 'checks', label: 'Checks' },
  { id: 'project', label: 'Project' },
  { id: 'sheets', label: 'Sheets' },
];

/** Everything on the stage at one moment. */
interface World {
  step: StepId;
  /** How many rules the agent has checked, in the order of RULES. The rest are not in the list yet. */
  reached: number;
  /** The rule the agent is looking at while it checks. */
  looking: string | null;
  checking: boolean;
  sheet: SheetId;
  open: string | null;
  /** The rules opened in this step, so the film knows what it has shown. */
  opened: string[];
  verdicts: Record<string, ChecklistVerdict>;
  /** How much of the reviewer's note on the street trees is written. */
  typed: number;
  sent: boolean;
  /** Goes up when a person asks to be taken to a rule again, after moving the drawing by hand. */
  aim: number;
}

const ALL = RULES.length;
const READY: World = {
  step: 'review',
  reached: ALL,
  looking: null,
  checking: false,
  sheet: 'a1',
  open: null,
  opened: [],
  verdicts: {},
  typed: 0,
  sent: false,
  aim: 0,
};
const CHECK_START: World = { ...READY, step: 'check', reached: 0, checking: true };
const CHANGED: World = { ...READY, step: 'send', verdicts: { trees: 'fail' }, typed: TREES_NOTE.length };

/** Where a step stands the moment it is opened by hand. */
const ENTRIES: Record<StepId, World> = {
  check: CHECK_START,
  review: READY,
  change: { ...READY, step: 'change' },
  send: CHANGED,
};

/** One telling moment of each step, drawn with no motion: ?step=<id>. */
const STILLS: Record<StepId, World> = {
  check: { ...CHECK_START, reached: 5, looking: 'coverage' },
  review: { ...READY, open: 'rear', opened: ['rear'] },
  change: {
    ...READY,
    step: 'change',
    open: 'trees',
    opened: ['trees'],
    verdicts: { trees: 'fail' },
    typed: TREES_NOTE.length,
  },
  send: { ...CHANGED, sent: true },
};

/** The step a card of the flow rests on. */
const TILE_STEP: StepId = 'review';
/** How long the first press waits when a card's film picks up from its still: the screen has been read already. */
const PICK_UP_MS = 1200;

/** How long the agent looks at each rule while it checks, and how long it takes to turn to the next sheet. */
const LOOK_MS = 560;
const TURN_MS = 900;
/** How fast the film writes the reviewer's note, one letter at a time. */
const TYPE_MS = 26;

/** The four verdict drawings, on a 12 by 12 grid, as Checklist review draws them. */
const ICONS: Record<ChecklistVerdict, string> = {
  pass: 'M2.6 6.4l2.2 2.2 4.6-5',
  fail: 'M6 2.3v5M5.75 9.8a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  ask: 'M3.9 4.4a2.1 2.1 0 1 1 3.15 1.8c-.6.35-1.05.75-1.05 1.15M5.75 9.8a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  na: 'M3.2 6h5.6',
};

const flags = (verdict: ChecklistVerdict) => verdict === 'fail' || verdict === 'ask';
const ruleOf = (id: string | null) => RULES.find((rule) => rule.id === id);
const sheetOf = (id: SheetId) => SHEETS.find((sheet) => sheet.id === id) ?? SHEETS[0];

/** A button the film presses next (or a step it takes), how long it waits first, and a key so each happens once. */
interface Cue {
  key: string;
  wait: number;
  press?: string;
  run?: () => void;
}

/* The drawing ------------------------------------------------------------------------------------------------- */

interface View {
  s: number;
  x: number;
  y: number;
}

/** The light on the sheet: where it is, in whose colour, and how much it dims around it. */
interface Spot {
  box: Box;
  tone: ChecklistVerdict | 'look';
  depth: 'look' | 'lit' | 'open';
}

interface Pin {
  id: string;
  name: string;
  box: Box;
  verdict: ChecklistVerdict;
}

/** The room the floating bar takes at the foot of the drawing. */
const BAR_ROOM = 64;

const fitView = (w: number, h: number): View => {
  const s = Math.min((w - 64) / SHEET_W, (h - BAR_ROOM - 40) / SHEET_H);
  return { s, x: (w - SHEET_W * s) / 2, y: (h - BAR_ROOM - SHEET_H * s) / 2 + 8 };
};

/** A place near the edge of the sheet does not pull empty ground into view: the sheet still fills the drawing. */
const hug = (at: number, room: number, length: number) => {
  const edge = 20;
  if (length + edge * 2 <= room) return (room - length) / 2;
  return Math.min(edge, Math.max(room - edge - length, at));
};

const focusView = (w: number, h: number, box: Box): View => {
  const fit = fitView(w, h).s;
  const room = h - BAR_ROOM;
  // Close enough to read the place, far enough to keep what is round it.
  const s = Math.max(fit * 1.15, Math.min(fit * 1.9, (w * 0.42) / box.w, (room * 0.42) / box.h));
  return {
    s,
    x: hug(w / 2 - (box.x + box.w / 2) * s, w, SHEET_W * s),
    y: hug(room / 2 - (box.y + box.h / 2) * s + 8, h, SHEET_H * s),
  };
};

/** A view moved by hand keeps the sheet on screen and its zoom within reason. */
const settle = (view: View, w: number, h: number): View => {
  const fit = fitView(w, h).s;
  const s = Math.min(fit * 6, Math.max(fit * 0.7, view.s));
  const keep = 80;
  const x = Math.min(w - keep, Math.max(keep - SHEET_W * s, view.x));
  const y = Math.min(h - keep, Math.max(keep - SHEET_H * s, view.y));
  return { s, x, y };
};

function Drawing({
  sheet,
  focus,
  aim,
  spot,
  pins,
  measure,
  checking,
  still,
  onPin,
  onSheet,
}: {
  sheet: SheetId;
  focus: Box | null;
  aim: string;
  spot: Spot | null;
  pins: Pin[];
  measure: (Measure & { verdict: ChecklistVerdict; box: Box }) | null;
  checking: boolean;
  still: boolean;
  onPin: (id: string) => void;
  onSheet: (id: SheetId) => void;
}) {
  const room = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  // A view the person set by hand: the zoom keys, a drag, the wheel. A new rule or sheet takes the drawing back.
  const [free, setFree] = useState<View | null>(null);
  const [lastAim, setLastAim] = useState(aim);
  if (aim !== lastAim) {
    setLastAim(aim);
    setFree(null);
  }
  // While the hand moves the drawing it follows at once; everything else glides.
  const [instant, setInstant] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; from: View } | null>(null);
  const wheelEnd = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const node = room.current;
    if (!node) return;
    const measureRoom = () => setSize({ w: node.clientWidth, h: node.clientHeight });
    measureRoom();
    const watch = new ResizeObserver(measureRoom);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const target = size ? (focus ? focusView(size.w, size.h, focus) : fitView(size.w, size.h)) : null;
  const view = free ?? target;
  const labelBelow =
    !!measure && !!view && !!size && size.w - (view.x + (measure.box.x + measure.box.w) * view.s) < 200;
  const viewNow = useRef(view);
  viewNow.current = view;

  // The wheel pans, and with the zoom gesture of a trackpad (or Ctrl) it zooms round the pointer.
  useEffect(() => {
    const node = room.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      const now = viewNow.current;
      if (!now) return;
      event.preventDefault();
      const box = node.getBoundingClientRect();
      const w = node.clientWidth;
      const h = node.clientHeight;
      // The room may be drawn scaled (on a card), so the pointer is measured in its own pixels.
      const k = box.width / w || 1;
      let next: View;
      if (event.ctrlKey) {
        const px = (event.clientX - box.left) / k;
        const py = (event.clientY - box.top) / k;
        const s = now.s * Math.exp(-event.deltaY * 0.01);
        next = { s, x: px - (px - now.x) * (s / now.s), y: py - (py - now.y) * (s / now.s) };
      } else {
        next = { ...now, x: now.x - event.deltaX / k, y: now.y - event.deltaY / k };
      }
      setInstant(true);
      window.clearTimeout(wheelEnd.current);
      wheelEnd.current = window.setTimeout(() => setInstant(false), 160);
      setFree(settle(next, w, h));
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', onWheel);
      window.clearTimeout(wheelEnd.current);
    };
  }, []);

  const zoom = (by: number) => {
    const node = room.current;
    if (!node || !view) return;
    const w = node.clientWidth;
    const h = node.clientHeight;
    const cx = w / 2;
    const cy = (h - BAR_ROOM) / 2;
    const s = view.s * by;
    setInstant(false);
    setFree(settle({ s, x: cx - (cx - view.x) * (s / view.s), y: cy - (cy - view.y) * (s / view.s) }, w, h));
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !view || (event.target as Element).closest('button')) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: view };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const held = drag.current;
    const node = room.current;
    if (!held || held.id !== event.pointerId || !node) return;
    const k = node.getBoundingClientRect().width / node.clientWidth || 1;
    const dx = (event.clientX - held.x) / k;
    const dy = (event.clientY - held.y) / k;
    if (!instant && Math.hypot(dx, dy) < 3) return;
    setInstant(true);
    setFree(settle({ ...held.from, x: held.from.x + dx, y: held.from.y + dy }, node.clientWidth, node.clientHeight));
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setInstant(false);
  };

  // The light keeps its place while it fades out, but never onto another sheet.
  const lastSpot = useRef<{ sheet: SheetId; spot: Spot } | null>(null);
  if (spot) lastSpot.current = { sheet, spot };
  const shownSpot = spot ?? (lastSpot.current?.sheet === sheet ? lastSpot.current.spot : null);
  const index = SHEETS.findIndex((item) => item.id === sheet);
  const current = sheetOf(sheet);

  return (
    <div
      ref={room}
      className="pc-room"
      data-instant={instant || still || undefined}
      data-grab={Boolean(free) || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {view && (
        <div
          className="pc-sheet"
          style={
            {
              '--pc-s': view.s,
              transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})`,
            } as CSSProperties
          }
        >
          <SheetArt id={sheet} className="pc-art-svg" />

          {/* The light on the place a rule rests on. Its shadow dims the rest of the sheet. */}
          <div className="pc-clip" aria-hidden>
            {shownSpot && (
              <div
                className="pc-spot"
                data-on={Boolean(spot)}
                data-tone={shownSpot.tone}
                data-depth={shownSpot.depth}
                style={{
                  left: shownSpot.box.x,
                  top: shownSpot.box.y,
                  width: shownSpot.box.w,
                  height: shownSpot.box.h,
                }}
              />
            )}
          </div>

          {measure && (
            <svg
              key={`${measure.x1}-${measure.y1}`}
              className="pc-measure"
              data-tone={measure.verdict}
              data-missing={measure.missing || undefined}
              viewBox={`0 0 ${SHEET_W} ${SHEET_H}`}
              aria-hidden
            >
              <path pathLength={1} d={`M${measure.x1} ${measure.y1}L${measure.x2} ${measure.y2}`} />
              {[
                [measure.x1, measure.y1],
                [measure.x2, measure.y2],
              ].map(([x, y]) => (
                <path key={`${x}-${y}`} className="pc-measure-end" d={`M${x - 9} ${y}H${x + 9}`} />
              ))}
            </svg>
          )}
          {measure && (
            <span
              key={measure.label}
              className="pc-measure-label"
              data-tone={measure.verdict}
              data-side={labelBelow ? 'below' : undefined}
              // Just outside the lit place, so it covers nothing the light is on: level with the line, or under the place when the drawing has no room on its right.
              style={
                labelBelow
                  ? { left: measure.box.x + measure.box.w / 2, top: measure.box.y + measure.box.h }
                  : { left: measure.box.x + measure.box.w, top: (measure.y1 + measure.y2) / 2 }
              }
            >
              {measure.label}
            </span>
          )}

          {pins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              className="pc-pin"
              data-verdict={pin.verdict}
              data-tip={pin.name}
              aria-label={pin.name}
              style={{ left: pin.box.x + pin.box.w, top: pin.box.y }}
              onClick={() => onPin(pin.id)}
            >
              <svg key={pin.verdict} viewBox="0 0 12 12" aria-hidden>
                <path d={ICONS[pin.verdict]} />
              </svg>
            </button>
          ))}
        </div>
      )}

      {/* The bar at the foot of the drawing: which sheet, the way to the others, and the zoom. */}
      <div className="pc-bar-float" data-checking={checking || undefined}>
        <button
          type="button"
          className="pc-step"
          aria-label="Previous sheet"
          data-tip="Previous sheet"
          onClick={() => onSheet(SHEETS[(index - 1 + SHEETS.length) % SHEETS.length].id)}
        >
          <ChevronLeft aria-hidden />
        </button>
        <span className="pc-where" aria-live="polite">
          <span key={sheet}>
            <b>{current.number}</b>
            {current.name}
          </span>
        </span>
        <button
          type="button"
          className="pc-step"
          aria-label="Next sheet"
          data-tip="Next sheet"
          onClick={() => onSheet(SHEETS[(index + 1) % SHEETS.length].id)}
        >
          <ChevronRight aria-hidden />
        </button>
        <span className="pc-bar-rule" aria-hidden />
        <button
          type="button"
          className="pc-step"
          aria-label="Zoom out"
          data-tip="Zoom out"
          onClick={() => zoom(1 / 1.35)}
        >
          <Minus aria-hidden />
        </button>
        <button type="button" className="pc-step" aria-label="Zoom in" data-tip="Zoom in" onClick={() => zoom(1.35)}>
          <Plus aria-hidden />
        </button>
      </div>
    </div>
  );
}

/* The app ------------------------------------------------------------------------------------------------------ */

/** The made-up product's mark: two sheets of a plan set, one over the other. */
function Mark() {
  return (
    <span className="pc-mark" aria-hidden>
      <svg viewBox="0 0 16 16" fill="currentColor">
        <rect x="5" y="2" width="9" height="10" rx="1.8" opacity="0.45" />
        <rect x="2" y="4.5" width="9" height="9.5" rx="1.8" />
      </svg>
    </span>
  );
}

/**
 * Plan check beside the drawing: a permit reviewer's screen, built from Checklist review and a drawing of the plan set.
 * The agent checks the set rule by rule, each verdict lands on its place on the sheet, the reviewer changes one the
 * agent got wrong, and one press sends the notes. It plays by itself; a press inside the app hands it to the person.
 * `lead` and `aside` are the site's own ends of the top strip. With `tile` it draws only the app, as a picture for a
 * card: still on one step, and playing on from that step while `playing` is on.
 */
export function PlanCheckFlow({
  lead,
  aside,
  tile = false,
  playing = false,
}: {
  lead?: ReactNode;
  aside?: ReactNode;
  tile?: boolean;
  playing?: boolean;
}) {
  const [run, setRun] = useState<{ step: StepId; nonce: number }>({ step: tile ? TILE_STEP : 'check', nonce: 0 });
  const [still, setStill] = useState(tile);
  // A page opens with the film paused: the agent checks the set once, then the visitor has it. A card plays it.
  const [film, setFilm] = useState(tile);
  const [world, setWorld] = useState<World>(tile ? STILLS[TILE_STEP] : CHECK_START);
  const [tab, setTab] = useState<Tab>('checks');
  const [query, setQuery] = useState('');
  const [lit, setLit] = useState<string | null>(null);
  const now = useRef(world);
  const timers = useRef<Map<string, number[]>>(new Map());
  const frame = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // True from the moment a card starts to play until its first press.
  const pickedUp = useRef(false);
  const panel = useId();

  const put = (next: World) => {
    now.current = next;
    setWorld(next);
  };
  const patch = (change: Partial<World>) => put({ ...now.current, ...change });

  const stop = (owner?: string) => {
    for (const [name, all] of timers.current) {
      if (owner && name !== owner) continue;
      all.forEach((timer) => window.clearTimeout(timer));
      timers.current.delete(name);
    }
  };
  const later = (owner: string, ms: number, then: () => void) => {
    const all = timers.current.get(owner) ?? [];
    all.push(window.setTimeout(then, ms));
    timers.current.set(owner, all);
  };

  /* Step 1: the agent goes through the set, sheet by sheet, and looks at the place each rule rests on. */
  const checkBeats = () => {
    let at = 700;
    let sheet: SheetId = 'a1';
    RULES.forEach((rule, index) => {
      if (rule.sheet && rule.sheet !== sheet) {
        const turnTo = rule.sheet;
        sheet = turnTo;
        later('scene', at, () => patch({ looking: null }));
        later('scene', at + 260, () => patch({ sheet: turnTo }));
        at += TURN_MS;
      }
      later('scene', at, () => patch({ looking: rule.box ? rule.id : null, reached: index + 1 }));
      at += LOOK_MS;
    });
    later('scene', at, () => patch({ looking: null, checking: false, sheet: 'a1' }));
  };

  /* Step 3: the reviewer writes the note that goes with the rule they changed. */
  const typeNote = () => {
    stop('type');
    for (let count = now.current.typed + 1; count <= TREES_NOTE.length; count += 1) {
      later('type', (count - now.current.typed) * TYPE_MS, () => patch({ typed: count }));
    }
  };

  const enter = (step: StepId) => {
    stop();
    put(ENTRIES[step]);
    if (step === 'check') checkBeats();
  };
  const enterRef = useRef(enter);
  enterRef.current = enter;

  /** The film moves on to the next step, keeping everything decided so far. */
  const goTo = (step: StepId) => {
    stop('scene');
    put({ ...now.current, step, open: null, opened: [], sheet: 'a1' });
  };

  // ?step=<id> draws one step still, for a picture.
  useEffect(() => {
    if (tile) return;
    const step = new URLSearchParams(window.location.search).get('step');
    if (step && STEPS.some((item) => item.id === step)) {
      setStill(true);
      setRun({ step: step as StepId, nonce: 1 });
    }
  }, [tile]);

  // On a card: at rest it is a still of one step; under the pointer the film picks up from that still as it stands,
  // with the rule it shows still open, and goes on from there.
  useEffect(() => {
    if (!tile) return;
    stop();
    setFilm(true);
    setStill(!playing);
    pickedUp.current = playing;
    if (!playing) setRun((last) => ({ step: TILE_STEP, nonce: last.nonce + 1 }));
  }, [tile, playing]);

  // The parts' own ways in were held while the card stood still; letting go of the still must not play them now,
  // and a card that comes to rest shows its still as it first stood, with the list back at its top.
  useLayoutEffect(() => {
    if (!tile) return;
    if (still) {
      list.current?.scrollTo({ top: 0 });
      return;
    }
    for (const run of frame.current?.getAnimations({ subtree: true }) ?? []) {
      if (run instanceof CSSAnimation && run.effect?.getComputedTiming().iterations !== Infinity) run.finish();
    }
  }, [tile, still]);

  useEffect(() => {
    stop();
    if (still) {
      put(STILLS[run.step]);
      return;
    }
    if (!pickedUp.current) enterRef.current(run.step);
    return () => stop();
  }, [run, still]);

  const cueOf = (w: World): Cue | null => {
    if (w.step === 'check') return w.checking ? null : { key: 'to-review', wait: 1700, run: () => goTo('review') };
    if (w.step === 'review') {
      if (!w.opened.includes('rear')) return { key: 'open-rear', wait: 1300, press: '[data-rule="rear"] .cr-name' };
      if (!w.opened.includes('height'))
        return { key: 'open-height', wait: 4200, press: '[data-rule="height"] .cr-name' };
      return { key: 'to-change', wait: 4400, run: () => goTo('change') };
    }
    if (w.step === 'change') {
      if (!w.opened.includes('trees')) return { key: 'open-trees', wait: 1300, press: '[data-rule="trees"] .cr-name' };
      if (w.verdicts.trees !== 'fail')
        return { key: 'fail-trees', wait: 2800, press: '[data-rule="trees"] .cr-cell[data-option="fail"]' };
      if (w.typed < TREES_NOTE.length) return { key: 'type-trees', wait: 700, run: typeNote };
      return { key: 'to-send', wait: 2200, run: () => goTo('send') };
    }
    if (!w.sent) return { key: 'send', wait: 1900, press: '.cr-key' };
    return null;
  };

  // The film presses the next button by itself, as a person would, once the screen has had time to be read.
  const cue = film && !still ? cueOf(world) : null;
  const cueNow = useRef(cue);
  cueNow.current = cue;
  const cueKey = cue?.key;
  const cueWait = cue?.wait ?? 0;
  useEffect(() => {
    if (!cueKey) return;
    const timer = window.setTimeout(
      () => {
        const next = cueNow.current;
        if (!next || next.key !== cueKey) return;
        pickedUp.current = false;
        if (next.press) frame.current?.querySelector<HTMLButtonElement>(next.press)?.click();
        next.run?.();
      },
      pickedUp.current ? Math.min(cueWait, PICK_UP_MS) : cueWait,
    );
    return () => window.clearTimeout(timer);
  }, [cueKey, cueWait]);

  // A real press inside the app hands the story to the person.
  const takeOver = (event: PointerEvent | KeyboardEvent) => {
    if (event.nativeEvent.isTrusted && film) setFilm(false);
  };

  const jump = (step: StepId) => {
    // The step's world goes in with the switch itself, so no frame draws the old world in the new view.
    stop();
    put(ENTRIES[step]);
    setQuery('');
    setStill(false);
    setRun({ step, nonce: run.nonce + 1 });
  };

  /** Opens a rule, and turns the drawing to the sheet it rests on. */
  const openRule = (id: string | null) => {
    const rule = ruleOf(id);
    patch({
      open: id,
      sheet: rule?.sheet ?? now.current.sheet,
      opened: id && !now.current.opened.includes(id) ? [...now.current.opened, id] : now.current.opened,
    });
  };

  const pickSheet = (id: SheetId) => {
    const open = ruleOf(now.current.open);
    patch({ sheet: id, open: open?.sheet === id ? open.id : null, aim: now.current.aim + 1 });
  };

  // An opened rule ends up fully in view in the list, once it has made its room. A card that picks up from its still
  // leaves the list where the still had it.
  useEffect(() => {
    const id = world.open;
    const pane = list.current;
    if (!id || !pane || still || pickedUp.current) return;
    const timer = window.setTimeout(() => {
      const row = pane.querySelector<HTMLElement>(`[data-rule="${id}"]`);
      if (!row || pane.scrollHeight <= pane.clientHeight) return;
      let top = 0;
      for (let node: HTMLElement | null = row; node && node !== pane; node = node.offsetParent as HTMLElement | null)
        top += node.offsetTop;
      const bottom = top + row.offsetHeight;
      const from = pane.scrollTop;
      const to =
        top < from + 8
          ? top - 8
          : bottom > from + pane.clientHeight - 12
            ? Math.min(top - 8, bottom - pane.clientHeight + 16)
            : from;
      if (to !== from) pane.scrollTo({ top: to, behavior: 'smooth' });
    }, 460);
    return () => window.clearTimeout(timer);
  }, [world.open, still]);

  const wanted = query.trim().toLowerCase();
  const reached = RULES.slice(0, world.reached).map((rule) =>
    rule.id === 'trees' && world.typed > 0 ? { ...rule, note: TREES_NOTE.slice(0, world.typed) } : rule,
  );
  const shown = wanted ? reached.filter((rule) => rule.name.toLowerCase().includes(wanted)) : reached;
  const verdictOf = (rule: PlanRule) => world.verdicts[rule.id] ?? rule.verdict;

  // What the drawing shows: the light (the agent's eye while it checks, else the rule under the pointer, else the
  // open rule), the pins of the flagged rules on this sheet, and what the agent measured for the open rule.
  const open = ruleOf(world.open);
  const looking = ruleOf(world.looking);
  const hovered = ruleOf(lit);
  // A rule from another sheet turns the drawing to that sheet while the light is on it, and the sheet comes back after.
  const peek =
    !world.checking && !world.sent && hovered?.sheet && hovered.box && hovered.sheet !== world.sheet
      ? hovered.sheet
      : null;
  const sheet = peek ?? world.sheet;
  const onSheet = (rule: PlanRule | undefined): rule is PlanRule & { box: Box } =>
    Boolean(rule?.box && rule.sheet === sheet);
  let spot: Spot | null = null;
  if (onSheet(looking)) spot = { box: looking.box, tone: 'look', depth: 'look' };
  else if (!world.checking && onSheet(hovered)) spot = { box: hovered.box, tone: verdictOf(hovered), depth: 'lit' };
  else if (!world.checking && onSheet(open)) spot = { box: open.box, tone: verdictOf(open), depth: 'open' };
  const pins: Pin[] = reached
    .filter((rule) => onSheet(rule) && (flags(verdictOf(rule)) || rule.id === world.open || rule.id === lit))
    .map((rule) => ({ id: rule.id, name: rule.name, box: rule.box as Box, verdict: verdictOf(rule) }));
  const measure =
    !world.checking && onSheet(open) && open.measure
      ? { ...open.measure, verdict: verdictOf(open), box: open.box }
      : null;
  const focus = !world.checking && !world.sent && onSheet(open) ? open.box : null;
  const flaggedOn = (sheet: SheetId) => reached.filter((rule) => rule.sheet === sheet && flags(verdictOf(rule)));

  const checksPane = (
    <>
      <div className="pc-search">
        <Search className="pc-search-glyph" aria-hidden />
        <input
          value={query}
          placeholder="Search rules"
          aria-label="Search rules"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button type="button" className="pc-clear" aria-label="Clear search" onClick={() => setQuery('')}>
            <X aria-hidden />
          </button>
        )}
      </div>
      <div ref={list} className="pc-list">
        {/* The review stays put while a search finds nothing, so nothing written in it is lost. */}
        <div hidden={shown.length === 0 && world.reached > 0}>
          <ChecklistReview
            key={run.nonce}
            title="Plan check"
            subtitle="Permit set from Varga Studio"
            checking={world.checking ? `Checking ${sheetOf(world.sheet).number} ${sheetOf(world.sheet).name}` : null}
            checks={shown.length === 0 ? reached : shown}
            verdicts={world.verdicts}
            onVerdictsChange={(verdicts) => patch({ verdicts })}
            open={world.open}
            onOpenChange={openRule}
            onLight={setLit}
            sent={world.sent}
            onSend={() => patch({ sent: true, open: null })}
            onSource={(id) => {
              openRule(id);
              patch({ aim: now.current.aim + 1 });
            }}
            words={{
              note: 'Note to the applicant',
              sentBody: (notes) =>
                notes === 0
                  ? 'Nothing was flagged.'
                  : `The applicant gets your ${notes} ${notes === 1 ? 'note' : 'notes'}.`,
            }}
            still={still}
          />
        </div>
        {shown.length === 0 && world.reached > 0 && (
          <div className="pc-empty" role="status">
            <span className="pc-empty-icon" aria-hidden>
              <SearchNoneIcon />
            </span>
            <p className="pc-empty-title">No rule matches “{query.trim()}”</p>
            <button type="button" className="pc-empty-link" onClick={() => setQuery('')}>
              Clear search
            </button>
          </div>
        )}
      </div>
    </>
  );

  const app = (
    <div
      ref={frame}
      className="pc-window"
      data-still={still}
      data-tile={tile || undefined}
      onPointerDownCapture={takeOver}
      onKeyDownCapture={takeOver}
    >
      <header className="pc-head">
        <span className="pc-brand">
          <Mark />
          {PRODUCT}
        </span>
        <span className="pc-crumb" aria-hidden>
          /
        </span>
        <span className="pc-project">{PROJECT.address}</span>
        <span className="pc-id">{PROJECT.id}</span>
        <span className="pc-round">{PROJECT.round}</span>
      </header>

      <div className="pc-body">
        <aside className="pc-side" data-checking={world.checking || undefined}>
          <div className="pc-tabs">
            <Segmented
              small
              tabs
              label="Sidebar"
              panel={panel}
              items={TABS}
              value={tab}
              onChange={(id) => setTab(id as Tab)}
            />
          </div>
          <div id={panel} role="tabpanel" aria-labelledby={tabId(panel, tab)} className="pc-panel">
            <div className="pc-panel-in" hidden={tab !== 'checks'}>
              {checksPane}
            </div>
            {tab === 'project' && (
              <div className="pc-panel-in pc-scroll">
                <dl className="pc-facts">
                  {PROJECT_FACTS.map((fact) => (
                    <div key={fact.label} className="pc-fact">
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {tab === 'sheets' && (
              <div className="pc-panel-in pc-scroll">
                <ul className="pc-sheets">
                  {SHEETS.map((sheet) => {
                    const flagged = flaggedOn(sheet.id);
                    const fails = flagged.some((rule) => verdictOf(rule) === 'fail');
                    return (
                      <li key={sheet.id}>
                        <button
                          type="button"
                          className="pc-sheet-row"
                          aria-current={sheet.id === world.sheet}
                          onClick={() => pickSheet(sheet.id)}
                        >
                          <span className="pc-thumb">
                            <SheetArt id={sheet.id} />
                          </span>
                          <span className="pc-sheet-words">
                            <span className="pc-sheet-number">{sheet.number}</span>
                            <span className="pc-sheet-name">{sheet.name}</span>
                          </span>
                          {flagged.length > 0 && (
                            <span className="pc-sheet-flag" data-tone={fails ? 'fail' : 'ask'}>
                              {flagged.length} flagged
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </aside>

        <section className="pc-view" aria-label="Drawing">
          <Drawing
            sheet={sheet}
            focus={focus}
            aim={`${sheet}-${world.open}-${world.aim}-${world.sent}`}
            spot={spot}
            pins={pins}
            measure={measure}
            checking={world.checking}
            still={still}
            onPin={(id) => {
              setTab('checks');
              setQuery('');
              openRule(id);
            }}
            onSheet={pickSheet}
          />
        </section>
      </div>
    </div>
  );

  if (tile) return app;

  return (
    <div className="pc-page">
      <div className="pc-strip">
        <div className="pc-strip-lead">{lead}</div>
        <span />
        <div className="pc-strip-aside">{aside}</div>
      </div>

      {app}

      <div className="pc-strip pc-film">
        <button
          type="button"
          className="site-chip"
          onClick={() => {
            const on = !film || still;
            if (still) jump(STEPS.find((step) => step.id === world.step)?.id ?? 'check');
            setFilm(on);
          }}
        >
          {film && !still ? <Pause aria-hidden /> : <Play aria-hidden />}
          <span className="pc-film-word">{film && !still ? 'Pause' : 'Play film'}</span>
        </button>
        <button
          type="button"
          className="site-chip"
          aria-label="Replay"
          onClick={() => {
            setFilm(true);
            jump('check');
          }}
        >
          <RotateCcw aria-hidden />
          <span className="pc-film-word">Replay</span>
        </button>
        <span className="pc-film-rule" aria-hidden />
        <div className="pc-film-steps">
          <Segmented
            small
            label="Step"
            items={STEPS}
            value={world.step}
            onChange={(id) => {
              // A step picked by hand is yours to look at: the film stops until it is played again.
              setFilm(false);
              jump(id as StepId);
            }}
          />
        </div>
      </div>
    </div>
  );
}
