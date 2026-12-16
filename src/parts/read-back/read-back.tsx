'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';

import { CornerGlow, Finished, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './read-back.css';

/** Reduced motion: the wave draws once and stands still, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * reading: the agent says the action aloud. listening: it has said it in full and waits.
 * heard-yes: the person said yes aloud, and it still waits for a tap. heard-no: they said no, or wait.
 * sending: a tap said yes and the app is doing it. sent: done. failed: it did not go through, and the keys are back.
 * cancelled: a tap said no.
 */
export type ReadBackState =
  'reading' | 'listening' | 'heard-yes' | 'heard-no' | 'sending' | 'sent' | 'failed' | 'cancelled';

export interface ReadBackFact {
  /** Keeps the row when the facts change. Without it, the row's place in the list. */
  id?: string;
  label: string;
  /** Shown as given: the app formats money, so the part never guesses a locale. */
  value: string;
  /** The words in `line` that name this fact, when they differ from the value. The value lands as they are said. */
  named?: string;
}

export interface ReadBackProps {
  /** The action in full, as the agent says it aloud: "I’m about to send €2,400.00 to Halden Freight…". */
  line: string;
  /** What the action is made of, in the order the line names them. */
  facts: ReadBackFact[];
  /** The key that does it, naming what it does: "Send €2,400.00". */
  act: string;
  state: ReadBackState;
  /**
   * How many characters of `line` the agent's voice has said, from your speech engine's word or character timings.
   * Set it to 0 in the same update that hands in a new line or sets `reading`, and leave it out once all of it is said.
   * Take it back to 0 to say it again: the facts keep their values.
   */
  said?: number | undefined;
  /** What the person said aloud in answer. Hand in more as the words come: each new word lands on its own. */
  heard?: string;
  /** True while the person is speaking. */
  talking?: boolean;
  /** The person's voice now, 0 to 1, read on every frame while they talk. Without it, a steady row of bars. */
  level?: () => number;
  /** The agent's voice now, 0 to 1, read on every frame while it speaks. Without it, a steady row of bars. */
  agentLevel?: () => number;
  /** What the row says once it is done, naming what was done: "Sent €2,400.00 to Halden Freight". */
  done?: string;
  /** When it was done, as the app writes it: "14:32". */
  when?: string;
  /** Called by "Say it again": play the line again and take `said` back to 0. Without it, there is no such key. */
  onReplay?: () => void;
  /**
   * Set `sending` at once: the keys give way, so a second tap cannot do it twice. Return the request and the keys take
   * no other press until it has settled.
   */
  onConfirm?: () => void | Promise<unknown>;
  onCancel?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  reading: 'Reading it back',
  listening: 'Listening',
  /** Round what the person said. */
  open: '“',
  close: '”',
  again: 'Say it again',
  cancel: 'Don’t do it',
  facts: 'What it will do',
  /** Under the keys once a voice yes is heard: why nothing happened yet. */
  yes: 'A spoken yes never acts on its own. Tap to go ahead.',
  /** Under the keys once a voice no is heard. */
  no: 'Holding it. Nothing happens until you tap.',
  /** In the keys' place while the app does it. */
  sending: 'Working on it',
  sent: (when?: string) => (when ? `Done at ${when}` : 'Done'),
  cancelled: 'Nothing was done.',
  /** Under the keys when it did not go through. They stay, so a tap tries again. */
  failed: 'It didn’t go through. Nothing was done.',
  /** Read once by screen readers on each change. */
  saidYes: (act: string) => `Heard yes. Press ${act} to go ahead.`,
  saidNo: 'Heard no. Nothing was done.',
};

/** "Sending" shows only once the app has worked this long, as the CSS holds it back, so a quick answer never flashes it. */
const HOLD_BACK = 400;
/** Once shown it stays at least this long before what came of it takes its place, so it never flickers past. */
const SHOW_FOR = 1000;

/** The wave in the live row: bars 3px wide, 3px apart, from a 3px dot to the strip's height. */
const BARS = 14;
const STRIP = 16;
const DOT = 3;
/** How often a new bar comes in at the right, in ms. */
const STEP = 70;
/** Whoever has the floor, with no voice to follow: a steady row, never a made-up wave. */
const STEADY = 0.45;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const scaleOf = (level: number) => (DOT + (STRIP - DOT) * clamp(level)) / STRIP;

/**
 * Who has the floor, as a wave scrolling from right to left: the agent's in grey, the person's in white. Silence is a
 * row of dots. Moved by transform, never by a render.
 */
function Wave({
  voice,
  live,
  level,
  still,
}: {
  voice: 'agent' | 'you';
  live: boolean;
  level?: (() => number) | undefined;
  still: boolean;
}) {
  const box = useRef<HTMLSpanElement>(null);
  // The levels outlive a change of voice, so the wave carries on from where it stands.
  const levels = useRef<number[]>(Array(BARS).fill(0));
  const reader = useRef(level);
  useEffect(() => {
    reader.current = level;
  });
  const follows = Boolean(level);

  useEffect(() => {
    const bars = box.current ? (Array.from(box.current.children) as HTMLElement[]) : [];
    const draw = () =>
      levels.current.forEach((value, index) => {
        if (bars[index]) bars[index].style.transform = `scaleY(${scaleOf(value)})`;
      });
    const rest = live ? STEADY : 0;
    if (still || reducedMotion()) {
      levels.current.fill(rest);
      draw();
      return;
    }
    let last = 0;
    let peak = 0;
    let frame = 0;
    const tick = (time: number) => {
      const read = live ? reader.current : undefined;
      peak = Math.max(peak, read ? read() : rest);
      if (time - last >= STEP) {
        levels.current.shift();
        levels.current.push(peak);
        draw();
        peak = 0;
        last = time;
      }
      // With no voice to follow, the loop rests once the row has settled.
      if (!read && levels.current.every((value) => value === rest)) return;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, follows]);

  return (
    <span ref={box} className="rb-wave" data-voice={voice} aria-hidden>
      {Array.from({ length: BARS }, (_, index) => (
        <span key={index} />
      ))}
    </span>
  );
}

/** The words a string holds, each with the room after it, so a word can land on its own. */
const tokens = (text: string) => text.match(/\s*\S+\s*/g) ?? [];

/** The last value seen while `on`: what fades or folds away keeps its words on the way out. */
function useLast<T>(value: T, on: boolean) {
  const [last, setLast] = useState(value);
  if (on && last !== value) setLast(value);
  return on ? value : last;
}

/**
 * The state the card draws. It follows `state`, except that "Sending", once in view, stays its full time before what
 * came of it takes its place.
 */
function useShown(state: ReadBackState, still: boolean): ReadBackState {
  const [work, setWork] = useState<{ from: number; until: number } | null>(null);
  const working = state === 'sending' && !still;
  if (working && (!work || work.until)) setWork({ from: work?.from ?? performance.now(), until: 0 });
  if (!working && work && !work.until) {
    const inView = performance.now() - work.from - HOLD_BACK;
    setWork(inView > 0 && inView < SHOW_FOR ? { from: work.from, until: work.from + HOLD_BACK + SHOW_FOR } : null);
  }
  const holding = !working && Boolean(work?.until);
  useEffect(() => {
    if (!holding || !work) return;
    const timer = window.setTimeout(() => setWork(null), work.until - performance.now());
    return () => window.clearTimeout(timer);
  }, [holding, work]);
  return holding ? 'sending' : state;
}

/**
 * Before an agent does something that cannot be taken back, it says the action aloud in full, and the facts fill in
 * as it names them. The person may answer by voice, but a voice yes never acts alone: it waits for a tap.
 */
export function ReadBack({
  line,
  facts,
  act,
  state,
  said,
  heard = '',
  talking = false,
  level,
  agentLevel,
  done,
  when,
  onReplay,
  onConfirm,
  onCancel,
  still = false,
  words: ownWords,
}: ReadBackProps) {
  const words = { ...WORDS, ...ownWords };
  const shown = useShown(state, still);
  const reading = shown === 'reading';
  const ended = shown === 'sent' || shown === 'cancelled';
  // The keys have given way: it is being done, or it is settled.
  const gone = shown === 'sending' || ended;

  const upTo = Math.max(0, Math.min(said ?? line.length, line.length));
  const speaking = upTo < line.length;
  const agentTurn = reading || speaking;

  // The most of this telling said so far: a fact once named keeps its value while the line is said again. A new line,
  // or a return to reading, starts a new telling; while reading, a first count that comes a render late restarts it.
  const [told, setTold] = useState({ line, reading, waiting: reading && said === undefined, reached: upTo });
  const anew = told.line !== line || (reading && !told.reading);
  const late = reading && told.waiting && said !== undefined;
  const reached = anew || late ? upTo : Math.max(told.reached, upTo);
  const waiting = reading && said === undefined && (anew || told.waiting);
  if (told.line !== line || told.reading !== reading || told.waiting !== waiting || told.reached !== reached) {
    setTold({ line, reading, waiting, reached });
  }

  // Each "Say it again" is read out again, even when its words are the same.
  const [turn, setTurn] = useState(0);
  const again = () => {
    setTurn((count) => count + 1);
    onReplay?.();
  };

  const hinted = shown === 'heard-yes' || shown === 'heard-no' || shown === 'failed';
  const hint = useLast(shown, hinted);
  const end = useLast(shown, ended);

  const keys = useRef<HTMLDivElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const replay = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const shut = reading || gone;
  // One tap, one answer. A corrected line, or keys that come back after a fail, are new keys: the tail of the last tap
  // does not reach them.
  const press = usePress(`${line}\n${act}\n${shut}`);
  // Keys that give way take the keyboard to the status line, which says what happened, never to the page. When a send
  // fails and the keys come back, it returns to the key that tries again; once it is done, to the row that says so.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if ((shut && keys.current?.contains(active)) || (gone && replay.current === active)) {
      status.current?.focus({ preventScroll: true });
    } else if (shown === 'failed' && active === status.current) {
      confirm.current?.focus({ preventScroll: true });
    } else if (shown === 'sent' && active === status.current) {
      root.current?.querySelector<HTMLElement>('.kit-finished-key')?.focus({ preventScroll: true });
    }
  }, [shut, gone, shown]);

  // Where each fact is named in the line: its value lands once the agent has said that far.
  const lower = line.toLowerCase();
  const landsAt = facts.map(({ value, named }) => {
    const phrase = (named ?? value).toLowerCase();
    const at = lower.indexOf(phrase);
    return at < 0 ? line.length : at + phrase.length;
  });

  const caption = agentTurn ? (
    <span key={`speak-${turn}`} className="rb-caption-in">
      {words.reading}
    </span>
  ) : heard ? (
    <span key="heard" className="rb-caption-in rb-heard">
      <span className="rb-heard-in">
        {words.open}
        {tokens(heard).map((token, index) => (
          <span key={index} className="rb-w">
            {token}
          </span>
        ))}
        {words.close}
      </span>
    </span>
  ) : gone ? null : (
    <span key="listen" className="rb-caption-in">
      {words.listening}
    </span>
  );

  const ending = end === 'sent' ? words.sent(when) : words.cancelled;
  const row = done ?? words.sent(when);
  const announce =
    shown === 'sending'
      ? words.sending
      : shown === 'sent'
        ? row
        : ended
          ? ending
          : agentTurn || shown === 'listening'
            ? line
            : shown === 'heard-yes'
              ? words.saidYes(act)
              : shown === 'heard-no'
                ? words.saidNo
                : words.failed;

  return (
    <div ref={root} className="rb" data-state={shown} data-still={still} onKeyDown={holdOnce}>
      {/* Its corner glows once a spoken yes leaves only the tap. */}
      <CornerGlow on={shown === 'heard-yes'} />
      {/* Done, the card is one row. A press opens what was said, the facts and the time. */}
      <Finished done={shown === 'sent'} words={row}>
        {/* The agent's words, typed in step with its voice. The words still to come hold their room, so nothing jumps. */}
        <p className="rb-line" aria-hidden={speaking}>
          {line.slice(0, upTo)}
          <span className="rb-unsaid">{line.slice(upTo)}</span>
        </p>

        <dl className="rb-facts" aria-label={words.facts}>
          {facts.map((fact, index) => (
            <div key={fact.id ?? index} className="rb-fact">
              <dt>{fact.label}</dt>
              <dd data-said={reached >= landsAt[index]!}>{fact.value}</dd>
            </div>
          ))}
        </dl>

        {/* Who has the floor: the agent reading it back, or the person, and what they said. */}
        <div className="rb-live kit-finished-until">
          <Wave
            voice={agentTurn ? 'agent' : 'you'}
            live={agentTurn || (talking && !gone)}
            level={agentTurn ? agentLevel : level}
            still={still}
          />
          <span className="rb-caption">{caption}</span>
          {onReplay && (
            <button
              ref={replay}
              type="button"
              className="rb-icon"
              aria-label={words.again}
              data-tip={words.again}
              data-gone={gone}
              inert={gone}
              onClick={(event) => press(event, again)}
            >
              <Volume2 />
            </button>
          )}
        </div>

        {/* Nothing to press until the action has been said in full. */}
        <div className="rb-fold" data-open={!reading} inert={reading}>
          <div className="rb-fold-in">
            <div className="rb-act">
              {/* Two answers at the same weight. A voice yes lights the act key, and still only a tap does it. */}
              <div className="rb-keys-fold" data-open={!gone}>
                <div ref={keys} className="rb-keys" inert={gone}>
                  <button type="button" className="rb-key" onClick={(event) => press(event, () => onCancel?.())}>
                    {words.cancel}
                  </button>
                  <button
                    ref={confirm}
                    type="button"
                    className="rb-key"
                    data-main={shown === 'heard-yes'}
                    onClick={(event) => press(event, () => onConfirm?.())}
                  >
                    {act}
                  </button>
                </div>
              </div>
              {/* What is being done, then what came of it, in the keys' place. The status line says it. */}
              <div className="rb-outcome" aria-hidden>
                <span className="rb-swap" data-tone="sending" data-on={shown === 'sending'}>
                  <Shimmer on={shown === 'sending'} className="rb-working">
                    {words.sending}
                  </Shimmer>
                </span>
                <span className="rb-swap" data-tone={end} data-on={ended}>
                  {ending}
                </span>
              </div>
            </div>
            <div className="rb-fold rb-hint-fold" data-open={hinted}>
              <div className="rb-fold-in">
                {/* A fail is said by the status line, so here it is only drawn. */}
                <p
                  key={hint}
                  className="rb-hint"
                  data-tone={hint === 'failed' ? 'failed' : undefined}
                  aria-hidden={hint === 'failed'}
                >
                  {hint === 'failed' && (
                    <svg className="rb-fail" viewBox="0 0 18 18">
                      <circle className="rb-fail-disc" cx="9" cy="9" r="8" />
                      <path className="rb-fail-ink" d="M9 4.9v4.7" />
                      <path className="rb-fail-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
                    </svg>
                  )}
                  {hint === 'heard-no' ? words.no : hint === 'failed' ? words.failed : words.yes}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Finished>

      <span ref={status} className="rb-sr" role="status" tabIndex={-1}>
        <span key={turn}>{announce}</span>
      </span>
    </div>
  );
}
