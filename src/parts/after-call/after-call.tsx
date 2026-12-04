'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Check, Pause, Play, Undo2 } from 'lucide-react';

import './after-call.css';

/** Reduced motion: whatever this part times from code happens at once, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Speaker = 'caller' | 'agent';

/** Who spoke when, in seconds from the start of the call. */
export interface CallTurn {
  from: Speaker;
  start: number;
  end: number;
}

/** The one thing the agent could not decide alone. */
export interface CallAsk {
  /** "Refund €340.00 to Maya". */
  what: string;
  /** Why it waits: "Over the agent’s €200.00 limit". */
  why: string;
  /** Where in the call it was asked for, in seconds. */
  at: number;
  /** The two keys: "Refund €340.00", "Decline". */
  approve: string;
  decline: string;
  /** What the row says once answered: "Refunded €340.00 to Maya", "Refund declined". */
  approved: string;
  declined: string;
}

export type CallDecision = 'approved' | 'declined';

/** Something the agent did during the call. */
export interface CallAction {
  id: string;
  /** In the past tense: "Updated Maya’s billing address". */
  what: string;
  /** One detail, if it helps: "Was 14 Harbour Street". */
  detail?: string;
  at: number;
  /** It can still be taken back: the row offers Undo. */
  undoable?: boolean;
  undone?: boolean;
}

/** A line said on the call, word for word, and the stretch of the call it was said in. */
export interface CallQuote {
  id: string;
  from: Speaker;
  text: string;
  at: number;
  until: number;
}

export interface AfterCallProps {
  /** "Call with Maya Lindqvist". */
  title: string;
  /** "Today 14:02". */
  detail?: string;
  /** The caller's first name, beside what they said: "Maya". */
  caller?: string;
  /** How long the call lasted, in seconds. */
  duration: number;
  turns: CallTurn[];
  /** The recording's loudness from 0 to 1, sampled evenly from start to end. Leave out for a made-up voice. */
  levels?: number[];
  ask?: CallAsk;
  decision?: CallDecision;
  /** When it was answered, as the app writes it: "14:20". */
  decidedAt?: string;
  onDecide?: (decision: CallDecision) => void;
  actions?: CallAction[];
  onUndo?: (id: string) => void;
  quotes?: CallQuote[];
  /** Where the playhead stands, in seconds. Null when nothing is being heard: the call rests whole. */
  position?: number | null;
  /** Where this listen began. The bars between it and the playhead are lit. */
  from?: number;
  playing?: boolean;
  /** Play from a moment, until another one if given. The app plays the recording and moves `position`. */
  onPlay?: (at: number, until?: number) => void;
  onPause?: () => void;
  /** Move the playhead without playing, from the keyboard. */
  onSeek?: (at: number) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  waits: 'Waits for you',
  decided: 'Decided',
  did: 'What it did',
  said: 'What was said',
  caller: 'Caller',
  agent: 'Agent',
  by: (time: string) => `By you at ${time}`,
  undo: 'Undo',
  undone: 'Undone',
  play: 'Play the call',
  resume: 'Play on',
  pause: 'Pause',
  playFrom: (time: string) => `Play from ${time}`,
  recording: 'The call',
  clock: (seconds: number) => {
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  },
  of: (now: string, all: string) => `${now} of ${all}`,
  /** Read once by screen readers when something is taken back. */
  undoneSaid: (what: string) => `Undone: ${what}.`,
};

type Words = typeof WORDS;

/** How long a picked key holds the row before the answer settles into a record, in ms. */
const SETTLE_MS = 520;
/** A mark or a row's time plays this much of the call, in seconds. */
const BIT = 8;
/** The strip: bars 2px wide and 2px apart, from a 2px dot to 28px. */
const STEP = 4;
const TALL = 28;
const DOT = 2;
/** How many bars a 420px strip holds, drawn until the strip has measured itself. */
const FIRST_COUNT = 105;

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (t: number) => {
  const whole = Math.floor(t);
  const part = t - whole;
  const ease = part * part * (3 - 2 * part);
  return hash(whole) * (1 - ease) + hash(whole + 1) * ease;
};

interface Bar {
  who: Speaker | null;
  level: number;
}

/** The whole call as bars: who was speaking in each, and how loud. Quiet stretches are dots. */
function barsOf(count: number, duration: number, turns: CallTurn[], levels?: number[]): Bar[] {
  return Array.from({ length: count }, (_, index) => {
    const start = (index / count) * duration;
    const end = ((index + 1) / count) * duration;
    const middle = (start + end) / 2;
    const turn = turns.find((each) => each.start <= middle && middle < each.end);
    if (!turn) return { who: null, level: 0 };
    if (levels?.length) {
      const first = Math.floor((start / duration) * levels.length);
      const last = Math.max(first + 1, Math.ceil((end / duration) * levels.length));
      return { who: turn.from, level: Math.min(1, Math.max(...levels.slice(first, last))) };
    }
    // A made-up voice: louder and softer words, and each turn eases in and out.
    const edge = Math.min(1, (middle - turn.start) / 3, (turn.end - middle) / 3);
    return { who: turn.from, level: (0.3 + 0.7 * noise(middle * 0.55 + 4)) * (0.45 + 0.55 * edge) };
  });
}

/** Swaps one piece of text for the next in the same place: the old one leaves upward as the new one rises in. */
function Swap({ value, roll = false }: { value: string; roll?: boolean }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
  }
  return (
    <span className="ac-swap" data-roll={roll}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ac-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ac-swap-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** A time where only the digit that changed moves. */
function Clock({ text }: { text: string }) {
  const chars = [...text];
  return (
    <>
      {chars.map((char, index) => {
        // Counted from the right, so the seconds stay the same pieces while the minutes grow.
        const place = chars.length - index;
        return /\d/.test(char) ? <Swap key={place} value={char} roll /> : <span key={place}>{char}</span>;
      })}
    </>
  );
}

/** The amber ring with a point in it: something waits for a person. */
function Flag() {
  return (
    <svg className="ac-flag" viewBox="0 0 16 16" aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8" cy="8" r="1.7" fill="currentColor" />
    </svg>
  );
}

/** A check that draws itself. */
function DrawnCheck() {
  return (
    <svg className="ac-drawn" viewBox="0 0 16 16" aria-hidden>
      <path d="M3.6 8.4l2.9 2.9 5.9-6.3" pathLength={1} />
    </svg>
  );
}

interface TimeKeyProps {
  at: number;
  lit: boolean;
  words: Words;
  onPlay?: (at: number, until?: number) => void;
  onNear: (at: number | null) => void;
}

/** A row's moment in the call: its time. A press plays the call from there. */
function TimeKey({ at, lit, words, onPlay, onNear }: TimeKeyProps) {
  const time = words.clock(at);
  return (
    <button
      type="button"
      className="ac-time ac-tip"
      data-lit={lit}
      aria-label={words.playFrom(time)}
      data-tip={words.playFrom(time)}
      onClick={() => onPlay?.(at, at + BIT)}
      onFocus={() => onNear(at)}
      onBlur={() => onNear(null)}
    >
      {time}
    </button>
  );
}

interface ActionRowProps {
  action: CallAction;
  lit: boolean;
  words: Words;
  onUndo?: (id: string) => void;
  onPlay?: (at: number, until?: number) => void;
  onNear: (at: number | null) => void;
}

function ActionRow({ action, lit, words, onUndo, onPlay, onNear }: ActionRowProps) {
  const { undone = false } = action;
  const slot = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLSpanElement>(null);

  // Undo leaves once pressed. A keyboard on it lands on the row's words, not on the page. A layout effect, so focus
  // moves before the browser drops it from the inert key.
  useLayoutEffect(() => {
    if (undone && slot.current?.contains(document.activeElement)) title.current?.focus({ preventScroll: true });
  }, [undone]);

  const detail = undone ? words.undone : action.detail;
  return (
    <div
      className="ac-row"
      data-undone={undone}
      onPointerEnter={() => onNear(action.at)}
      onPointerLeave={() => onNear(null)}
    >
      <span className="ac-mark" data-tone={undone ? 'off' : 'did'}>
        <span key={String(undone)} className="ac-mark-in">
          {undone ? <Undo2 aria-hidden /> : <Check aria-hidden />}
        </span>
      </span>
      <div className="ac-words">
        <span ref={title} tabIndex={-1} className="ac-what">
          {action.what}
        </span>
        {detail && (
          <span className="ac-detail" data-faint={undone}>
            <Swap value={detail} />
          </span>
        )}
      </div>
      {action.undoable && (
        <div ref={slot} className="ac-undo" data-open={!undone} inert={undone}>
          <div className="ac-undo-in">
            <button
              type="button"
              className="ac-key"
              data-size="small"
              aria-label={`${words.undo}: ${action.what}`}
              onClick={() => onUndo?.(action.id)}
            >
              {words.undo}
            </button>
          </div>
        </div>
      )}
      <TimeKey at={action.at} lit={lit} words={words} onPlay={onPlay} onNear={onNear} />
    </div>
  );
}

/**
 * What happened on a call an agent took, from one card: the call itself as one strip of the voices, what waits for
 * a person, what the agent did, and what was said. Every line plays the call from its own moment, so a summary can
 * always be checked against the call.
 */
export function AfterCall({
  title,
  detail,
  caller,
  duration,
  turns,
  levels,
  ask,
  decision,
  decidedAt = '',
  onDecide,
  actions = [],
  onUndo,
  quotes = [],
  position = null,
  from = 0,
  playing = false,
  onPlay,
  onPause,
  onSeek,
  still = false,
  words: ownWords,
}: AfterCallProps) {
  const words = { ...WORDS, ...ownWords };
  const listening = position !== null;
  const at = position ?? 0;

  // The strip holds as many bars as its width fits, measured before it is painted.
  const strip = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(FIRST_COUNT);
  useLayoutEffect(() => {
    const node = strip.current;
    if (!node) return;
    const measure = () => setCount(Math.max(24, Math.floor((node.clientWidth + STEP / 2) / STEP)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const bars = barsOf(count, duration, turns, levels);

  // A picked key holds the row for a beat, then the answer settles into a record.
  const [settledAs, setSettledAs] = useState(decision);
  useEffect(() => {
    if (!decision || still) return;
    const timer = window.setTimeout(() => setSettledAs(decision), reducedMotion() ? 0 : SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [decision, still]);
  const settled = decision && (still || settledAs === decision) ? decision : undefined;

  // The keys fold away once answered. A keyboard on them lands on the row's words.
  const keys = useRef<HTMLDivElement>(null);
  const askTitle = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (decision && keys.current?.contains(document.activeElement)) askTitle.current?.focus({ preventScroll: true });
  }, [decision]);

  // A row under the pointer or the keyboard lights its mark on the strip.
  const [near, setNear] = useState<number | null>(null);

  const shareOf = (seconds: number) => Math.min(1, Math.max(0, seconds / duration));
  const toggle = () => {
    if (playing) onPause?.();
    else onPlay?.(listening && at < duration ? at : 0);
  };
  const seekTo = (seconds: number) => {
    const target = Math.min(duration, Math.max(0, seconds));
    if (playing) onPlay?.(target);
    else onSeek?.(target);
  };
  const onStripKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 };
    if (event.key === ' ' || event.key === 'Enter') toggle();
    else if (event.key in moves) seekTo(at + moves[event.key]);
    else if (event.key === 'Home') seekTo(0);
    else if (event.key === 'End') seekTo(duration);
    else return;
    event.preventDefault();
  };
  const onStripPress = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    onPlay?.(((event.clientX - box.left) / box.width) * duration);
  };

  const record = ask && settled ? (settled === 'approved' ? ask.approved : ask.declined) : '';
  const marks = [
    ...(ask ? [{ id: 'ask', at: ask.at, label: record || ask.what, waits: !settled }] : []),
    ...actions.map((action) => ({ id: action.id, at: action.at, label: action.what, waits: false })),
  ];
  const runFrom = listening ? from : -1;

  return (
    <div className="ac" data-still={still}>
      <div className="ac-head">
        <div className="ac-title">{title}</div>
        {detail && <div className="ac-sub">{detail}</div>}
      </div>

      <div className="ac-player">
        {/* Where things happened. The rows below do the same from the keyboard, so these take no Tab stop. */}
        <div className="ac-lane" aria-hidden>
          {marks.map((mark) => (
            <button
              key={mark.id}
              type="button"
              tabIndex={-1}
              className="ac-pin ac-tip"
              data-waits={mark.waits}
              data-near={near === mark.at || runFrom === mark.at}
              data-tip={`${mark.label} · ${words.clock(mark.at)}`}
              style={{ '--ac-at': shareOf(mark.at) } as CSSProperties}
              onClick={() => onPlay?.(mark.at, mark.at + BIT)}
            >
              {mark.waits ? <Flag /> : <i />}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="ac-play ac-tip"
          aria-label={playing ? words.pause : listening ? words.resume : words.play}
          data-tip={playing ? words.pause : listening ? words.resume : words.play}
          onClick={toggle}
        >
          <span key={String(playing)} className="ac-play-in">
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </span>
        </button>

        <div
          ref={strip}
          className="ac-strip"
          role="slider"
          tabIndex={0}
          aria-label={words.recording}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(at)}
          aria-valuetext={words.of(words.clock(at), words.clock(duration))}
          data-listening={listening}
          onPointerDown={onStripPress}
          onKeyDown={onStripKey}
        >
          {bars.map((bar, index) => {
            const start = (index / count) * duration;
            const end = ((index + 1) / count) * duration;
            return (
              <span
                key={index}
                className="ac-bar"
                data-who={bar.who ?? 'none'}
                data-lit={listening && end > from && start < at}
                style={{
                  // Rounded, so the server's HTML and the browser write the same numbers.
                  left: `calc(${(((index + 0.5) * 100) / count).toFixed(3)}% - ${DOT / 2}px)`,
                  height: `${(DOT + (TALL - DOT) * bar.level).toFixed(1)}px`,
                }}
              />
            );
          })}
          <span className="ac-ride" data-glide={playing} style={{ '--ac-p': shareOf(at) } as CSSProperties}>
            <i className="ac-playhead" data-shown={listening} />
          </span>
        </div>

        <span className="ac-now" aria-hidden>
          <Clock text={words.clock(listening ? at : duration)} />
        </span>
      </div>

      {ask && (
        <div className="ac-section">
          <div className="ac-label">
            <Swap value={settled ? words.decided : words.waits} />
          </div>
          <div className="ac-row" onPointerEnter={() => setNear(ask.at)} onPointerLeave={() => setNear(null)}>
            <span className="ac-mark" data-tone={settled ?? 'waits'}>
              <span key={settled ?? 'waits'} className="ac-mark-in">
                {settled === 'approved' ? <DrawnCheck /> : settled ? <Check aria-hidden /> : <Flag />}
              </span>
            </span>
            <div className="ac-words">
              <span ref={askTitle} tabIndex={-1} className="ac-what">
                <Swap value={record || ask.what} />
              </span>
              <span className="ac-detail">
                <Swap value={settled ? words.by(decidedAt) : ask.why} />
              </span>
            </div>
            <TimeKey at={ask.at} lit={runFrom === ask.at} words={words} onPlay={onPlay} onNear={setNear} />
          </div>
          {/* Two answers of the same weight. The pressed one takes the row, holds it for a beat, then both fold. */}
          <div className="ac-fold" data-open={!decision} inert={Boolean(decision)}>
            <div className="ac-fold-in">
              <div ref={keys} className="ac-keys" data-pick={decision ?? 'none'}>
                <div className="ac-slot">
                  <button type="button" className="ac-key" onClick={() => onDecide?.('declined')}>
                    {ask.decline}
                  </button>
                </div>
                <div className="ac-slot">
                  <button type="button" className="ac-key" onClick={() => onDecide?.('approved')}>
                    {ask.approve}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {actions.length > 0 && (
        <div className="ac-section">
          <div className="ac-label">{words.did}</div>
          {actions.map((action) => (
            <ActionRow
              key={action.id}
              action={action}
              lit={runFrom === action.at}
              words={words}
              onUndo={onUndo}
              onPlay={onPlay}
              onNear={setNear}
            />
          ))}
        </div>
      )}

      {quotes.length > 0 && (
        <div className="ac-section">
          <div className="ac-label">{words.said}</div>
          {quotes.map((quote) => {
            // The line being heard lights word by word as the call plays through it.
            const mine = listening && from === quote.at && at <= quote.until + 0.01;
            const through = mine ? Math.min(1, Math.max(0, (at - quote.at) / (quote.until - quote.at))) : 0;
            const parts = quote.text.split(' ');
            const heard = Math.ceil(through * parts.length);
            const name = quote.from === 'caller' ? (caller ?? words.caller) : words.agent;
            return (
              <button
                key={quote.id}
                type="button"
                className="ac-quote"
                data-mine={mine}
                aria-pressed={mine && playing}
                onClick={() => (mine && playing ? onPause?.() : onPlay?.(quote.at, quote.until))}
              >
                <span className="ac-name">{name}</span>
                <span className="ac-said">
                  {parts.map((word, index) => (
                    <span key={index} data-heard={index < heard}>
                      {index > 0 && ' '}
                      {word}
                    </span>
                  ))}
                </span>
                <span className="ac-end">
                  <span className="ac-end-time" data-shown={!mine}>
                    {words.clock(quote.at)}
                  </span>
                  <span className="ac-eq" data-shown={mine} data-moving={mine && playing} aria-hidden>
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <span className="ac-sr" role="status">
        {record && <span>{record}.</span>}
        {actions
          .filter((action) => action.undone)
          .map((action) => (
            <span key={action.id}> {words.undoneSaid(action.what)}</span>
          ))}
      </span>
    </div>
  );
}
