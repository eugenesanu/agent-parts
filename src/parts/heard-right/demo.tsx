'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { HeardRight, type HeardBars, type HeardPart, type HeardState } from './heard-right';

import './demo.css';

/** What it heard: its best guesses, with the two words it is not sure of. The person said 15, and Lumen. */
const HEARD: HeardPart[] = [
  'Book a table for ',
  {
    id: 'count',
    text: '50',
    other: '15',
    ms: 1100,
    wave: [0.06, 0.14, 0.38, 0.72, 0.9, 0.84, 0.56, 0.3, 0.18, 0.42, 0.76, 0.62, 0.36, 0.2, 0.1, 0.16, 0.08, 0.05],
  },
  ' at ',
  {
    id: 'place',
    text: 'Lumin',
    other: 'Lumen',
    ms: 1100,
    wave: [0.05, 0.1, 0.24, 0.5, 0.68, 0.58, 0.4, 0.46, 0.7, 0.88, 0.74, 0.5, 0.3, 0.22, 0.14, 0.08, 0.05, 0.04],
  },
  ' on Friday at 8',
];
const SETTLED = { count: '15', place: 'Lumen' };
const ASK = 'Before I book, check the words I wasn’t sure of.';
const OUTCOME = 'Booked: a table for 15 at Lumen, Friday at 20:00.';
const WORDS = { act: 'Book it' };

/** When each word lands while it hears, in ms from the start: the gaps are where the person paused. */
const LANDS = [500, 700, 860, 1080, 1420, 1760, 1940, 2380, 2560, 2980, 3160];
const WORD_COUNT = LANDS.length;
/** When it stops hearing, after the last word. */
const HEARD_AT = LANDS[WORD_COUNT - 1] + 700;

/** A recording: how long the agent's line takes to type and its key to open, then the presses. */
const READY = 1500;
const BEAT = 1200;
/** The first press, when the film starts with the line already out and the words waiting. */
const CHECK_AT = 900;

/** Typing speed of the agent's lines: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;

/** The voice so far, one level per bar: the wave drawn as it stands, for a still picture and for reduced motion. */
const SO_FAR = [
  0.1, 0.18, 0.42, 0.66, 0.5, 0.3, 0.12, 0.08, 0.36, 0.74, 0.92, 0.58, 0.34, 0.5, 0.82, 0.62, 0.28, 0.1, 0.06, 0.2,
  0.48, 0.7, 0.44, 0.16,
];

/** A calm, made-up voice: syllables inside phrases, with short rests between them. */
function madeUpVoice() {
  const s = performance.now() / 1000;
  const phrase = Math.max(0, Math.sin(s * 1.9 + 0.5));
  const syllable = Math.abs(Math.sin(s * 10.7) * Math.sin(s * 3.3 + 0.6));
  return Math.min(1, 0.05 + 0.9 * phrase * (0.3 + 0.7 * syllable) * (0.88 + 0.12 * Math.random()));
}

/** One of the agent's lines, typed out. The words still to come hold their room, so no line jumps as it fills. */
function Typed({
  text,
  instant,
  onDone,
  className = '',
}: {
  text: string;
  instant: boolean;
  onDone?: () => void;
  className?: string;
}) {
  const [shown, setShown] = useState(instant ? text.length : 0);
  const done = shown >= text.length;

  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  useEffect(() => {
    if (done) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(text.length);
      return;
    }
    const timer = window.setInterval(() => setShown((count) => Math.min(text.length, count + TYPE_CHARS)), TYPE_MS);
    return () => window.clearInterval(timer);
  }, [text, done]);

  return (
    <p className={`hrd-say ${className}`}>
      {text.slice(0, shown)}
      <span className="hrd-untyped" aria-hidden>
        {text.slice(shown)}
      </span>
    </p>
  );
}

interface Frame {
  state: HeardState;
  /** How many words have landed. */
  landed: number;
  /** Seconds spoken. */
  seconds: number;
  answers: Record<string, string>;
  open?: string;
}

const START: Frame = { state: 'hearing', landed: 0, seconds: 0, answers: {} };
const CHECKING: Frame = { state: 'checking', landed: WORD_COUNT, seconds: 3, answers: {} };

const STATES: Record<string, Frame> = {
  hearing: { state: 'hearing', landed: 6, seconds: 2, answers: {} },
  unsure: CHECKING,
  open: { ...CHECKING, open: 'count' },
  settled: { ...CHECKING, answers: SETTLED },
  done: { ...CHECKING, state: 'done', answers: SETTLED },
};

/** The first `count` words of what it heard, as the speech-to-text would hand them over so far. */
function heardSoFar(count: number): HeardPart[] {
  const out: HeardPart[] = [];
  let left = count;
  for (const part of HEARD) {
    if (left <= 0) break;
    if (typeof part !== 'string') {
      out.push(part);
      left -= 1;
      continue;
    }
    const words = part.match(/\s*\S+\s*/g) ?? [];
    out.push(words.slice(0, left).join(''));
    left -= Math.min(left, words.length);
  }
  return out;
}

const clock = (seconds: number) => `0:${String(seconds).padStart(2, '0')}`;

export function HeardRightDemo({
  view,
  nonce,
  auto,
  frozen = false,
  variant,
  from,
}: {
  /** "play", or one state: "hearing", "unsure", "open", "settled", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "fix" settles both words and books by itself; "early" presses Book it first. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** Where the voice is drawn: "under" the bubble, or "inside" it. */
  variant?: string;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const bars: HeardBars = variant === 'inside' ? 'inside' : 'under';
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view or staging starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${bars}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  // Whether the agent's line asking for the check is out: the key waits for it.
  const [asked, setAsked] = useState(false);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
    setAsked(false);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** Presses what a person would press: a word by its id, a reading in the open card by its words, or the key. */
  const press = useCallback((selector: string, text?: string) => {
    const found = Array.from(stage.current?.querySelectorAll<HTMLButtonElement>(selector) ?? []).find(
      (button) => text === undefined || button.textContent === text,
    );
    found?.click();
  }, []);

  /** The person's voice: talking until the last word is in, quiet after. */
  const level = useCallback(() => (now.current.landed < WORD_COUNT ? madeUpVoice() : 0), []);
  const onAsked = useCallback(() => setAsked(true), []);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    // A card's still may already have heard it all: then the film goes straight to the checking.
    const heard = first.state !== 'hearing';
    if (!heard) {
      LANDS.forEach((at, index) => later(at, () => put({ ...now.current, landed: index + 1 })));
      for (let second = 1; second * 1000 < HEARD_AT; second++)
        later(second * 1000, () => put({ ...now.current, seconds: second }));
      later(HEARD_AT, () => put({ ...now.current, state: 'checking' }));
    }
    if (auto === 'fix' || auto === 'early') {
      let at = heard ? CHECK_AT : HEARD_AT + READY + BEAT;
      const step = (run: () => void, gap = BEAT) => {
        later(at, run);
        at += gap;
      };
      if (auto === 'early') step(() => press('.hr-key'), 900);
      else step(() => press('.hr-word[data-id="count"]'), 700);
      step(() => press('.hr-play'), 1500);
      step(() => press('.hr-pick', '15'), 1000);
      step(() => press('.hr-word[data-id="place"]'), 1000);
      step(() => press('.hr-pick', 'Lumen'), 1300);
      step(() => press('.hr-key'));
    }
    return clear;
  }, [first, state, bars, nonce, auto, clear, later, put, press]);

  const still = Boolean(state) && frozen;
  // A picture, and a gallery card's film that picks up from one, have the agent's line already out.
  const lineOut = still || (Boolean(from) && first.state !== 'hearing') || frame.state === 'done';
  const done = frame.state === 'done';

  return (
    <div ref={stage} className="hrd">
      <HeardRight
        key={shot}
        parts={heardSoFar(frame.landed)}
        state={frame.state}
        duration={clock(frame.seconds)}
        level={level}
        wave={SO_FAR}
        bars={bars}
        answers={frame.answers}
        onAnswer={(id, value) => put({ ...now.current, answers: { ...now.current.answers, [id]: value } })}
        onAct={() => put({ ...now.current, state: 'done' })}
        onReplay={() => {}}
        holdKeys={!lineOut && !asked}
        defaultOpen={frame.open}
        still={still}
        words={WORDS}
      >
        {frame.state !== 'hearing' && <Typed text={ASK} instant={lineOut} onDone={onAsked} />}
      </HeardRight>
      {done && <Typed className="hrd-outcome" text={OUTCOME} instant={still} />}
      {/* The app announces what it did: the part goes quiet once it acts. */}
      <span className="hrd-sr" role="status">
        {done ? OUTCOME : ''}
      </span>
    </div>
  );
}
