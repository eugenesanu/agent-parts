'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { VoiceNote, type VoiceNoteLook, type VoiceWord } from './voice-note';

import './demo.css';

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

/** A made-up voice, from 0 to 1: syllables, louder and softer words, and short pauses. */
function speechLevel(seconds: number) {
  const syllable = Math.abs(Math.sin(seconds * 8.6 + noise(seconds * 2) * 3)) ** 0.6;
  const phrase = 0.35 + 0.65 * noise(seconds * 1.6 + 7);
  const pause = noise(seconds * 0.9 + 3) < 0.22 ? 0.12 : 1;
  return Math.min(1, 0.06 + 0.9 * syllable * phrase * pause);
}

/** 1:12 of audio. */
const DURATION = 72;

/** The recording drawn as 40 bars: the loudest moment of each stretch of it. */
const PEAKS = Array.from({ length: 40 }, (_, index) => {
  let most = 0;
  for (let step = 0; step < 6; step++) most = Math.max(most, speechLevel((index + step / 6) * (DURATION / 40)));
  return Math.max(0.1, most);
});

const SCRIPT =
  'Here is your summary for today. The Lisbon invoice for €4,800 is due on Friday, and I have drafted the reminder. ' +
  'Maya moved your call with the design team to Thursday at 10. ' +
  'The new pricing page went live this morning, and sign-ups are up 12% since. ' +
  'Most of them came from the newsletter you sent on Tuesday. Two smaller things can wait until you are back. ' +
  'Nordlicht sent their contract renewal, and Sam asked about the launch date. I have not answered either of them. ' +
  'Your calendar for tomorrow is light: two calls, both after lunch. Nothing else needs you today. Drive safe.';

/** Each word and when it is said: longer words take longer, and a sentence ends on a breath. */
const WORDS: VoiceWord[] = (() => {
  const texts = SCRIPT.split(' ');
  const weights = texts.map(
    (text) => 0.25 + 0.06 * text.length + (/[.?!]$/.test(text) ? 0.6 : /[,:]$/.test(text) ? 0.25 : 0),
  );
  const sum = weights.reduce((total, weight) => total + weight, 0);
  let at = 0.4;
  return texts.map((text, index) => {
    const word = { text, at: Math.round(at * 100) / 100 };
    at += (weights[index]! / sum) * (DURATION - 1.6);
    return word;
  });
})();

const TITLE = 'Today’s summary';
/** How loud a still picture's voice is. */
const STILL_LEVEL = 0.62;
/** The clock of the made-up playback moves this often, in ms. */
const TICK = 100;
/** The film's drag: this many moves, one a frame or so apart, so it glides like a hand rather than stepping. */
const DRAG_STEPS = 30;
const DRAG_EVERY = 16;

interface Frame {
  time: number;
  playing: boolean;
  speed: number;
  closed: boolean;
  scrubbing: boolean;
}

const START: Frame = { time: 0, playing: false, speed: 1, closed: false, scrubbing: false };

const STATES: Record<string, Frame> = {
  paused: START,
  playing: { ...START, time: 18, playing: true },
  scrubbing: { ...START, time: 41, playing: true, scrubbing: true },
  fast: { ...START, time: 30, playing: true, speed: 1.5 },
  ended: { ...START, time: DURATION },
  closed: { ...START, time: 24, closed: true },
};

const LOOKS: VoiceNoteLook[] = ['orb', 'wave', 'pill', 'chat'];

export function VoiceNoteDemo({
  view,
  nonce,
  auto,
  frozen = false,
  variant,
  from,
}: {
  /** "play", or one state: "paused", "playing", "scrubbing", "fast", "ended", "closed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "play" plays, scrubs ahead once and speeds up; "close" plays a moment, then closes it. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. */
  frozen?: boolean;
  /** "chat", "pill", "wave" or "orb". */
  variant?: string;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const look = LOOKS.find((name) => name === variant) ?? 'chat';
  const folds = look === 'chat' || look === 'pill';
  // The cards have no close key: closed, they show the end.
  const frameOf = (id: string | undefined) => {
    const frame = id ? STATES[id] : undefined;
    return frame?.closed && !folds ? STATES.ended : frame;
  };
  const state = frameOf(view) ?? null;
  const first = state ?? frameOf(from) ?? START;
  const still = Boolean(state) && frozen;

  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const filmAt = useRef(0);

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

  const play = useCallback(() => {
    const at = now.current.time >= DURATION ? 0 : now.current.time;
    // A drag the film was making is over: a pause cancels the timer that would have let go of it.
    put({ ...now.current, time: at, playing: true, closed: false, scrubbing: false });
  }, [put]);

  /** A drag along the line: held, gliding ahead to a later time, then let go. */
  const scrubTo = useCallback(
    (to: number) => {
      const start = now.current.time;
      put({ ...now.current, scrubbing: true });
      for (let step = 1; step <= DRAG_STEPS; step++) {
        const ease = 1 - (1 - step / DRAG_STEPS) ** 3;
        later(140 + step * DRAG_EVERY, () => put({ ...now.current, time: start + (to - start) * ease }));
      }
      later(140 + DRAG_STEPS * DRAG_EVERY + 220, () => put({ ...now.current, scrubbing: false }));
    },
    [later, put],
  );

  const film = useCallback(
    (name: string) => {
      filmAt.current = performance.now();
      const go = now.current.playing ? 0 : 700;
      if (!now.current.playing) later(go, play);
      if (name === 'close') {
        later(go + 2400, () => put({ ...now.current, playing: false, closed: folds }));
        return;
      }
      later(go + 2600, () => scrubTo(Math.min(DURATION - 6, now.current.time + 18)));
      later(go + 5200, () => put({ ...now.current, speed: 1.5 }));
    },
    [folds, later, play, put, scrubTo],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    film(auto ?? 'play');
    return clear;
  }, [first, state, nonce, auto, clear, put, film]);

  // The made-up playback: the clock moves at the speed picked, and stops at the end.
  const live = frame.playing && !frame.scrubbing && !still;
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      const next = now.current.time + (TICK / 1000) * now.current.speed;
      put(next >= DURATION ? { ...now.current, time: DURATION, playing: false } : { ...now.current, time: next });
    }, TICK);
    return () => window.clearInterval(timer);
  }, [live, put]);

  // A picture's voice holds one loudness. A film that picks up from it eases from there into the voice.
  const level = useCallback(() => {
    if (still) return STILL_LEVEL;
    const voice = speechLevel(now.current.time + (performance.now() % 1000) / 1000);
    const since = (performance.now() - filmAt.current) / 600;
    return since < 1 ? STILL_LEVEL + (voice - STILL_LEVEL) * Math.max(0, since) : voice;
  }, [still]);

  const note = (
    <VoiceNote
      key={shot}
      look={look}
      peaks={PEAKS}
      duration={DURATION}
      time={frame.time}
      playing={frame.playing}
      speed={frame.speed}
      level={level}
      transcript={WORDS}
      title={TITLE}
      closed={frame.closed}
      scrubbing={frame.scrubbing}
      still={still}
      onPlay={() => {
        clear();
        play();
      }}
      onPause={() => {
        clear();
        put({ ...now.current, playing: false, scrubbing: false });
      }}
      onSeek={(seconds) => {
        clear();
        put({ ...now.current, time: seconds, scrubbing: false });
      }}
      onSpeed={(speed) => put({ ...now.current, speed })}
      onClose={() => {
        clear();
        put({ ...now.current, playing: false, closed: true, scrubbing: false });
      }}
    />
  );

  if (look !== 'chat') return <div className="vnd">{note}</div>;
  return (
    <div className="vnd vnd-thread">
      <p className="vnd-you">Can you read me the summary while I drive?</p>
      <p className="vnd-agent">Here it is, 1 minute 12.</p>
      {note}
    </div>
  );
}
