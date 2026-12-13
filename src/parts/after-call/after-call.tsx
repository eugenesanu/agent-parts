'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { Check, ChevronDown, Pause, Play, Undo2 } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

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
  /** The stretch of the call it was asked for in, in seconds: a press plays from `at` to `until`. */
  at: number;
  until: number;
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
  /** The stretch of the call it was done in, in seconds. */
  at: number;
  until: number;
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
  /** How long the call lasted, in seconds. Until it is known (NaN, Infinity, 0) the strip is all dots. */
  duration: number;
  turns: CallTurn[];
  /**
   * The recording's loudness from 0 to 1, sampled evenly from start to end; each bar shows the loudest sample under
   * it. Left out, every turn is drawn as level bars at half height: the part never makes up a voice.
   */
  levels?: number[];
  ask?: CallAsk;
  decision?: CallDecision;
  /** When it was answered, as the app writes it: "14:20". */
  decidedAt?: string;
  /**
   * Called once: more presses, on either key, are ignored until `decision` changes or the promise it returns settles.
   * Return the request's promise, so a failed one can be pressed again.
   */
  onDecide?: (decision: CallDecision) => void | Promise<unknown>;
  actions?: CallAction[];
  /** Called once for each Undo, as onDecide is: until the action is undone or the promise it returns settles. */
  onUndo?: (id: string) => void | Promise<unknown>;
  quotes?: CallQuote[];
  /** The lines said start folded away under their heading. Give true to start with them open. */
  quotesOpen?: boolean;
  /**
   * Where the playhead stands, in seconds. Null when nothing is being heard: the call rests whole. A number the player
   * does not know yet (NaN while the recording loads) stands at the start.
   */
  position?: number | null;
  /** Where this listen began. The bars between it and the playhead are lit, and the line that starts here lights. */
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
  /** Under an answered ask. With no time from the app, it says only who. */
  by: (time?: string) => (time ? `By you at ${time}` : 'By you'),
  undo: 'Undo',
  /** The Undo key's name for a screen reader, which may hear it apart from its row. */
  undoWhat: (what: string) => `Undo: ${what}`,
  undone: 'Undone',
  play: 'Play the call',
  resume: 'Play on',
  pause: 'Pause',
  playFrom: (time: string) => `Play from ${time}`,
  /** A mark's name over the strip. */
  mark: (what: string, time: string) => `${what}, ${time}`,
  recording: 'The call',
  clock: (seconds: number) => {
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  },
  of: (now: string, all: string) => `${now} of ${all}`,
  /** Read once by screen readers, the latest change only. */
  decidedSaid: (record: string) => `${record}.`,
  undoneSaid: (what: string) => `Undone: ${what}.`,
};

type Words = typeof WORDS;

/** How long a picked key holds the row before the answer settles into a record, in ms. */
const SETTLE_MS = 520;
/** The strip: bars 2px wide and 2px apart, from a 2px dot to 28px. */
const STEP = 4;
const TALL = 28;
const DOT = 2;
/** A voice with no loudness from the app: level bars at half height. */
const FLAT = 0.5;
/** How many bars a 420px strip holds, drawn until the strip has measured itself. */
const FIRST_COUNT = 105;
/** A player lands near a moment, not on it: a listen that starts this close to a line, in seconds, is that line's. */
const NEAR = 0.5;

interface Bar {
  who: Speaker | null;
  level: number;
}

/** A line on the card and the stretch of the call it points at. Keys are unique across the ask, actions and quotes. */
interface Line {
  key: string;
  at: number;
  until: number;
}

/** The whole call as bars: who was speaking in each, and how loud. Quiet stretches are dots. */
function barsOf(count: number, duration: number, turns: CallTurn[], levels?: number[]): Bar[] {
  if (!duration) return Array.from({ length: count }, () => ({ who: null, level: 0 }));
  return Array.from({ length: count }, (_, index) => {
    const start = (index / count) * duration;
    const end = ((index + 1) / count) * duration;
    const middle = (start + end) / 2;
    const turn = turns.find((each) => each.start <= middle && middle < each.end);
    if (!turn) return { who: null, level: 0 };
    if (!levels?.length) return { who: turn.from, level: FLAT };
    const first = Math.floor((start / duration) * levels.length);
    const last = Math.min(levels.length, Math.max(first + 1, Math.ceil((end / duration) * levels.length)));
    let peak = 0;
    for (let sample = first; sample < last; sample++) if (levels[sample]! > peak) peak = levels[sample]!;
    return { who: turn.from, level: Math.min(1, peak) };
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

/** Three bars that move while a line's own stretch of the call plays. */
function Eq({ shown, moving }: { shown: boolean; moving: boolean }) {
  return (
    <span className="ac-eq" data-shown={shown} data-moving={moving} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

interface TimeKeyProps {
  at: number;
  /** Its stretch is the one being heard. */
  lit: boolean;
  playing: boolean;
  words: Words;
  /** Plays its stretch, or pauses it while it plays. */
  onPress: (event: { detail: number }) => void;
  onNear: (near: boolean) => void;
}

/** A row's moment in the call: its time, which turns into moving bars while that moment plays. */
function TimeKey({ at, lit, playing, words, onPress, onNear }: TimeKeyProps) {
  const time = words.clock(at);
  const label = lit && playing ? words.pause : words.playFrom(time);
  return (
    <button
      type="button"
      className="ac-time ac-tip"
      data-lit={lit}
      aria-label={label}
      data-tip={label}
      onClick={onPress}
      onFocus={() => onNear(true)}
      onBlur={() => onNear(false)}
    >
      <span className="ac-end">
        <span className="ac-end-time" data-shown={!lit}>
          {time}
        </span>
        <Eq shown={lit} moving={lit && playing} />
      </span>
    </button>
  );
}

/** A row the pointer can press anywhere to hear its moment. Its keys keep their own presses. */
function pressRow(event: MouseEvent<HTMLDivElement>, run: (event: { detail: number }) => void) {
  if ((event.target as HTMLElement).closest('button') || window.getSelection()?.toString()) return;
  run(event);
}

interface ActionRowProps {
  action: CallAction;
  lit: boolean;
  /** Its mark on the strip is under the pointer. */
  near: boolean;
  playing: boolean;
  words: Words;
  onUndo: () => unknown;
  onPress: (event: { detail: number }) => void;
  onNear: (near: boolean) => void;
}

function ActionRow({ action, lit, near, playing, words, onUndo, onPress, onNear }: ActionRowProps) {
  const { undone = false } = action;
  const press = usePress(undone);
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
      data-quiet
      data-undone={undone}
      data-lit={lit}
      data-near={near}
      onClick={(event) => pressRow(event, onPress)}
      onPointerEnter={() => onNear(true)}
      onPointerLeave={() => onNear(false)}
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
              data-quiet
              aria-label={words.undoWhat(action.what)}
              onClick={(event) => press(event, onUndo)}
            >
              {words.undo}
            </button>
          </div>
        </div>
      )}
      <TimeKey at={action.at} lit={lit} playing={playing} words={words} onPress={onPress} onNear={onNear} />
    </div>
  );
}

/**
 * What happened on a call an agent took, from one card: the call itself as one strip of the voices, what waits for
 * a person, what the agent did, and what was said. Every line carries its stretch of the call and plays it, so a
 * summary can always be checked against the call. The app owns the recording: it plays from `onPlay` and hands back
 * `position`, `from` and `playing`.
 *
 *   <AfterCall
 *     title="Call with Maya Lindqvist" duration={372} turns={turns} levels={levels}
 *     ask={ask} decision={decision} decidedAt="14:20" onDecide={saveDecision}
 *     actions={actions} onUndo={undoAction} quotes={quotes}
 *     position={player.position} from={player.from} playing={player.playing}
 *     onPlay={player.play} onPause={player.pause} onSeek={player.seek}
 *   />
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
  decidedAt,
  onDecide,
  actions = [],
  onUndo,
  quotes = [],
  quotesOpen = false,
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
  // A player hands over NaN until its recording has loaded, and Infinity for a stream: both are read as nothing yet.
  const length = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const listening = position !== null;
  const at = position !== null && Number.isFinite(position) ? position : 0;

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
  // Once per size and recording, not on every move of the playhead.
  const bars = useMemo(() => barsOf(count, length, turns, levels), [count, length, turns, levels]);

  const askLine: Line | undefined = ask && { key: 'ask', at: ask.at, until: ask.until };
  const didLines = actions.map((action): Line => ({ key: `did:${action.id}`, at: action.at, until: action.until }));
  const saidLines = quotes.map((quote): Line => ({ key: `said:${quote.id}`, at: quote.at, until: quote.until }));
  const lines = [...(askLine ? [askLine] : []), ...didLines, ...saidLines];

  // The line being heard: the one pressed, while this listen still starts at its moment; otherwise the one it starts
  // at, when the app began the listen itself. It stays lit to the end of its stretch.
  const [pressed, setPressed] = useState<string | null>(null);
  const startsHere = (line: Line) => Math.abs(line.at - from) < NEAR;
  const own = lines.find((line) => line.key === pressed);
  const heard = !listening ? undefined : own && startsHere(own) ? own : lines.find(startsHere);
  const lit = heard && at <= heard.until + NEAR ? heard.key : null;

  // The slider's value holds still while the call plays, so a screen reader never reads out each second. It moves
  // on a pause and on every jump.
  const [sliderAt, setSliderAt] = useState(at);
  if (!playing && sliderAt !== at) setSliderAt(at);

  // A picked key holds the row for a beat, then the answer settles into a record.
  const [settledAs, setSettledAs] = useState(decision);
  useEffect(() => {
    if (!decision || still) return;
    const timer = window.setTimeout(() => setSettledAs(decision), reducedMotion() ? 0 : SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [decision, still]);
  const settled = decision && (still || settledAs === decision) ? decision : undefined;
  const record = ask && settled ? (settled === 'approved' ? ask.approved : ask.declined) : '';

  // The keys fold away once answered. A keyboard on them lands on the row's words.
  const keys = useRef<HTMLDivElement>(null);
  const askTitle = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (decision && keys.current?.contains(document.activeElement)) askTitle.current?.focus({ preventScroll: true });
  }, [decision]);

  const pressAsk = usePress(decision);
  const decide = (event: { detail: number }, pick: CallDecision) => {
    if (!decision) pressAsk(event, () => onDecide?.(pick));
  };

  // The screen reader hears each change once: only the latest, never the list so far.
  const undoneIds = actions.filter((action) => action.undone).map((action) => action.id);
  const [news, setNews] = useState({ record, undone: undoneIds, said: '', turn: 0 });
  if (record !== news.record || undoneIds.join('\n') !== news.undone.join('\n')) {
    const fresh = actions.find((action) => action.undone && !news.undone.includes(action.id));
    const said = fresh
      ? words.undoneSaid(fresh.what)
      : record && record !== news.record
        ? words.decidedSaid(record)
        : news.said;
    setNews({ record, undone: undoneIds, said, turn: said === news.said ? news.turn : news.turn + 1 });
  }

  // A row under the pointer or the keyboard lights its mark on the strip and its stretch of the voices. A mark under
  // the pointer does the same, and lights its row.
  const [near, setNear] = useState<string | null>(null);
  const nearOf = (key: string) => (on: boolean) => setNear(on ? key : null);
  const nearLine = lines.find((line) => line.key === near);
  // The band keeps its place while it fades, so it never slides home on the way out.
  const band = useRef(nearLine);
  if (nearLine) band.current = nearLine;

  // What was said is folded away until asked for. A line that starts to play opens it.
  const base = useId();
  const [saidOpen, setSaidOpen] = useState(quotesOpen || Boolean(lit?.startsWith('said:')));
  const [litSeen, setLitSeen] = useState(lit);
  if (lit !== litSeen) {
    setLitSeen(lit);
    if (lit?.startsWith('said:')) setSaidOpen(true);
  }

  const shareOf = (seconds: number) => (length ? Math.min(1, Math.max(0, seconds / length)) : 0);
  const playLine = (line: Line) => {
    setPressed(line.key);
    setSliderAt(line.at);
    onPlay?.(line.at, line.until);
  };
  // Play turns into Pause under the finger: the tail of a double tap must not stop what it started.
  const pressPlay = usePress(`${playing}|${lit}`);
  /** A line's own press: plays its stretch, or pauses it while it plays. */
  const pressLine = (event: { detail: number }, line: Line) =>
    pressPlay(event, () => {
      if (lit === line.key && playing) onPause?.();
      else playLine(line);
    });
  const toggle = (event: { detail: number } | null) =>
    pressPlay(event, () => {
      if (playing) onPause?.();
      else onPlay?.(listening && at < length ? at : 0);
    });
  const seekTo = (seconds: number) => {
    const target = Math.min(length, Math.max(0, seconds));
    setSliderAt(target);
    if (playing) onPlay?.(target);
    else onSeek?.(target);
  };
  const onStripKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 };
    if (event.key === ' ' || event.key === 'Enter') {
      // Held down, either one counts once.
      if (!event.repeat) toggle(null);
    } else if (event.key in moves) seekTo(at + moves[event.key]!);
    else if (event.key === 'Home') seekTo(0);
    else if (event.key === 'End') seekTo(length);
    else return;
    event.preventDefault();
  };
  // A click, not a pointer going down: on a phone a scroll that starts on the strip must not start the call.
  const onStripClick = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const target = length * Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setSliderAt(target);
    onPlay?.(target);
  };

  const marks = [
    ...(ask && askLine ? [{ line: askLine, label: record || ask.what, waits: !settled }] : []),
    ...actions.map((action, index) => ({ line: didLines[index]!, label: action.what, waits: false })),
  ];

  return (
    <div className="ac" data-still={still} onKeyDown={holdOnce}>
      <div className="ac-head">
        <div className="ac-title">{title}</div>
        {detail && <div className="ac-sub">{detail}</div>}
      </div>

      <div className="ac-player">
        {/* Where things happened, for the pointer. The rows below do the same from the keyboard, so these are not
            keys: a press of one never takes focus into this hidden lane. */}
        <div className="ac-lane" aria-hidden>
          {marks.map(({ line, label, waits }) => (
            <span
              key={line.key}
              className="ac-pin ac-tip"
              data-waits={waits}
              data-near={near === line.key || lit === line.key}
              data-tip={words.mark(label, words.clock(line.at))}
              // Over the middle of its stretch, so the mark stands centred on the band its row lights.
              style={{ '--ac-at': shareOf((line.at + line.until) / 2) } as CSSProperties}
              onClick={() => playLine(line)}
              onPointerEnter={() => setNear(line.key)}
              onPointerLeave={() => setNear(null)}
            >
              {waits ? <Flag /> : <i />}
            </span>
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
          aria-valuemax={Math.round(length)}
          aria-valuenow={Math.round(sliderAt)}
          aria-valuetext={words.of(words.clock(sliderAt), words.clock(length))}
          data-listening={listening}
          data-near={Boolean(nearLine) && !listening}
          onClick={onStripClick}
          onKeyDown={onStripKey}
        >
          {/* The stretch of the call a line points at, behind its bars. */}
          {band.current && (
            <span
              className="ac-band"
              data-waits={band.current.key === 'ask' && !settled}
              style={
                {
                  '--ac-a': shareOf(band.current.at),
                  '--ac-b': shareOf(band.current.until),
                } as CSSProperties
              }
            />
          )}
          {bars.map((bar, index) => {
            const start = (index / count) * length;
            const end = ((index + 1) / count) * length;
            return (
              <span
                key={index}
                className="ac-bar"
                data-who={bar.who ?? 'none'}
                data-key={lines.some((line) => end > line.at && start < line.until)}
                data-lit={listening && end > from && start < at}
                data-near={Boolean(nearLine) && end > nearLine!.at && start < nearLine!.until}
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
          <span className="ac-now-room">{words.clock(length)}</span>
          <span>
            <Clock text={words.clock(listening ? at : length)} />
          </span>
        </span>
      </div>

      {ask && askLine && (
        <div className="ac-section">
          <div className="ac-label" data-quiet={Boolean(settled)}>
            <Swap value={settled ? words.decided : words.waits} />
          </div>
          {/* The one thing on the card that waits stands in a box of its own, until it is answered. */}
          <div className="ac-ask" data-open={!settled}>
            <div
              className="ac-row"
              data-lit={lit === askLine.key}
              data-near={near === askLine.key}
              onClick={(event) => pressRow(event, (press) => pressLine(press, askLine))}
              onPointerEnter={() => setNear(askLine.key)}
              onPointerLeave={() => setNear(null)}
            >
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
              <TimeKey
                at={ask.at}
                lit={lit === askLine.key}
                playing={playing}
                words={words}
                onPress={(event) => pressLine(event, askLine)}
                onNear={nearOf(askLine.key)}
              />
            </div>
            {/* Two answers of the same weight. The pressed one takes the row, holds it for a beat, then both fold. */}
            <div className="ac-fold" data-open={!decision} inert={Boolean(decision)}>
              <div className="ac-fold-in">
                <div ref={keys} className="ac-keys" data-pick={decision ?? 'none'}>
                  <div className="ac-slot">
                    <button type="button" className="ac-key" onClick={(event) => decide(event, 'declined')}>
                      {ask.decline}
                    </button>
                  </div>
                  <div className="ac-slot">
                    <button type="button" className="ac-key" onClick={(event) => decide(event, 'approved')}>
                      {ask.approve}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {actions.length > 0 && (
        <div className="ac-section">
          <div className="ac-label" data-quiet>
            {words.did}
          </div>
          {actions.map((action, index) => {
            const line = didLines[index]!;
            return (
              <ActionRow
                key={line.key}
                action={action}
                lit={lit === line.key}
                near={near === line.key}
                playing={playing}
                words={words}
                onUndo={() => onUndo?.(action.id)}
                onPress={(event) => pressLine(event, line)}
                onNear={nearOf(line.key)}
              />
            );
          })}
        </div>
      )}

      {quotes.length > 0 && (
        <div className="ac-section">
          <button
            type="button"
            className="ac-label ac-more"
            data-quiet
            aria-expanded={saidOpen}
            aria-controls={`${base}-said`}
            onClick={() => setSaidOpen(!saidOpen)}
          >
            {words.said}
            <ChevronDown data-open={saidOpen} aria-hidden />
          </button>
          <div className="ac-open" data-open={saidOpen}>
            <div id={`${base}-said`} className="ac-open-in" inert={!saidOpen}>
              {quotes.map((quote, index) => {
                const line = saidLines[index]!;
                // The line being heard lights word by word as the call plays through it.
                const mine = lit === line.key;
                const span = Math.max(quote.until - quote.at, 0.001);
                const through = mine ? Math.min(1, Math.max(0, (at - quote.at) / span)) : 0;
                const parts = quote.text.split(' ');
                const heardWords = Math.ceil(through * parts.length);
                const name = quote.from === 'caller' ? (caller ?? words.caller) : words.agent;
                return (
                  <button
                    key={line.key}
                    type="button"
                    className="ac-quote"
                    data-lit={mine}
                    aria-pressed={mine && playing}
                    onClick={(event) => pressLine(event, line)}
                  >
                    <span className="ac-name">{name}</span>
                    <span className="ac-said">
                      {parts.map((word, place) => (
                        <span key={place} data-heard={place < heardWords}>
                          {place > 0 && ' '}
                          {word}
                        </span>
                      ))}
                    </span>
                    <span className="ac-end">
                      <span className="ac-end-time" data-shown={!mine}>
                        {words.clock(quote.at)}
                      </span>
                      <Eq shown={mine} moving={mine && playing} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <span className="ac-sr" role="status">
        {news.said && <span key={news.turn}>{news.said}</span>}
      </span>
    </div>
  );
}
