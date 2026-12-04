'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';

import './read-back.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * reading: the agent says the action aloud. listening: it has said it in full and waits.
 * heard-yes: the person said yes aloud, and the send still waits for a tap. heard-no: they said no, or wait.
 * sent, cancelled: a tap settled it.
 */
export type ReadBackState = 'reading' | 'listening' | 'heard-yes' | 'heard-no' | 'sent' | 'cancelled';

export interface ReadBackFact {
  label: string;
  /** Shown as given: the app formats money, so the part never guesses a locale. */
  value: string;
  /** The words in `line` that name this fact, when they differ from the value. The value lands as they are said. */
  said?: string;
}

export interface ReadBackProps {
  /** The action in full, as the agent says it aloud: "I’m about to send €2,400.00 to Halden Freight…". */
  line: string;
  /** What the action is made of, in the order the line names them. */
  facts: ReadBackFact[];
  /** The key that does it, naming what it does: "Send €2,400.00". */
  act: string;
  state: ReadBackState;
  /** What the person said aloud in answer. Hand in more as the words come: each new word lands on its own. */
  heard?: string;
  /** True while the person is speaking. */
  talking?: boolean;
  /** The person's voice now, 0 to 1, read on every frame while they talk. Without it the wave runs a made-up curve. */
  level?: () => number;
  /** The agent's voice now, 0 to 1, read on every frame while it speaks. */
  agentLevel?: () => number;
  /** When it was done, as the app writes it: "14:32". */
  when?: string;
  /** Called once the agent has said the line in full the first time. */
  onRead?: () => void;
  /** Called by "Say it again": play the line again. The part types it again in step. */
  onReplay?: () => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  /** For a still picture of `reading`: how many characters of the line have been said. */
  stillAt?: number;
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
  cancel: 'Don’t send',
  facts: 'What it will do',
  /** Under the keys once a voice yes is heard: why nothing happened yet. */
  yes: 'Voice never sends money on its own. Tap to send.',
  /** Under the keys once a voice no is heard. */
  no: 'Holding it. Nothing goes until you tap Send.',
  sent: (when?: string) => (when ? `Sent at ${when}` : 'Sent'),
  cancelled: 'Nothing was sent.',
  /** Read once by screen readers on each change. */
  saidYes: 'Heard yes. Tap Send to confirm.',
  saidNo: 'Heard no. Nothing was sent.',
};

/** The wave in the live row: bars 3px wide, 3px apart, from a 3px dot to the strip's height. */
const BARS = 14;
const STRIP = 16;
const DOT = 3;
/** How often a new bar comes in at the right, in ms. */
const STEP = 70;
/** The wave drawn once, for a still picture and for reduced motion. */
const SHAPE = [0.12, 0.3, 0.62, 0.84, 0.56, 0.28, 0.14, 0.4, 0.76, 0.94, 0.6, 0.34, 0.18, 0.08];
/** The agent's pace: one character a beat, and a rest after a comma or the end of a sentence, in ms. */
const CHAR_MS = 32;
const COMMA_MS = 170;
const STOP_MS = 300;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const scaleOf = (level: number) => (DOT + (STRIP - DOT) * clamp(level)) / STRIP;

/** A calm, made-up voice: syllables inside phrases, with short rests between them. */
const madeUp = (ms: number) => {
  const s = ms / 1000;
  const phrase = Math.max(0, Math.sin(s * 1.9 + 0.5));
  const syllable = Math.abs(Math.sin(s * 10.7) * Math.sin(s * 3.3 + 0.6));
  return clamp(0.05 + 0.9 * phrase * (0.3 + 0.7 * syllable) * (0.88 + 0.12 * Math.random()));
};

type Voice = 'agent' | 'you';

/**
 * Who has the floor, as a wave scrolling from right to left: the agent's in grey, the person's in white. Silence is a
 * row of dots. Moved by transform, never by a render.
 */
function Wave({ voice, live, read, still }: { voice: Voice; live: boolean; read: () => number; still: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const reader = useRef(read);
  useEffect(() => {
    reader.current = read;
  });

  useEffect(() => {
    const bars = box.current ? (Array.from(box.current.children) as HTMLElement[]) : [];
    const draw = (levels: number[]) =>
      levels.forEach((value, index) => {
        if (bars[index]) bars[index].style.transform = `scaleY(${scaleOf(value)})`;
      });
    if (still || reducedMotion()) {
      draw(live ? SHAPE : Array(BARS).fill(0));
      return;
    }
    // Carry on from where the bars stand, so a change of voice never wipes the wave.
    const levels = bars.map((bar) => {
      const scale = Number(bar.style.transform.match(/scaleY\(([\d.]+)\)/)?.[1] ?? DOT / STRIP);
      return clamp((scale * STRIP - DOT) / (STRIP - DOT));
    });
    let last = 0;
    let peak = 0;
    let quiet = 0;
    let frame = 0;
    const tick = (time: number) => {
      peak = Math.max(peak, live ? reader.current() : 0);
      if (time - last >= STEP) {
        levels.shift();
        levels.push(peak);
        draw(levels);
        quiet = peak < 0.01 ? quiet + 1 : 0;
        peak = 0;
        last = time;
      }
      // Once silence has scrolled all the way across, the dots stand still and the loop rests.
      if (!live && quiet > BARS) return;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still]);

  return (
    <span ref={box} className="rb-wave" data-voice={voice} aria-hidden>
      {Array.from({ length: BARS }, (_, index) => (
        <span key={index} />
      ))}
    </span>
  );
}

/** How long the agent rests after a character before the next, so the typing keeps the pace of speech. */
/** Punctuation inside a figure ("€2,400.00") is not a pause: only one before a space or the end is. */
const restAfter = (char: string, next = ' ') =>
  next.trim() ? CHAR_MS : char === ',' ? COMMA_MS : char === '.' || char === '?' ? STOP_MS : CHAR_MS;

/** The words a string holds, each with the room after it, so a word can land on its own. */
const tokens = (text: string) => text.match(/\s*\S+\s*/g) ?? [];

/**
 * Before an agent does something that cannot be taken back, it says the action aloud in full, and the facts fill in
 * as it names them. The person may answer by voice, but a voice yes never acts alone: the send waits for a tap.
 */
export function ReadBack({
  line,
  facts,
  act,
  state,
  heard = '',
  talking = false,
  level,
  agentLevel,
  when,
  onRead,
  onReplay,
  onConfirm,
  onCancel,
  stillAt,
  still = false,
  words: ownWords,
}: ReadBackProps) {
  const words = { ...WORDS, ...ownWords };
  const reading = state === 'reading';
  const decided = state === 'sent' || state === 'cancelled';
  const answered = state === 'heard-yes' || state === 'heard-no';

  // How much of the line has been said in this telling, and the most ever said: a fact once named keeps its value.
  const start = reading ? (still ? Math.min(stillAt ?? line.length, line.length) : 0) : line.length;
  const [said, setSaid] = useState(start);
  const [reached, setReached] = useState(start);
  const [turn, setTurn] = useState(0);
  const speaking = said < line.length;
  if (said > reached) setReached(said);

  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  });
  // The agent's voice drops between phrases, so the wave rests where the words do.
  const resting = useRef(false);
  const told = useRef(!reading || still);

  useEffect(() => {
    if (still) return;
    if (said >= line.length) {
      resting.current = false;
      if (!told.current) {
        told.current = true;
        read.current?.();
      }
      return;
    }
    if (reducedMotion()) {
      setSaid(line.length);
      return;
    }
    const rest = said > 0 ? restAfter(line[said - 1], line[said]) : 180;
    resting.current = rest > CHAR_MS;
    const timer = window.setTimeout(() => setSaid((count) => Math.min(line.length, count + 1)), rest);
    return () => window.clearTimeout(timer);
  }, [said, line, still, turn]);

  const again = () => {
    setTurn((count) => count + 1);
    setSaid(0);
    onReplay?.();
  };

  const voice: Voice = speaking ? 'agent' : 'you';
  const live = speaking || (talking && !decided);
  const started = useRef(0);
  useEffect(() => {
    started.current = performance.now();
  }, []);
  const readLevel = () => {
    const made = () => madeUp(performance.now() - started.current);
    if (voice === 'agent') return resting.current ? 0.02 : agentLevel ? agentLevel() : made();
    return level ? level() : made();
  };

  // Where each fact is named in the line: its value lands once the agent has said that far.
  const lower = line.toLowerCase();
  const landsAt = facts.map(({ value, said: named }) => {
    const phrase = (named ?? value).toLowerCase();
    const at = lower.indexOf(phrase);
    return at < 0 ? line.length : at + phrase.length;
  });

  const keys = useRef<HTMLDivElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  // The keys give way once it is settled. A keyboard user who pressed one lands on the line that says what was done.
  useLayoutEffect(() => {
    if (decided && keys.current?.contains(document.activeElement)) outcome.current?.focus({ preventScroll: true });
  }, [decided]);

  const caption = speaking ? (
    <span key={`speak-${turn}`} className="rb-caption-in">
      {words.reading}
    </span>
  ) : heard ? (
    <span key="heard" className="rb-caption-in rb-heard">
      {words.open}
      {tokens(heard).map((token, index) => (
        <span key={index} className="rb-w">
          {token}
        </span>
      ))}
      {words.close}
    </span>
  ) : (
    <span key="listen" className="rb-caption-in">
      {words.listening}
    </span>
  );

  const status = decided
    ? state === 'sent'
      ? words.sent(when)
      : words.cancelled
    : state === 'heard-yes'
      ? words.saidYes
      : state === 'heard-no'
        ? words.saidNo
        : reading || turn > 0
          ? line
          : '';

  const picked = state === 'sent' ? 'send' : state === 'cancelled' ? 'cancel' : undefined;

  return (
    <div className="rb" data-state={state} data-still={still}>
      {/* The agent's words, typed in step with its voice. The words still to come hold their room, so nothing jumps. */}
      <p className="rb-line" aria-hidden={speaking}>
        {line.slice(0, said)}
        {speaking && said > 0 && <span className="rb-caret" />}
        <span className="rb-unsaid">{line.slice(said)}</span>
      </p>

      <dl className="rb-facts" aria-label={words.facts}>
        {facts.map((fact, index) => (
          <div key={fact.label} className="rb-fact">
            <dt>{fact.label}</dt>
            <dd data-said={reached >= landsAt[index]}>{fact.value}</dd>
          </div>
        ))}
      </dl>

      {/* Who has the floor: the agent reading it back, or the person, and what they said. */}
      <div className="rb-live">
        <Wave voice={voice} live={live} read={readLevel} still={still} />
        <span className="rb-caption">{caption}</span>
        <button
          type="button"
          className="rb-icon"
          aria-label={words.again}
          data-tip={words.again}
          data-gone={decided}
          inert={decided}
          onClick={again}
        >
          <Volume2 />
        </button>
      </div>

      {/* Nothing to press until the action has been said in full. */}
      <div className="rb-fold" data-open={!reading} inert={reading}>
        <div className="rb-fold-in">
          <div className="rb-act">
            {/* Two answers at the same weight. A voice yes lights Send, and still only a tap sends. */}
            <div ref={keys} className="rb-keys" data-picked={picked} inert={decided}>
              <button type="button" className="rb-key" data-lost={picked === 'send'} onClick={onCancel}>
                {words.cancel}
              </button>
              <button
                type="button"
                className="rb-key"
                data-main={state === 'heard-yes' || picked === 'send'}
                data-lost={picked === 'cancel'}
                onClick={onConfirm}
              >
                {act}
              </button>
            </div>
            <div ref={outcome} className="rb-outcome" data-shown={decided} data-tone={picked} tabIndex={-1}>
              {state === 'sent' && (
                <svg viewBox="0 0 18 18" aria-hidden>
                  <path className="rb-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
                </svg>
              )}
              {decided && <span>{state === 'sent' ? words.sent(when) : words.cancelled}</span>}
            </div>
          </div>
          <div className="rb-fold rb-hint-fold" data-open={answered}>
            <div className="rb-fold-in">
              <p key={state} className="rb-hint">
                {state === 'heard-no' ? words.no : words.yes}
              </p>
            </div>
          </div>
        </div>
      </div>

      <span className="rb-sr" role="status">
        {status}
      </span>
    </div>
  );
}
