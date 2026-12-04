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
} from 'react';
import { Check, Pencil, Play, X } from 'lucide-react';

import './heard-right.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface UnsureWord {
  id: string;
  /** What it heard: its best guess, "50". */
  text: string;
  /** What else it could have been, "15". */
  other: string;
  /** The bit of the recording the word was heard in, as one level per bar (0 to 1), drawn in its card. */
  wave?: number[];
  /** How long that bit lasts, as the app writes it: "0:01". */
  length?: string;
}

/** What it heard, in order: plain text, and the words it is not sure of. */
export type HeardPart = string | UnsureWord;

export type HeardState = 'hearing' | 'checking' | 'done';

export interface HeardRightProps {
  /** What it has heard so far. While it hears, hand in more as the words come: each new word lands on its own. */
  parts: HeardPart[];
  state: HeardState;
  /** How long the person has spoken, as the app writes it: "0:03". */
  duration?: string;
  /** The voice's level now, 0 to 1, read on every frame while it hears. Without it the wave runs a calm made-up curve. */
  level?: () => number;
  /** What the person settled on, by word id. Leave out to let the part keep it. */
  answers?: Record<string, string>;
  onAnswer?: (id: string, value: string) => void;
  /** Pressed once nothing is left to check, with what every unsure word was settled as. */
  onAct?: (answers: Record<string, string>) => void;
  /** Called by the play key in a word's card, to play that bit of the recording. */
  onReplay?: (id: string) => void;
  /** What the agent did, once done: "Booked: a table for 15 at Lumen, Friday at 20:00." */
  outcome?: string;
  /** Opens this word's card from the start. */
  defaultOpen?: string;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Shows the agent's line at once instead of typing it. */
  instant?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  spoken: (duration: string) => `Spoken · ${duration}`,
  ask: 'Before I book, check the words I wasn’t sure of.',
  act: 'Book it',
  /** After the count, which rolls on its own: "2 left to check". */
  left: 'left to check',
  clear: 'All checked',
  type: 'Type it',
  confirm: 'Use this',
  back: 'Back to the choices',
  replay: 'Play this part again',
  /** A word's name for a screen reader, before it is checked and after. */
  unsure: (text: string, other: string) => `${text}, not sure, also heard ${other}`,
  checked: (text: string) => `${text}, checked. Press to change it`,
  card: (text: string, other: string) => `${text} or ${other}?`,
  /** Read once by screen readers on each change. */
  said: (text: string, left: number) => (left ? `Set to ${text}.` : `Set to ${text}. All words checked.`),
  listening: 'Listening',
};

/** The wave under the words while it hears: bars 3px wide, 3px apart, from a 3px dot to the strip's height. */
const BARS = 24;
const STRIP = 16;
const DOT = 3;
/** How often a new bar comes in at the right, in ms. */
const STEP = 70;
/** The wave drawn once, for a still picture and for reduced motion. */
const SHAPE = [
  0.1, 0.18, 0.42, 0.66, 0.5, 0.3, 0.12, 0.08, 0.36, 0.74, 0.92, 0.58, 0.34, 0.5, 0.82, 0.62, 0.28, 0.1, 0.06, 0.2,
  0.48, 0.7, 0.44, 0.16,
];
/** A word's bit of the recording, when the app hands in none. */
const SNIPPET = [
  0.08, 0.2, 0.46, 0.78, 0.94, 0.7, 0.4, 0.22, 0.5, 0.86, 0.66, 0.34, 0.14, 0.24, 0.52, 0.38, 0.12, 0.06,
];

const CARD_WIDTH = 236;
const CARD_GAP = 8;
/** The house menu leaves in 150ms; the card stays in the page that long, still showing what it held. */
const LEAVE_MS = 150;
/** How long the replay of a word takes to cross its bars, in ms. */
const REPLAY_MS = 1100;
/** Typing speed of the agent's lines: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const scaleOf = (level: number) => (DOT + (STRIP - DOT) * clamp(level)) / STRIP;

/** A calm, made-up voice: syllables inside phrases, with short rests between them. */
const madeUp = (ms: number) => {
  const s = ms / 1000;
  const phrase = Math.max(0, Math.sin(s * 1.9 + 0.5));
  const syllable = Math.abs(Math.sin(s * 10.7) * Math.sin(s * 3.3 + 0.6));
  return clamp(0.05 + 0.9 * phrase * (0.3 + 0.7 * syllable) * (0.88 + 0.12 * Math.random()));
};

/** The person's voice as it is heard, scrolling from right to left. Moved by transform, never by a render. */
function Wave({ live, level, still }: { live: boolean; level?: () => number; still: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const read = useRef(level);
  useEffect(() => {
    read.current = level;
  });

  useEffect(() => {
    const bars = box.current ? (Array.from(box.current.children) as HTMLElement[]) : [];
    const draw = (levels: number[]) =>
      levels.forEach((value, index) => {
        if (bars[index]) bars[index].style.transform = `scaleY(${scaleOf(value)})`;
      });
    if (!live || still || reducedMotion()) {
      draw(SHAPE);
      return;
    }
    const levels: number[] = Array(BARS).fill(0);
    const start = performance.now();
    let last = 0;
    let peak = 0;
    let frame = 0;
    const tick = (time: number) => {
      peak = Math.max(peak, read.current ? read.current() : madeUp(time - start));
      if (time - last >= STEP) {
        levels.shift();
        levels.push(peak);
        peak = 0;
        last = time;
        draw(levels);
      }
      frame = requestAnimationFrame(tick);
    };
    draw(levels);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still]);

  return (
    <span ref={box} className="hr-wave" aria-hidden>
      {Array.from({ length: BARS }, (_, index) => (
        <span key={index} />
      ))}
    </span>
  );
}

/** Swaps one word for another, and eases its box to the new width so the words after it glide. */
function Swap({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [now.turn]);

  return (
    <span className="hr-swap" style={wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="hr-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} ref={node} className="hr-swap-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** A count that changes: only the digit moves, like a counter. */
function Roll({ value }: { value: number }) {
  const [now, setNow] = useState<{ value: number; turn: number; way: number; gone: number | null }>({
    value,
    turn: 0,
    way: 1,
    gone: null,
  });
  if (value !== now.value) setNow({ value, turn: now.turn + 1, way: value > now.value ? 1 : -1, gone: now.value });
  return (
    <span className="hr-roll" style={{ '--hr-way': now.way } as CSSProperties}>
      {now.gone !== null && (
        <span key={`gone-${now.turn}`} className="hr-roll-gone" aria-hidden>
          {now.gone}
        </span>
      )}
      <span key={now.turn} className="hr-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** One of the agent's lines, typed out. The words still to come hold their room, so no line jumps as it fills. */
function Typed({ text, instant, onDone }: { text: string; instant: boolean; onDone?: () => void }) {
  const [shown, setShown] = useState(instant ? text.length : 0);
  const done = shown >= text.length;
  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  });

  useEffect(() => {
    if (done) {
      finish.current?.();
      return;
    }
    if (reducedMotion()) {
      setShown(text.length);
      return;
    }
    const timer = window.setInterval(() => setShown((count) => Math.min(text.length, count + TYPE_CHARS)), TYPE_MS);
    return () => window.clearInterval(timer);
  }, [text, done]);

  return (
    <p className="hr-say">
      {text.slice(0, shown)}
      {shown > 0 && !done && <span className="hr-caret" />}
      <span className="hr-untyped" aria-hidden>
        {text.slice(shown)}
      </span>
    </p>
  );
}

/** The words a string holds, each with the room after it, so a word can land on its own. */
const tokens = (text: string) => text.match(/\s*\S+\s*/g) ?? [];

export function HeardRight({
  parts,
  state,
  duration = '0:00',
  level,
  answers,
  onAnswer,
  onAct,
  onReplay,
  outcome = '',
  defaultOpen,
  still = false,
  instant = false,
  words: ownWords,
}: HeardRightProps) {
  const words = { ...WORDS, ...ownWords };
  const hearing = state === 'hearing';
  const checking = state === 'checking';
  const done = state === 'done';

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
  const [place, setPlace] = useState<{ left: number; top: number; side: 'left' | 'right' } | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [play, setPlay] = useState(0);
  const [askDone, setAskDone] = useState(still || instant);
  const [said, setSaid] = useState('');

  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const wordButtons = useRef(new Map<string, HTMLButtonElement>());
  const outcomeLine = useRef<HTMLDivElement>(null);
  const keyRow = useRef<HTMLDivElement>(null);
  // Where the keyboard goes once the card has drawn or left: into the card, back to its word, or into the field.
  const refocus = useRef<{ to: 'card' | 'word' | 'edit' | 'pencil'; id: string } | null>(null);

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  useEffect(() => {
    if (openId || !shownId) return;
    const timer = window.setTimeout(() => setShownId(null), still || reducedMotion() ? 0 : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [openId, shownId, still]);

  // The card hangs right under its word, from the corner nearest it, and never leaves the part's width.
  // Offsets, not screen boxes: a scaled frame (a card on the home page) reports shrunk boxes.
  useLayoutEffect(() => {
    const word = shownId ? wordButtons.current.get(shownId) : null;
    const box = root.current;
    if (!word || !box) {
      setPlace(null);
      return;
    }
    let x = 0;
    let y = word.offsetHeight;
    for (let node: HTMLElement | null = word; node && node !== box; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    const width = Math.min(CARD_WIDTH, box.offsetWidth);
    const fitsRight = x + width <= box.offsetWidth;
    const start = fitsRight ? x : x + word.offsetWidth - width;
    setPlace({ left: Math.max(0, start), top: y + CARD_GAP, side: fitsRight ? 'left' : 'right' });
  }, [shownId]);

  useEffect(() => {
    const want = refocus.current;
    refocus.current = null;
    if (!want) return;
    if (want.to === 'word') {
      wordButtons.current.get(want.id)?.focus({ preventScroll: true });
      return;
    }
    const inCard = card.current;
    if (!inCard) return;
    if (want.to === 'edit') {
      const input = inCard.querySelector<HTMLInputElement>('.hr-input');
      input?.focus({ preventScroll: true });
      input?.select();
      return;
    }
    if (want.to === 'pencil') {
      inCard.querySelector<HTMLElement>('.hr-pick-icon')?.focus({ preventScroll: true });
      return;
    }
    const picks = Array.from(inCard.querySelectorAll<HTMLElement>('.hr-pick'));
    (picks.find((item) => item.getAttribute('aria-pressed') === 'true') ?? picks[0])?.focus({ preventScroll: true });
  });

  const open = useCallback((id: string, focus: boolean) => {
    setEditing(false);
    setPlay(0);
    setOpenId(id);
    if (focus) refocus.current = { to: 'card', id };
  }, []);

  const close = useCallback(
    (focus: boolean) => {
      if (focus && openId) refocus.current = { to: 'word', id: openId };
      setEditing(false);
      setOpenId(null);
    },
    [openId],
  );

  const pick = (id: string, value: string) => {
    const rest = unsure.filter((item) => item.id !== id && settled[item.id] === undefined).length;
    if (holdsFocus()) refocus.current = { to: 'word', id };
    if (answers === undefined) setOwn((current) => ({ ...current, [id]: value }));
    setEditing(false);
    setOpenId(null);
    setSaid(words.said(value, rest));
    onAnswer?.(id, value);
  };

  const act = () => {
    if (!clear) {
      const first = unsure.find((word) => settled[word.id] === undefined);
      if (first) open(first.id, holdsFocus());
      return;
    }
    onAct?.(Object.fromEntries(unsure.map((word) => [word.id, settled[word.id] ?? word.text])));
  };

  // The keys fold away once it acts: a keyboard user lands on the line that says what was done.
  useLayoutEffect(() => {
    if (done && keyRow.current?.contains(document.activeElement)) outcomeLine.current?.focus({ preventScroll: true });
  }, [done]);

  // A press anywhere else closes the card; a press on a word is that word's own business.
  useEffect(() => {
    if (!openId) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.hr-card') && !target.closest('.hr-word')) close(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (editing) {
        setEditing(false);
        refocus.current = { to: 'pencil', id: openId };
        return;
      }
      close(Boolean(root.current?.contains(document.activeElement)));
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openId, editing, close]);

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

  // The keyboard leaving the card closes it.
  const onCardBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as HTMLElement | null;
    if (next && !card.current?.contains(next) && !next.closest('.hr-word')) close(false);
  };

  const shownWord = unsure.find((word) => word.id === shownId) ?? null;
  const current = shownWord ? (settled[shownWord.id] ?? shownWord.text) : '';

  let index = 0;
  const bubble = parts.map((part, partIndex) => {
    if (typeof part === 'string') {
      return tokens(part).map((token) => {
        const at = index++;
        return (
          <span key={`w${at}`} className="hr-w">
            {token}
          </span>
        );
      });
    }
    const at = index++;
    const value = settled[part.id] ?? part.text;
    if (hearing) {
      return (
        <span key={`w${at}`} className="hr-w">
          {part.text}
        </span>
      );
    }
    if (done) {
      return (
        <span key={`u${partIndex}`} className="hr-done-word">
          {value}
        </span>
      );
    }
    const isSettled = settled[part.id] !== undefined;
    return (
      <button
        key={`u${partIndex}`}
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
          if (openId === part.id) close(false);
          // A press from the keyboard takes the keyboard into the card; a click leaves it be.
          else open(part.id, event.detail === 0 && document.activeElement === event.currentTarget);
        }}
      >
        <Swap value={value} />
      </button>
    );
  });

  const snippet = shownWord?.wave ?? SNIPPET;

  return (
    <div ref={root} className="hr" data-state={state} data-still={still}>
      <div className="hr-you">
        <p className="hr-bubble">{bubble}</p>
        <div className="hr-meta">
          <span className="hr-face" data-on={hearing} aria-hidden={!hearing}>
            <Wave live={hearing} level={level} still={still} />
            <span className="hr-time">{duration}</span>
          </span>
          <span className="hr-face" data-on={!hearing} aria-hidden={hearing}>
            {words.spoken(duration)}
          </span>
        </div>
      </div>

      {!hearing && (
        <div className="hr-agent">
          <Typed text={words.ask} instant={still || instant || done} onDone={() => setAskDone(true)} />
          <div className="hr-fold" data-open={checking && askDone} inert={!checking}>
            <div className="hr-fold-in">
              <div ref={keyRow} className="hr-row">
                {/* Never switched off: pressed while words wait, it opens the first of them. */}
                <button type="button" className="hr-key" data-main={clear} onClick={act}>
                  {words.act}
                </button>
                <span className="hr-left">
                  {clear ? (
                    <span key="clear" className="hr-left-in">
                      {words.clear}
                    </span>
                  ) : (
                    <span key="left" className="hr-left-in">
                      <Roll value={left} /> {words.left}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
          {done && (
            <div ref={outcomeLine} className="hr-outcome" tabIndex={-1}>
              <Typed text={outcome} instant={still} />
            </div>
          )}
        </div>
      )}

      {shownWord && place && (
        <div
          ref={card}
          key={shownWord.id}
          className="hr-card"
          data-open={openId === shownWord.id}
          data-side={place.side}
          style={{ left: place.left, top: place.top }}
          role="dialog"
          aria-label={words.card(shownWord.text, shownWord.other)}
          onKeyDown={onCardKey}
          onBlur={onCardBlur}
        >
          <div className="hr-faces" data-mode={editing ? 'edit' : 'keys'}>
            {/* Both readings at the same weight, so the layout does not lean toward the agent's guess. */}
            <div className="hr-keys" inert={editing}>
              {[shownWord.text, shownWord.other].map((option) => (
                <button
                  key={option}
                  type="button"
                  className="hr-pick"
                  aria-pressed={settled[shownWord.id] === option}
                  onClick={() => pick(shownWord.id, option)}
                >
                  {option}
                </button>
              ))}
              <button
                type="button"
                className="hr-pick-icon"
                aria-label={words.type}
                data-tip={words.type}
                onClick={() => {
                  setDraft(current);
                  setEditing(true);
                  refocus.current = { to: 'edit', id: shownWord.id };
                }}
              >
                <Pencil />
              </button>
            </div>
            <form
              className="hr-edit"
              inert={!editing}
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                const value = draft.trim();
                if (value) pick(shownWord.id, value);
              }}
            >
              <input
                className="hr-input"
                value={editing ? draft : ''}
                aria-label={words.card(shownWord.text, shownWord.other)}
                onChange={(event) => setDraft(event.target.value)}
              />
              <button type="submit" className="hr-mini" aria-label={words.confirm} data-tip={words.confirm}>
                <Check />
              </button>
              <button
                type="button"
                className="hr-mini"
                aria-label={words.back}
                data-tip={words.back}
                onClick={() => {
                  setEditing(false);
                  refocus.current = { to: 'pencil', id: shownWord.id };
                }}
              >
                <X />
              </button>
            </form>
          </div>

          {/* Just that bit of the recording, to hear it again before choosing. */}
          <div className="hr-replay">
            <button
              type="button"
              className="hr-play"
              aria-label={words.replay}
              data-tip={words.replay}
              onClick={() => {
                setPlay((count) => count + 1);
                onReplay?.(shownWord.id);
              }}
            >
              <Play />
            </button>
            <span
              key={play}
              className="hr-snip"
              data-playing={play > 0}
              style={{ '--hr-replay': `${REPLAY_MS}ms` } as CSSProperties}
              aria-hidden
            >
              <span className="hr-snip-bars">
                {snippet.map((value, at) => (
                  <span key={at} style={{ height: DOT + (STRIP - DOT) * clamp(value) }} />
                ))}
              </span>
              <span className="hr-snip-bars hr-snip-lit">
                {snippet.map((value, at) => (
                  <span key={at} style={{ height: DOT + (STRIP - DOT) * clamp(value) }} />
                ))}
              </span>
            </span>
            {shownWord.length && <span className="hr-len">{shownWord.length}</span>}
          </div>
        </div>
      )}

      <span className="hr-sr" role="status">
        {hearing ? words.listening : done ? outcome : said || (checking ? words.ask : '')}
      </span>
    </div>
  );
}
