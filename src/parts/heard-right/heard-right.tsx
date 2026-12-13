'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, Pencil, Play, X } from 'lucide-react';

import { composing, holdOnce, usePress } from '@/parts/kit/ui';

import './heard-right.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface UnsureWord {
  id: string;
  /** What it heard: its best guess, "50". */
  text: string;
  /** What else it could have been, "15". Leave out when the speech to text gives only its guess. */
  other?: string;
  /** The bit of the recording the word was heard in, as one level per bar (0 to 1). Without it the bars lie flat. */
  wave?: number[];
  /** How long that bit lasts, in ms. The replay lights its bars over that time. */
  ms?: number;
}

/** What it heard, in order: plain text, and the words it is not sure of. */
export type HeardPart = string | UnsureWord;

export type HeardState = 'hearing' | 'checking' | 'done';
/** Where the voice is drawn while it hears: a small wave under the bubble, or bars along the bubble's own foot. */
export type HeardBars = 'under' | 'inside';

export interface HeardRightProps {
  /** What it has heard so far. While it hears, hand in more as the words come: each new word lands on its own. */
  parts: HeardPart[];
  state: HeardState;
  /** How long the person has spoken, as the app writes it: "0:03". */
  duration?: string;
  /** The voice's level now, 0 to 1, read on every frame while it hears. Without it the wave lies flat. */
  level?: () => number;
  /**
   * The voice so far, one level per bar (0 to 1), newest last. Drawn as it stands whenever the wave does not move: a
   * still picture, reduced motion, or no `level`. Without it the bars lie flat. Inside the bubble, where every bar
   * shows the voice of one moment, they stand at its average.
   */
  wave?: number[];
  /** Where the voice is drawn. Under the bubble when left out. */
  bars?: HeardBars;
  /** What the person settled on, by word id. Leave out to let the part keep it. */
  answers?: Record<string, string>;
  onAnswer?: (id: string, value: string) => void;
  /**
   * Pressed once nothing is left to check, with what every unsure word was settled as. Called once: more presses, on
   * the key or on the words, are ignored until `state` changes or the promise it returns settles. Return the request's
   * promise, so a failed one can be pressed again.
   */
  onAct?: (answers: Record<string, string>) => void | Promise<unknown>;
  /** Plays a word's bit of the recording. Without it the card has no play key. */
  onReplay?: (id: string) => void;
  /**
   * The agent's own line, drawn between the bubble and the key. What the agent did once it acts is the app's next
   * line in its own chat, announced by the app: the part goes quiet when done.
   */
  children?: ReactNode;
  /** True while the agent's own line is still coming in: the key waits, closed, so the line is said first. */
  holdKeys?: boolean;
  /** Opens this word's card from the start. */
  defaultOpen?: string;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  /** Under the bubble once it has heard, before the time spoken. */
  spoken: 'Spoken',
  act: 'Go ahead',
  /** Beside the key while words wait. Only the number rolls when it changes. */
  left: (count: number) => `${count} left to check`,
  clear: 'All checked',
  type: 'Type it',
  confirm: 'Use this',
  back: 'Back to the choices',
  replay: 'Play this part again',
  /** How long a word's bit of the recording lasts, from its length in ms. */
  length: (ms: number) => {
    const seconds = Math.max(1, Math.round(ms / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  },
  /** A word's name for a screen reader, before it is checked and after. */
  unsure: (text: string, other?: string) => (other ? `${text}, not sure, also heard ${other}` : `${text}, not sure`),
  checked: (text: string) => `${text}, checked. Press to change it`,
  card: (text: string, other?: string) => (other ? `${text} or ${other}?` : `Is it ${text}?`),
  /** Read once by screen readers on each change. */
  listening: 'Listening',
  check: (left: number) =>
    left === 0 ? 'Nothing to check.' : left === 1 ? 'One word to check.' : `${left} words to check.`,
  said: (text: string, left: number) => (left ? `Set to ${text}.` : `Set to ${text}. All words checked.`),
};

/** The wave under the words while it hears: bars 3px wide, 3px apart, from a 3px dot to the strip's height. */
const BARS = 24;
const STRIP = 16;
const DOT = 3;
/** How often a new bar comes in at the right, in ms. */
const STEP = 70;
/** A word's bit of the recording when the app hands in no levels: flat dots. */
const FLAT: number[] = Array(18).fill(0);
const CARD_GAP = 8;
/** The house menu leaves in 150ms; the card stays in the page that long, still showing what it held. */
const LEAVE_MS = 150;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const tall = (level: number) => DOT + (STRIP - DOT) * clamp(level);

/** Sets the wave's bars to these levels, the newest at the right. */
const drawBars = (box: HTMLElement | null, levels: number[]) => {
  const bars = box ? (Array.from(box.children) as HTMLElement[]) : [];
  const from = bars.length - levels.length;
  bars.forEach((bar, at) => {
    bar.style.transform = `scaleY(${tall(levels[at - from] ?? 0) / STRIP})`;
  });
};

/** The person's voice as it is heard, scrolling from right to left. Moved by transform, never by a render. */
function Wave({
  live,
  level,
  shape,
  still,
}: {
  live: boolean;
  level?: (() => number) | undefined;
  shape?: number[] | undefined;
  still: boolean;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const read = useRef(level);
  useEffect(() => {
    read.current = level;
  });
  const heard = Boolean(level);

  // Nothing to move, or no motion wanted: the voice so far, as the app hands it in.
  useEffect(() => {
    if (live && (still || !heard || reducedMotion())) drawBars(box.current, shape ?? []);
  }, [live, still, heard, shape]);

  useEffect(() => {
    if (!live || still || !heard || reducedMotion()) return;
    const levels: number[] = Array(BARS).fill(0);
    const draw = () => drawBars(box.current, levels);
    let last = 0;
    let peak = 0;
    let frame = 0;
    const tick = (time: number) => {
      peak = Math.max(peak, read.current?.() ?? 0);
      if (time - last >= STEP) {
        levels.shift();
        levels.push(peak);
        peak = 0;
        last = time;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    draw();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, heard]);

  return (
    <span ref={box} className="hr-wave" aria-hidden>
      {Array.from({ length: BARS }, (_, at) => (
        <span key={at} />
      ))}
    </span>
  );
}

/** The bars inside the bubble, as in Talk to type: their strip and the tallest bar's rise over a resting one, in px. */
const FOOT = 14;
const REST = 2;
/** One bar and the gap after it, and the bubble's widest, in px: the swell and the colours are laid out on it. */
const BAR_STEP = 6;
const WIDEST = 374;
/** How often each bar picks a new grain, in ms, and where the swell starts, in seconds. */
const GRAIN_MS = 75;
const SWELL_AT = 3.2;

/** How much of the strip a voice fills: an ordinary word fills most of it, and the hush of a room lays it flat. */
const lift = (loud: number) => Math.min(1, Math.sqrt(Math.max(0, loud - 0.03)) * 1.45);

/** Where along the foot the voice is loudest, at x (0 to 1) and t seconds: two slow swells that drift across. */
const swell = (x: number, t: number) =>
  clamp(
    0.5 +
      0.3 * Math.sin((x * 1.25 - t * 0.11) * Math.PI * 2) +
      0.2 * Math.sin((x * 2.7 + t * 0.07) * Math.PI * 2 + 1.7),
  );

/** A bar's grain before it starts to change: the same on every render, so a still picture never changes. */
const grainAt = (at: number) => 0.7 + 0.3 * Math.abs((Math.sin(at * 12.9898) * 43758.5453) % 1);

/** One frame of the bars inside the bubble, counted from its right end. A louder bar is taller and brighter. */
const drawFoot = (box: HTMLElement | null, loud: number, seconds: number, grain: (at: number) => number) => {
  const bars = box ? (Array.from(box.children) as HTMLElement[]) : [];
  bars.forEach((bar, at) => {
    const high = clamp(loud * (0.22 + 0.78 * swell(1 - (at * BAR_STEP) / WIDEST, seconds)) * grain(at));
    bar.style.transform = `translateY(${(FOOT - REST - high * (FOOT - REST)).toFixed(2)}px)`;
    bar.style.opacity = (0.42 + high * 0.58).toFixed(3);
  });
};

/**
 * The person's voice inside their bubble: bars along its foot, every one moving at once. The bubble grows to the left as
 * the words land, so the bars are counted from the right: the ones there stay put and new ones join at the left.
 */
function Foot({
  live,
  level,
  shape,
  still,
}: {
  live: boolean;
  level?: (() => number) | undefined;
  shape?: number[] | undefined;
  still: boolean;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(Math.ceil(WIDEST / BAR_STEP));
  const read = useRef(level);
  useEffect(() => {
    read.current = level;
  });
  const heard = Boolean(level);

  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () => setCount(Math.ceil(node.clientWidth / BAR_STEP));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  // Nothing to move, or no motion wanted: the average of the voice so far, at the swell's first moment.
  useLayoutEffect(() => {
    if (!live || !(still || !heard || reducedMotion())) return;
    const average = shape?.length ? shape.reduce((sum, value) => sum + value, 0) / shape.length : 0;
    drawFoot(box.current, lift(average), SWELL_AT, grainAt);
  }, [live, still, heard, shape, count]);

  useEffect(() => {
    if (!live || still || !heard || reducedMotion()) return;
    const grain: number[] = [];
    const aim: number[] = [];
    const started = performance.now();
    let rolled = started;
    let loud = 0;
    let frame = 0;
    const tick = (time: number) => {
      const now = read.current?.() ?? 0;
      // Quick to rise with the voice, slower to settle, so a word swells and a pause lays it down.
      loud += (now - loud) * (now > loud ? 0.35 : 0.08);
      const roll = time - rolled >= GRAIN_MS;
      if (roll) rolled = time;
      drawFoot(box.current, lift(loud), SWELL_AT + (time - started) / 1000, (at) => {
        if (roll) aim[at] = 0.6 + Math.random() * 0.4;
        const was = grain[at] ?? grainAt(at);
        return (grain[at] = was + ((aim[at] ?? was) - was) * 0.25);
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, heard]);

  return (
    <span className="hr-foot" aria-hidden>
      <span ref={box} className="hr-foot-bars">
        {Array.from({ length: count }, (_, at) => (
          <i key={at} style={{ '--hr-at': at } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

/** Swaps one text for the next: the old leaves upward as the new rises in. A rolling number goes the way it counts. */
function Turn({ value, roll = false }: { value: string; roll?: boolean }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1, gone: null as string | null });
  if (value !== now.value) {
    setNow({ value, turn: now.turn + 1, way: roll && Number(value) < Number(now.value) ? -1 : 1, gone: now.value });
  }
  return (
    <span className="hr-turn" data-roll={roll} style={{ '--hr-way': now.way } as CSSProperties}>
      {now.gone !== null && (
        <span key={`gone-${now.turn}`} className="hr-turn-gone" aria-hidden>
          {now.gone}
        </span>
      )}
      <span key={now.turn} className="hr-turn-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** Text whose numbers roll when they change, while the words round them stay put. */
function Count({ text }: { text: string }) {
  return <>{text.split(/(\d+)/).map((piece, at) => (at % 2 ? <Turn key={at} value={piece} roll /> : piece))}</>;
}

export function HeardRight({
  parts,
  state,
  duration,
  level,
  wave,
  bars = 'under',
  answers,
  onAnswer,
  onAct,
  onReplay,
  children,
  holdKeys = false,
  defaultOpen,
  still = false,
  words: ownWords,
}: HeardRightProps) {
  const words = { ...WORDS, ...ownWords };
  const hearing = state === 'hearing';
  const checking = state === 'checking';
  const done = state === 'done';
  const inside = bars === 'inside';
  const keysOpen = checking && !holdKeys;

  const [own, setOwn] = useState<Record<string, string>>({});
  const settled = answers ?? own;
  const unsure = parts.filter((part): part is UnsureWord => typeof part !== 'string');
  const left = unsure.filter((word) => settled[word.id] === undefined).length;
  const clear = left === 0;

  const [openId, setOpenId] = useState<string | null>(checking ? (defaultOpen ?? null) : null);
  // The card stays in the page for its 150ms way out.
  const [shownId, setShownId] = useState<string | null>(openId);
  if (openId && shownId !== openId) setShownId(openId);
  // Once the agent stops checking, nothing stays open.
  if (!checking && openId) setOpenId(null);
  const shownWord = unsure.find((word) => word.id === shownId) ?? null;
  const [editing, setEditing] = useState(false);
  // What was typed for each word, so going back to the choices, or closing the card, never loses it.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [play, setPlay] = useState(0);
  const [said, setSaid] = useState('');

  const root = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLParagraphElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const wordButtons = useRef(new Map<string, HTMLButtonElement>());
  const keyRow = useRef<HTMLDivElement>(null);
  // Where the keyboard goes once the card has drawn or left: into the card, back to its word, or into the field.
  const refocus = useRef<{ to: 'card' | 'word' | 'edit' | 'pencil'; id: string } | null>(null);
  // Set by the press that acts, until the app answers: a double tap never acts twice.
  const acting = useRef(false);

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));
  // This part's own words only: a second copy of the part on the page never answers for this one.
  const onOwnWord = useCallback(
    (node: Node) => Array.from(wordButtons.current.values()).some((word) => word.contains(node)),
    [],
  );

  useEffect(() => {
    acting.current = false;
  }, [state]);

  useEffect(() => {
    if (openId || !shownId) return;
    const timer = window.setTimeout(() => setShownId(null), still || reducedMotion() ? 0 : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [openId, shownId, still]);

  // The card hangs right under its word, from the corner nearest it, and never leaves the part's width. It is placed
  // once it is drawn, and again whenever the part or the word changes size; it stays hidden until then. Offsets, not
  // screen boxes: a scaled frame reports shrunk boxes.
  const cardDrawn = shownWord !== null;
  useLayoutEffect(() => {
    const word = shownId ? wordButtons.current.get(shownId) : undefined;
    const box = root.current;
    const floating = card.current;
    if (!word || !box || !floating) return;
    const place = () => {
      let x = 0;
      let y = word.offsetHeight;
      for (let node: HTMLElement | null = word; node && node !== box; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
      }
      const width = floating.offsetWidth;
      const fitsRight = x + width <= box.offsetWidth;
      floating.style.left = `${Math.max(0, fitsRight ? x : x + word.offsetWidth - width)}px`;
      floating.style.top = `${y + CARD_GAP}px`;
      floating.dataset.side = fitsRight ? 'left' : 'right';
      floating.dataset.placed = 'true';
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    watch.observe(word);
    return () => watch.disconnect();
  }, [shownId, cardDrawn]);

  // A request to move the keyboard waits until what it names is drawn.
  useEffect(() => {
    const want = refocus.current;
    if (!want) return;
    const inCard = card.current;
    let target: HTMLElement | null | undefined;
    if (want.to === 'word') target = wordButtons.current.get(want.id);
    else if (want.to === 'edit') target = inCard?.querySelector<HTMLInputElement>('.hr-input');
    else if (want.to === 'pencil') target = inCard?.querySelector<HTMLElement>('.hr-pick-icon');
    else {
      const picks = Array.from(inCard?.querySelectorAll<HTMLElement>('.hr-pick') ?? []);
      target = picks.find((item) => item.getAttribute('aria-pressed') === 'true') ?? picks[0];
    }
    if (!target) return;
    refocus.current = null;
    target.focus({ preventScroll: true });
    if (!(target instanceof HTMLInputElement)) return;
    // The reading in force is there to be typed over. What the person typed before is there to go on with.
    const word = unsure.find((item) => item.id === want.id);
    if (target.value === (word ? (settled[word.id] ?? word.text) : '')) target.select();
    else target.setSelectionRange(target.value.length, target.value.length);
  });

  const open = useCallback((id: string, focus: boolean) => {
    setEditing(false);
    setPlay(0);
    setOpenId(id);
    refocus.current = focus ? { to: 'card', id } : null;
  }, []);

  const close = useCallback(
    (focus: boolean) => {
      refocus.current = focus && openId ? { to: 'word', id: openId } : null;
      setEditing(false);
      setOpenId(null);
    },
    [openId],
  );

  const pick = (id: string, value: string) => {
    const rest = unsure.filter((item) => item.id !== id && settled[item.id] === undefined).length;
    refocus.current = holdsFocus() ? { to: 'word', id } : null;
    if (answers === undefined) setOwn((current) => ({ ...current, [id]: value }));
    setEditing(false);
    setOpenId(null);
    setSaid(words.said(value, rest));
    onAnswer?.(id, value);
  };

  // The key opens the first word that waits until none does, then it acts: a press that trails the last word settled,
  // or the card that closed over the key, never acts.
  const pressKey = usePress(`${state}|${keysOpen}|${clear}`);
  const act = (event: { detail: number }) =>
    pressKey(event, () => {
      if (!clear) {
        const first = unsure.find((word) => settled[word.id] === undefined);
        if (first) open(first.id, holdsFocus());
        return;
      }
      // An app that answers with nothing is asked once, until its state changes.
      if (acting.current) return;
      acting.current = true;
      const answered = onAct?.(Object.fromEntries(unsure.map((word) => [word.id, settled[word.id] ?? word.text])));
      if (answered instanceof Promise) {
        const again = () => {
          acting.current = false;
        };
        answered.then(again, again);
      }
      return answered;
    });

  // A word opens and shuts its card, and the card's keys swap with the field in one place: the second click of a double
  // click, or a press that lands where the card just was, never answers what came in.
  const pressCard = usePress(`${openId}|${editing}`);

  // The keys fold away once it acts: a keyboard user lands on the words it acted on.
  useLayoutEffect(() => {
    if (!keysOpen && keyRow.current?.contains(document.activeElement)) bubble.current?.focus({ preventScroll: true });
  }, [keysOpen]);

  // A press anywhere but this card or this part's words closes the card. So does Escape, unless another part has the keyboard.
  useEffect(() => {
    if (!openId) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!card.current?.contains(target) && !onOwnWord(target)) close(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      // While a word is being put together, Escape belongs to it. Safari ends the word first, and only 229 tells.
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return;
      const active = document.activeElement;
      const ours = Boolean(root.current?.contains(active));
      if (!ours && active && active !== document.body) return;
      if (editing) {
        setEditing(false);
        refocus.current = { to: 'pencil', id: openId };
        return;
      }
      close(ours);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openId, editing, close, onOwnWord]);

  // Arrow keys walk the readings and the pencil, round and round.
  const onCardKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (editing) return;
    const keys = Array.from(card.current?.querySelectorAll<HTMLElement>('.hr-keys button') ?? []);
    const at = keys.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[event.key];
    if (step) {
      event.preventDefault();
      keys[(at + step + keys.length) % keys.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      keys[event.key === 'Home' ? 0 : keys.length - 1]?.focus();
    }
  };

  // The keyboard leaving the card for anything but this part's words closes it.
  const onCardBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as HTMLElement | null;
    if (next && !card.current?.contains(next) && !onOwnWord(next)) close(false);
  };

  const current = shownWord ? (settled[shownWord.id] ?? shownWord.text) : '';
  const draft = shownWord ? (drafts[shownWord.id] ?? current) : '';
  const submit = () => {
    const value = draft.trim();
    if (shownWord && value) pressCard(null, () => pick(shownWord.id, value));
  };
  const readings = shownWord ? [shownWord.text, ...(shownWord.other === undefined ? [] : [shownWord.other])] : [];
  // The word's bit of the recording, drawn twice: in grey, and in white over it, lit from left to right as it plays.
  const snipBars = (shownWord?.wave ?? FLAT).map((value, at) => <span key={at} style={{ height: tall(value) }} />);

  // Each plain word is drawn apart from the room round it, so it can land on its own. Words only ever come after the
  // ones already there, so a word's place in the line is its key.
  let wordAt = 0;
  const heardWords = parts.map((part) => {
    if (typeof part === 'string') {
      return part.split(/(\s+)/).map((piece, at) =>
        at % 2 || !piece ? (
          piece
        ) : (
          <span key={`w${wordAt++}`} className="hr-w">
            {piece}
          </span>
        ),
      );
    }
    const value = settled[part.id] ?? part.text;
    if (hearing) {
      return (
        <span key={part.id} className="hr-w">
          {part.text}
        </span>
      );
    }
    if (done) return value;
    const isSettled = settled[part.id] !== undefined;
    return (
      <button
        key={part.id}
        ref={(node) => {
          if (node) wordButtons.current.set(part.id, node);
          else wordButtons.current.delete(part.id);
        }}
        type="button"
        className="hr-word"
        data-id={part.id}
        data-mark={isSettled ? 'settled' : 'unsure'}
        data-open={openId === part.id}
        aria-haspopup="dialog"
        aria-expanded={openId === part.id}
        aria-label={isSettled ? words.checked(value) : words.unsure(part.text, part.other)}
        onClick={(event) => {
          // While the app acts on what was settled, the words hold: a change now would not be in the request.
          if (acting.current) return;
          // A press from the keyboard takes the keyboard into the card; a click leaves it be.
          const keyboard = event.detail === 0 && document.activeElement === event.currentTarget;
          pressCard(event, () => (openId === part.id ? close(false) : open(part.id, keyboard)));
        }}
      >
        <Turn value={value} />
      </button>
    );
  });

  return (
    <div ref={root} className="hr" data-state={state} data-still={still} onKeyDown={holdOnce}>
      <div className="hr-you">
        <p ref={bubble} className="hr-bubble" data-bars={bars} data-hearing={hearing} tabIndex={-1}>
          {heardWords}
          {inside && <Foot live={hearing} level={level} shape={wave} still={still} />}
        </p>
        <div className="hr-meta">
          {/* The wave while it hears, unless the bubble holds it, then one word in its place; the time spoken keeps its
              own place at the end. */}
          <span className="hr-meta-faces">
            {!inside && (
              <span className="hr-face" data-on={hearing} aria-hidden>
                <Wave live={hearing} level={level} shape={wave} still={still} />
              </span>
            )}
            <span className="hr-face" data-on={!hearing} aria-hidden={hearing}>
              {words.spoken}
            </span>
          </span>
          {duration && <span className="hr-time">{duration}</span>}
        </div>
      </div>

      {children && <div className="hr-reply">{children}</div>}
      {/* Always in the page, closed until it is time to check, so it opens on the drawer curve. */}
      <div className="hr-fold" data-open={keysOpen} inert={!keysOpen}>
        <div className="hr-fold-in">
          <div ref={keyRow} className="hr-row">
            {/* Never switched off: pressed while words wait, it opens the first of them. */}
            <button type="button" className="hr-key" data-main={clear && !hearing} onClick={act}>
              {words.act}
            </button>
            <span className="hr-left">
              {clear ? (
                <span key="clear" className="hr-left-in">
                  {words.clear}
                </span>
              ) : (
                <span key="left" className="hr-left-in">
                  <Count text={words.left(left)} />
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {shownWord && (
        <div
          ref={card}
          key={shownWord.id}
          className="hr-card"
          data-open={openId === shownWord.id}
          role="dialog"
          aria-label={words.card(shownWord.text, shownWord.other)}
          onKeyDown={onCardKey}
          onBlur={onCardBlur}
        >
          <div className="hr-faces" data-mode={editing ? 'edit' : 'keys'}>
            {/* The readings at the same weight, so the layout does not lean toward the agent's guess. */}
            <div className="hr-keys" inert={editing}>
              {readings.map((option, at) => (
                <button
                  key={at}
                  type="button"
                  className="hr-pick"
                  aria-pressed={settled[shownWord.id] === option}
                  onClick={(event) => pressCard(event, () => pick(shownWord.id, option))}
                >
                  {option}
                </button>
              ))}
              <button
                type="button"
                className="hr-pick-icon"
                aria-label={words.type}
                data-tip={words.type}
                onClick={(event) =>
                  pressCard(event, () => {
                    setEditing(true);
                    refocus.current = { to: 'edit', id: shownWord.id };
                  })
                }
              >
                <Pencil />
              </button>
            </div>
            <form
              className="hr-edit"
              inert={!editing}
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                submit();
              }}
            >
              <input
                className="hr-input"
                value={draft}
                aria-label={words.card(shownWord.text, shownWord.other)}
                onChange={(event) => setDrafts((now) => ({ ...now, [shownWord.id]: event.target.value }))}
                onKeyDown={(event) => {
                  // Enter belongs to a word still being put together, until it is done. A held one uses it once.
                  if (event.key !== 'Enter' || composing(event)) return;
                  event.preventDefault();
                  if (!event.repeat) submit();
                }}
              />
              <button type="submit" className="hr-mini" aria-label={words.confirm} data-tip={words.confirm}>
                <Check />
              </button>
              <button
                type="button"
                className="hr-mini"
                aria-label={words.back}
                data-tip={words.back}
                onClick={(event) =>
                  pressCard(event, () => {
                    setEditing(false);
                    refocus.current = { to: 'pencil', id: shownWord.id };
                  })
                }
              >
                <X />
              </button>
            </form>
          </div>

          {/* Just that bit of the recording, to hear it again before choosing. */}
          {onReplay && (
            <div className="hr-replay">
              <button
                type="button"
                className="hr-play"
                aria-label={words.replay}
                data-tip={words.replay}
                onClick={() => {
                  setPlay((count) => count + 1);
                  onReplay(shownWord.id);
                }}
              >
                <Play />
              </button>
              <span
                key={play}
                className="hr-snip"
                data-playing={play > 0 && shownWord.ms !== undefined}
                style={{ '--hr-replay': `${shownWord.ms ?? 0}ms` } as CSSProperties}
                aria-hidden
              >
                <span className="hr-snip-bars">{snipBars}</span>
                <span className="hr-snip-bars hr-snip-lit">{snipBars}</span>
              </span>
              {shownWord.ms !== undefined && <span className="hr-len">{words.length(shownWord.ms)}</span>}
            </div>
          )}
        </div>
      )}

      <span className="hr-sr" role="status">
        {hearing ? words.listening : done ? '' : said || words.check(left)}
      </span>
    </div>
  );
}
