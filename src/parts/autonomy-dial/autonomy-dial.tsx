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
import { Check, ChevronDown, Lock } from 'lucide-react';

import { AskIcon, BellIcon, BoltIcon, HandIcon } from '@/parts/kit/icons';
import { holdOnce, usePress } from '@/parts/kit/ui';
import './autonomy-dial.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the agent does with one kind of action. */
export type Mode = 'you' | 'ask' | 'tell' | 'own';

// From least free to most.
const MODES: Mode[] = ['you', 'ask', 'tell', 'own'];

export interface Level {
  id: string;
  /** Short, shown at its stop on the ring: "Ask first". */
  name: string;
  /** One sentence that says what this level means. */
  text: string;
  /** What happens to each action at this level, by action id. */
  modes: Record<string, Mode>;
}

export interface Action {
  id: string;
  icon: ReactNode;
  name: string;
  /** The freest mode this action may ever take. Freer ones show locked in its menu. */
  limit?: Mode;
  /** Why it is limited, said at the foot of its menu. */
  limitNote?: string;
}

export interface AutonomyDialProps {
  /** Without it, `words.title`. */
  title?: string;
  /** Quiet words at the right of the title, for example the agent's name. */
  note?: string;
  /** Two to six levels, from least free to most. Four reads best. */
  levels: Level[];
  /** The kinds of action the list shows, safest first. */
  actions: Action[];
  /** How the control is drawn: a knob with its scale round it, or the same knob rolling on a rail, where there is less room. */
  shape?: 'knob' | 'rail';
  /** The index of the level. Leave out to let the dial keep its own. */
  value?: number;
  defaultValue?: number;
  onChange?: (index: number) => void;
  /** Actions the person has set by hand, by action id. They keep their mode when the dial turns. */
  defaultPicks?: Record<string, Mode>;
  /** Called when the person sets one action by hand. Null means it follows the dial again. */
  onPick?: (actionId: string, mode: Mode | null) => void;
  /** Opens this action's menu from the start, for a picture or a docs page. */
  defaultOpen?: string;
  /** Without it, `words.modeNames`. */
  modeNames?: Partial<Record<Mode, string>>;
  words?: Partial<Omit<typeof WORDS, 'modeNames'>> & { modeNames?: Partial<typeof WORDS.modeNames> };
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Turns the knob up from the first stop as the dial appears, so the ring fills. Off, it stands on its level from the
   *  first frame, for a dial that takes over from a picture of itself. */
  arrive?: boolean;
}

// The scale starts at eight o'clock and runs clockwise to four o'clock.
const START = 150;
const SWEEP = 240;
const TICK_EVERY = 4;
const TICK_WIDE = 0.9;
const RING = 87;
const NAME_AT = 103;
// Too close to the middle the angle swings wildly, so the pointer is ignored there.
const DEAD = 12;
const CATCH_MS = 110;
/** How long the first fill takes. The CSS holds the same number. */
const ENTRY_MS = 1200;
// On a rail the knob is this wide, in px, and the scale has this many ticks from one stop to the next.
const WHEEL = 56;
const RAIL_TICKS = 16;

const WORDS = {
  yours: 'Set by you',
  /** The note beside the choice the dial's level gives, in a row's menu. */
  level: (number: number): ReactNode => <>Level {number}</>,
  /** Above the number in the knob's face. */
  cap: 'Level',
  /** Under the number in the knob's face. */
  of: (count: number): ReactNode => <>of {count}</>,
  title: 'Autonomy',
  modeNames: {
    you: 'You do it',
    ask: 'Asks you first',
    tell: 'Tells you after',
    own: 'On its own',
  },
};

const MODE_ICONS: Record<Mode, ReactNode> = {
  you: <HandIcon />,
  ask: <AskIcon />,
  tell: <BellIcon />,
  own: <BoltIcon />,
};

function point(radius: number, turn: number) {
  const angle = ((START + turn) * Math.PI) / 180;
  return [radius * Math.cos(angle), radius * Math.sin(angle)] as const;
}

function arc(radius: number, from: number, to: number) {
  const [x1, y1] = point(radius, from);
  const [x2, y2] = point(radius, to);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const RING_PATH = arc(RING, -TICK_WIDE / 2, SWEEP + TICK_WIDE / 2);
const RING_LENGTH = SWEEP + TICK_WIDE;

// The menu opens and behaves like the house Select: it grows from the button's corner in 150ms, leaves in 150ms,
// the keyboard stays on the button, the pointer and the arrow keys share one highlight, and only the keys draw a ring.
const HIDE_MS = 150;

function ModePicker({
  action,
  mode,
  fromDial,
  levelNumber,
  names,
  words,
  picked,
  defaultOpen = false,
  onPick,
}: {
  action: Action;
  mode: Mode;
  /** What the dial's level gives this action. Picking it hands the action back to the dial. */
  fromDial: Mode;
  levelNumber: number;
  names: Record<Mode, string>;
  words: typeof WORDS;
  /** True once the person has set this action by hand. */
  picked: boolean;
  defaultOpen?: boolean;
  onPick: (mode: Mode) => void;
}) {
  const free = (item: Mode) => !action.limit || MODES.indexOf(item) <= MODES.indexOf(action.limit);
  const choices = MODES.filter(free);
  const [open, setOpen] = useState(defaultOpen);
  // The panel stays in the page while it fades out.
  const [present, setPresent] = useState(defaultOpen);
  const [active, setActive] = useState(mode);
  const [byKeys, setByKeys] = useState(false);
  const [up, setUp] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const id = useId();

  const show = () => {
    setActive(mode);
    setByKeys(false);
    setPresent(true);
    setOpen(true);
  };
  const hide = () => setOpen(false);
  const confirm = (item: Mode) => {
    onPick(item);
    hide();
  };

  useEffect(() => {
    if (open || !present) return;
    const timer = window.setTimeout(() => setPresent(false), HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [open, present]);

  // No room under the row: the panel opens above it.
  useLayoutEffect(() => {
    if (!open || !wrap.current || !panel.current) return;
    const box = wrap.current.getBoundingClientRect();
    const tall = panel.current.offsetHeight + 14;
    setUp(window.innerHeight - box.bottom < tall && box.top > tall);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: Event) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);

  const move = (to: Mode) => {
    setByKeys(true);
    setActive(to);
  };

  // The second click of a double click on a choice lands on whatever stood under the menu, often the next row's key.
  const press = usePress(mode);

  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Held down, Enter or Space counts once: each repeat would open the menu again, or shut it.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      return;
    }
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    const at = choices.indexOf(active);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(choices[(at + 1) % choices.length]!);
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(choices[(at - 1 + choices.length) % choices.length]!);
        break;
      case 'Home':
        event.preventDefault();
        move(choices[0]!);
        break;
      case 'End':
        event.preventDefault();
        move(choices[choices.length - 1]!);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        confirm(active);
        break;
      case 'Escape':
        event.preventDefault();
        hide();
        break;
      case 'Tab':
        hide();
        break;
      default: {
        // Typing the first letters jumps to the choice that starts with them.
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
        const now = Date.now();
        const text = (now - typed.current.at > 500 ? '' : typed.current.text) + event.key.toLowerCase();
        typed.current = { text, at: now };
        const hit = choices.find((item) => names[item].toLowerCase().startsWith(text));
        if (hit) move(hit);
      }
    }
  };

  return (
    <span ref={wrap} className="au-end">
      {/* Its room is held from the start, and every mode's words hold theirs in the key, so the action's name
          beside them keeps its lines when the dial turns or the row is set by hand. */}
      <span key={String(picked)} className="au-yours" data-shown={picked} aria-hidden={picked ? undefined : true}>
        {words.yours}
      </span>
      <button
        type="button"
        className="au-mode"
        data-mode={mode}
        // The select-only combobox: a button that keeps the keyboard and points at the highlighted option.
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={present ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-label={action.name}
        onClick={(event) => press(event, () => (open ? hide() : show()))}
        onKeyDown={onKey}
        // Space clicks a button on key up: the key down already did the work.
        onKeyUp={(event) => {
          if (event.key === ' ') event.preventDefault();
        }}
      >
        <span className="au-mode-box">
          {MODES.map((item) => (
            <span key={item} className="au-mode-words au-mode-room" aria-hidden>
              {MODE_ICONS[item]}
              {names[item]}
            </span>
          ))}
          <span key={mode} className="au-mode-words">
            {MODE_ICONS[mode]}
            {names[mode]}
          </span>
        </span>
        <ChevronDown className="au-chevron" />
      </button>

      {present && (
        <div
          ref={panel}
          id={`${id}-list`}
          className="au-menu"
          data-open={open}
          data-up={up}
          role="listbox"
          aria-label={action.name}
        >
          <div className="au-options">
            {MODES.map((item) => {
              const can = free(item);
              return (
                <div
                  key={item}
                  id={`${id}-${item}`}
                  role="option"
                  aria-selected={item === mode}
                  aria-disabled={!can}
                  className="au-option"
                  data-mode={item}
                  data-active={can && item === active}
                  data-selected={item === mode}
                  data-keys={can && byKeys && item === active}
                  data-locked={!can}
                  // Keeps the keyboard on the button.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => {
                    if (!can) return;
                    setByKeys(false);
                    setActive(item);
                  }}
                  onClick={() => {
                    if (can) confirm(item);
                  }}
                >
                  <span className="au-option-icon">{MODE_ICONS[item]}</span>
                  <span className="au-option-name">{names[item]}</span>
                  {can && item === fromDial && <span className="au-option-note">{words.level(levelNumber)}</span>}
                  {can ? <Check className="au-option-mark" /> : <Lock className="au-option-mark" />}
                </div>
              );
            })}
          </div>
          {action.limit && action.limitNote && <div className="au-menu-note">{action.limitNote}</div>}
        </div>
      )}
    </span>
  );
}

export function AutonomyDial({
  title: ownTitle,
  note,
  levels,
  actions,
  shape = 'knob',
  value,
  defaultValue = 0,
  onChange,
  defaultPicks,
  onPick,
  defaultOpen,
  modeNames,
  words: ownWords,
  still = false,
  arrive = true,
}: AutonomyDialProps) {
  const rail = shape === 'rail';
  const last = levels.length - 1;
  // Both shapes count the scale in the knob's degrees. On a rail the same span runs from left to right.
  const step = SWEEP / Math.max(last, 1);
  const [own, setOwn] = useState(defaultValue);
  const current = Math.max(0, Math.min(value ?? own, last));
  // The knob starts at zero and turns to its level a moment after it arrives, so the ring fills on entry.
  const [arrived, setArrived] = useState(still || !arrive);
  // The first fill takes its time and lands softly. Moves after it answer at the usual pace.
  const [entering, setEntering] = useState(!still && arrive);
  // Where a drag holds the knob, in degrees from the start of the scale. Null while it rests on a stop.
  const [held, setHeld] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dial = useRef<HTMLDivElement>(null);
  const heldNow = useRef<number | null>(null);
  const grab = useRef<{ x: number; y: number; scrolls: boolean; moved: boolean } | null>(null);
  const [picks, setPicks] = useState<Record<string, Mode>>(defaultPicks ?? {});
  const [pressed, setPressed] = useState(false);
  // True for the first moment of a drag, while the mark eases from its stop to the pointer.
  const [catching, setCatching] = useState(false);
  const catchTimer = useRef<number | undefined>(undefined);
  const maskId = `au-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const words = { ...WORDS, ...ownWords, modeNames: { ...WORDS.modeNames, ...ownWords?.modeNames } };
  const title = ownTitle ?? words.title;
  const names = { ...words.modeNames, ...modeNames };

  const hold = (next: number | null) => {
    heldNow.current = next;
    setHeld(next);
  };

  const choose = (index: number) => {
    const next = Math.max(0, Math.min(index, last));
    if (next === current) return;
    setEntering(false);
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };

  useEffect(() => {
    const calm = reducedMotion();
    const timer = window.setTimeout(() => setArrived(true), calm ? 0 : 360);
    const settled = window.setTimeout(() => setEntering(false), calm ? 0 : 360 + ENTRY_MS);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(settled);
      window.clearTimeout(catchTimer.current);
    };
  }, []);

  const turn = held ?? (arrived ? current * step : 0);

  // Where on the scale the pointer is, and whether that spot counts.
  const spotAt = (event: PointerEvent) => {
    const box = dial.current?.getBoundingClientRect();
    if (!box) return null;
    if (rail) {
      // The middle of the knob runs from half a knob inside one end of the rail to half a knob inside the other.
      const along = (event.clientX - box.left - WHEEL / 2) / (box.width - WHEEL);
      return { at: Math.max(0, Math.min(along, 1)) * SWEEP, dead: false, off: false };
    }
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const at = ((Math.atan2(y, x) * 180) / Math.PI - START + 720) % 360;
    const reach = Math.hypot(x, y);
    return {
      // The gap at the bottom belongs to the nearer end.
      at: at <= SWEEP ? at : at < SWEEP + (360 - SWEEP) / 2 ? SWEEP : 0,
      dead: reach < DEAD,
      off: reach > box.width / 2,
    };
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const spot = spotAt(event);
    if (!spot || spot.dead || spot.off) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // On the rail a finger may be starting to scroll the page: it moves the knob only once it runs along the rail or lifts.
    const scrolls = rail && event.pointerType === 'touch';
    grab.current = { x: event.clientX, y: event.clientY, scrolls, moved: false };
    if (scrolls) return;
    setPressed(true);
    // A press sweeps straight to the nearest stop, so a click never runs to the pointer and back.
    choose(Math.round(spot.at / step));
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    const spot = spotAt(event);
    if (!hand || !spot) return;
    const across = Math.abs(event.clientX - hand.x);
    const down = Math.abs(event.clientY - hand.y);
    if (!hand.moved && hand.scrolls && down >= 4 && down > across) {
      grab.current = null;
      return;
    }
    if (!hand.moved && Math.hypot(across, down) < 4) return;
    // Near the middle the angle swings wildly, and a jump across the gap would spin the knob the long way round.
    if (spot.dead || (!rail && Math.abs(spot.at - (heldNow.current ?? current * step)) > 180)) return;
    if (!hand.moved) {
      setCatching(true);
      window.clearTimeout(catchTimer.current);
      catchTimer.current = window.setTimeout(() => setCatching(false), CATCH_MS);
    }
    hand.moved = true;
    setPressed(true);
    setDragging(true);
    hold(spot.at);
    choose(Math.round(spot.at / step));
  };

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (!hand) return;
    grab.current = null;
    if (hand.scrolls && !hand.moved && event.type === 'pointerup') {
      const spot = spotAt(event);
      if (spot) choose(Math.round(spot.at / step));
    }
    window.clearTimeout(catchTimer.current);
    setCatching(false);
    setPressed(false);
    setDragging(false);
    if (heldNow.current !== null) choose(Math.round(heldNow.current / step));
    hold(null);
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const by: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      Home: -last,
      End: last,
    };
    const move = by[event.key];
    if (move === undefined) return;
    event.preventDefault();
    choose(current + move);
  };

  const level = levels[current]!;
  const pressStop = usePress(current);

  const pick = (action: Action, mode: Mode) => {
    // Picking what the dial gives hands the action back to the dial, also when it was pinned to that same choice.
    const after = mode === (level.modes[action.id] ?? 'ask') ? undefined : mode;
    if (picks[action.id] === after) return;
    const next = { ...picks };
    if (after) next[action.id] = after;
    else delete next[action.id];
    setPicks(next);
    onPick?.(action.id, after ?? null);
  };

  // What the control is to the pointer, the keys and a screen reader, whichever way it is drawn.
  const control = {
    ref: dial,
    role: 'slider',
    tabIndex: 0,
    'aria-label': title,
    'aria-valuemin': 1,
    'aria-valuemax': levels.length,
    'aria-valuenow': current + 1,
    'aria-valuetext': level.name,
    'data-dragging': dragging,
    'data-held': pressed,
    'data-catching': catching,
    onPointerDown: onDown,
    onPointerMove: onMove,
    onPointerUp: onUp,
    onPointerCancel: onUp,
    onKeyDown: onKey,
  };

  // The level as a number that rolls like a counter, in the knob's sunk face.
  const digits = (
    <span className="au-num-box">
      <span className="au-num-strip" style={{ '--ad-at': arrived ? current : 0 } as CSSProperties}>
        {levels.map((item, index) => (
          <span key={item.id} className="au-num">
            {index + 1}
          </span>
        ))}
      </span>
    </span>
  );

  return (
    <div className="au" data-shape={shape} data-still={still} data-entering={entering} onKeyDown={holdOnce}>
      <div className="au-head">
        <div className="au-title">{title}</div>
        {note && <div className="au-head-note">{note}</div>}
      </div>

      {rail ? (
        <div className="au-line">
          <div
            {...control}
            className="au-rail"
            style={{ '--ad-along': (turn / SWEEP).toFixed(4), '--ad-turns': last } as CSSProperties}
          >
            {/* The scale lies in a groove. A second copy of it, lit, is uncovered from the start up to the knob. */}
            <div className="au-groove">
              {[false, true].map((lit) => (
                <div key={String(lit)} className="au-rule" data-lit={lit}>
                  {Array.from({ length: last * RAIL_TICKS + 1 }, (_, index) => (
                    <i key={index} data-stop={index % RAIL_TICKS === 0} />
                  ))}
                </div>
              ))}
            </div>

            {/* The knob rolls along the rail, one full turn from a stop to the next, so its mark always lands
                pointing down at a name. */}
            <div className="au-run">
              <div className="au-wheel">
                <svg className="au-svg" viewBox="-28 -28 56 56" aria-hidden>
                  <g className="au-roll">
                    <circle className="au-grip" r="22.5" pathLength="360" strokeDasharray="3 6" />
                    <rect className="au-notch" x="-1.5" y="15.5" width="3" height="5" rx="1.5" />
                  </g>
                </svg>
                <div className="au-face" aria-hidden>
                  {digits}
                </div>
              </div>
            </div>
          </div>

          <div className="au-marks">
            {levels.map((item, index) => (
              <button
                key={item.id}
                type="button"
                tabIndex={-1}
                className="au-stop"
                data-on={index === current}
                data-rail={index === 0 ? 'start' : index === last ? 'end' : 'middle'}
                style={{ '--ad-spot': index / Math.max(last, 1) } as CSSProperties}
                onClick={(event) => pressStop(event, () => choose(index))}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="au-stage">
          <div {...control} className="au-dial">
            <div className="au-knob">
              <div className="au-face" />
            </div>

            <svg className="au-svg" viewBox="-100 -100 200 200" aria-hidden>
              <defs>
                <mask id={maskId} maskUnits="userSpaceOnUse" x="-100" y="-100" width="200" height="200">
                  <path
                    className="au-sweep"
                    d={RING_PATH}
                    pathLength={RING_LENGTH}
                    style={{ strokeDasharray: `${(turn + TICK_WIDE).toFixed(2)} 400` }}
                  />
                </mask>
              </defs>

              {[false, true].map((lit) => (
                <g key={String(lit)} className="au-scale" data-lit={lit} mask={lit ? `url(#${maskId})` : undefined}>
                  <path
                    className="au-ticks"
                    d={RING_PATH}
                    pathLength={RING_LENGTH}
                    strokeDasharray={`${TICK_WIDE} ${TICK_EVERY - TICK_WIDE}`}
                  />
                  {levels.map((item, index) => {
                    const [x1, y1] = point(79, index * step);
                    const [x2, y2] = point(96, index * step);
                    return (
                      <line key={item.id} x1={x1.toFixed(2)} y1={y1.toFixed(2)} x2={x2.toFixed(2)} y2={y2.toFixed(2)} />
                    );
                  })}
                </g>
              ))}

              <g className="au-turn" style={{ transform: `rotate(${(START + turn).toFixed(2)}deg)` }}>
                <circle className="au-grip" r="67" pathLength="360" strokeDasharray="0.5 2" />
                <rect className="au-notch" x="52" y="-1.75" width="9" height="3.5" rx="1.75" />
              </g>
            </svg>

            <div className="au-read" aria-hidden>
              <span className="au-cap">{words.cap}</span>
              {digits}
              <span className="au-cap">{words.of(levels.length)}</span>
            </div>
          </div>

          {levels.map((item, index) => {
            const [x, y] = point(NAME_AT, index * step);
            const lean = x / NAME_AT;
            return (
              <button
                key={item.id}
                type="button"
                tabIndex={-1}
                className="au-stop"
                data-on={index === current}
                data-side={lean < -0.25 ? 'left' : lean > 0.25 ? 'right' : 'top'}
                data-low={y > 0}
                style={{ left: `calc(50% + ${x.toFixed(1)}px)`, top: `${(100 + y).toFixed(1)}px` }}
                onClick={(event) => pressStop(event, () => choose(index))}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Round the knob the sentence starts with the level's name. Under a rail the names stand right over it,
          so it only leads the sentence on a card too narrow to show them. */}
      <div className="au-say-box">
        {/* Every level's sentence holds its room, so the rows under it stay put as the dial turns. */}
        {levels.map((item) => (
          <p key={item.id} className="au-say au-say-room" aria-hidden>
            <b>{item.name}.</b> {item.text}
          </p>
        ))}
        <p key={level.id} className="au-say">
          <b>{level.name}.</b> {level.text}
        </p>
      </div>

      <div className="au-rows">
        {actions.map((action) => {
          const fromDial = level.modes[action.id] ?? 'ask';
          const mode = picks[action.id] ?? fromDial;
          return (
            <div key={action.id} className="au-row">
              <span className="au-disc">{action.icon}</span>
              <span className="au-name">{action.name}</span>
              <ModePicker
                action={action}
                mode={mode}
                fromDial={fromDial}
                levelNumber={current + 1}
                names={names}
                words={words}
                picked={Boolean(picks[action.id])}
                defaultOpen={defaultOpen === action.id}
                onPick={(next) => pick(action, next)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
