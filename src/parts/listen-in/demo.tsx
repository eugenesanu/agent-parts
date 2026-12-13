'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ListenIn, type ListenItem, type ListenState, type Speaker } from './listen-in';

type Line = Extract<ListenItem, { kind: 'line' }>;

const CALLER = 'Maya Lindqvist';
const ABOUT = 'Refund request';

const line = (id: string, from: Speaker, text: string): Line => ({ id, kind: 'line', from, text });

const A1 = line('a1', 'agent', 'Thanks, Maya. I can see two charges for the annual plan on 2\u00a0December.');
const C1 = line('c1', 'caller', 'Yes, I only ever wanted monthly. I want it all back.');
const A2 = line('a2', 'agent', 'I can refund the second charge, €170.00, now.');
const C2 = line('c2', 'caller', 'No, both of them. That’s €340.00, and I need it today.');
const FLAG: ListenItem = { id: 'flag', kind: 'flag', text: 'Asked for €340.00. The agent may refund up to €200.00.' };
const A3 = line('a3', 'agent', 'I understand. Let me see what I can do for you.');
const A4 = line('a4', 'agent', 'Let me bring in my colleague, one moment.');
const Y1 = line('y1', 'you', 'Hi Maya, this is Dana from billing. I’ve approved the full €340.00.');
const Y0 = line('y0', 'you', 'Hi Maya, this is Dana from billing. I’m with you now.');
const C3 = line('c3', 'caller', 'Thank you. That’s all I wanted.');
const A5 = line('a5', 'agent', 'Thanks for waiting, Maya. It will be back on your card in 3 to 5 days.');
const C4 = line('c4', 'caller', 'Great, thanks for sorting it.');
const C5 = line('c5', 'caller', 'Okay, that works. Thank you.');
const A6 = line('a6', 'agent', 'Done. You’ll see €170.00 back in 3 to 5 days.');

/** How fast a person's words land and how fast the agent's letters are typed, in ms, and the rest between lines. */
const WORD = 280;
const LETTER = 40;
const REST = 560;
/** A recording: how long after the flag it takes over, and how long after the caller's thanks it hands back. */
const TAKE_AT = 1400;
const BACK_AT = 1500;
/** The take-over, when the film starts with the flag already up: it lands while the agent is mid-sentence. */
const TAKE_SOON = 1000;

interface Frame {
  state: ListenState;
  seconds: number;
  items: ListenItem[];
  speaking?: Speaker;
  waiting: boolean;
}

const START: Frame = { state: 'agent', seconds: 188, items: [], waiting: false };
/** A line still being said, as a card's still shows it. */
const part = (item: Line, upTo: number): Line => ({ ...item, said: upTo, final: false });
const mark = (id: string, which: 'joined' | 'back' | 'ended', at: number): ListenItem => ({
  id,
  kind: 'mark',
  mark: which,
  at,
});

const STATES: Record<string, Frame> = {
  listening: {
    state: 'agent',
    seconds: 201,
    items: [A1, C1, part(A2, A2.text.indexOf(', now'))],
    speaking: 'agent',
    waiting: false,
  },
  flagged: {
    state: 'agent',
    seconds: 216,
    items: [A1, C1, A2, C2, FLAG, part(A3, A3.text.indexOf(' what'))],
    speaking: 'agent',
    waiting: true,
  },
  yours: {
    state: 'yours',
    seconds: 228,
    items: [A1, C1, A2, C2, FLAG, A3, A4, mark('j', 'joined', 222), part(Y1, Y1.text.indexOf(' I’ve') + 9)],
    speaking: 'you',
    waiting: false,
  },
  back: {
    state: 'agent',
    seconds: 245,
    items: [
      A1,
      C1,
      A2,
      C2,
      FLAG,
      A3,
      A4,
      mark('j', 'joined', 222),
      Y1,
      C3,
      mark('b', 'back', 240),
      part(A5, A5.text.indexOf(' back')),
    ],
    speaking: 'agent',
    waiting: false,
  },
  ended: {
    state: 'ended',
    seconds: 252,
    items: [A3, A4, mark('j', 'joined', 222), Y1, C3, mark('b', 'back', 240), A5, C4, mark('e', 'ended', 252)],
    waiting: false,
  },
};

// Every line said and every hand-over gets its own id, so a second take-over adds to the record instead of rewriting it.
let spoken = 0;
const fresh = (id: string) => `${id}-${(spoken += 1)}`;

/** Where each word of a line ends: a person's words land one at a time. */
const wordEnds = (text: string) => [...text.matchAll(/\S+/g)].map((word) => (word.index ?? 0) + word[0].length);
/** Every letter: the agent's words are typed in step with its voice. */
const letters = (text: string) => Array.from({ length: text.length }, (_, index) => index + 1);

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (t: number) => {
  const whole = Math.floor(t);
  const step = t - whole;
  const ease = step * step * (3 - 2 * step);
  return hash(whole) * (1 - ease) + hash(whole + 1) * ease;
};

/** A made-up voice, from 0 to 1: syllables, louder and softer words, and short pauses. */
function speechLevel(seconds: number) {
  const syllable = Math.abs(Math.sin(seconds * 8.6 + noise(seconds * 2) * 3)) ** 0.6;
  const phrase = 0.35 + 0.65 * noise(seconds * 1.6 + 7);
  const pause = noise(seconds * 0.9 + 3) < 0.22 ? 0.12 : 1;
  return Math.min(1, 0.06 + 0.9 * syllable * phrase * pause);
}

/** The real microphone, read as a level from 0 to 1. Null when there is none or the person said no. */
async function openMicrophone() {
  let stream: MediaStream | undefined;
  let context: AudioContext | undefined;
  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    context?.close().catch(() => {});
  };
  try {
    if (!navigator.mediaDevices?.getUserMedia) return null;
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    let smooth = 0;
    return {
      read() {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const sample of data) sum += sample * sample;
        const loud = Math.min(1, Math.sqrt(sum / data.length) * 6);
        smooth = smooth * 0.55 + loud * 0.45;
        return smooth;
      },
      close,
    };
  } catch {
    // Opened but not readable: it must not stay on.
    close();
    return null;
  }
}

type Microphone = NonNullable<Awaited<ReturnType<typeof openMicrophone>>>;

export function ListenInDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "listening", "flagged", "yours", "back", "ended". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "take" takes over once the flag shows and hands back after; "quiet" has no flag and ends on its own. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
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
  const microphone = useRef<Microphone | null>(null);
  /** Counts each time the microphone was asked for or closed, so a late answer knows it is late. */
  const asked = useRef(0);
  // What a press asked for, kept until whoever is talking ends their sentence.
  const after = useRef<(() => void) | null>(null);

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

  const closeMicrophone = useCallback(() => {
    asked.current += 1;
    microphone.current?.close();
    microphone.current = null;
  }, []);

  /** Asks for the microphone. The browser may answer long after the person has moved on: then it is closed at once. */
  const askMicrophone = useCallback(() => {
    closeMicrophone();
    const ask = asked.current;
    openMicrophone().then((opened) => {
      if (ask === asked.current) microphone.current = opened;
      else opened?.close();
    });
  }, [closeMicrophone]);

  /** Adds an item to the transcript, or rewrites the one with its id. */
  const write = useCallback(
    (item: ListenItem, extra: Partial<Frame> = {}) => {
      const items = now.current.items;
      const at = items.findIndex((old) => old.id === item.id);
      put({
        ...now.current,
        ...extra,
        items: at < 0 ? [...items, item] : items.map((old, index) => (index === at ? item : old)),
      });
    },
    [put],
  );

  /**
   * Says a line bit by bit, then rests a moment and does what comes after it. `going` goes on with a line already under
   * way, as a card's still shows it, from where it stands and under its own id.
   */
  const say = useCallback(
    (said: Line, then: () => void, going = false) => {
      const item: Line = going
        ? { id: said.id, kind: 'line', from: said.from, text: said.text }
        : { ...said, id: fresh(said.id) };
      const stops = item.from === 'agent' ? letters(item.text) : wordEnds(item.text);
      const every = item.from === 'agent' ? LETTER : WORD;
      let index = going ? stops.filter((stop) => stop <= (said.said ?? 0)).length : 0;
      if (!going) write({ ...item, said: 0, final: false }, { speaking: item.from });
      const step = () => {
        if (index >= stops.length) {
          write(item);
          const next = after.current ?? then;
          after.current = null;
          later(REST, next);
          return;
        }
        write({ ...item, said: stops[index], final: false });
        index += 1;
        later(every, step);
      };
      later(every, step);
    },
    [later, write],
  );

  /** Says each line in turn, then does what comes after them. */
  const sayAll = useCallback(
    (lines: Line[], then: () => void = () => {}) => {
      const next = (index: number) => (index < lines.length ? say(lines[index], () => next(index + 1)) : then());
      next(0);
    },
    [say],
  );

  /** A press never cuts anyone off: whoever is talking ends their sentence, then the call does what was asked. */
  const whenFree = useCallback(
    (run: () => void) => {
      if (now.current.items.some((item) => item.kind === 'line' && item.final === false)) {
        after.current = run;
        return;
      }
      clear();
      run();
    },
    [clear],
  );

  const end = useCallback(() => {
    write(mark(fresh('e'), 'ended', now.current.seconds), { state: 'ended', speaking: undefined, waiting: false });
    closeMicrophone();
  }, [closeMicrophone, write]);

  const handBack = useCallback(() => {
    if (now.current.state !== 'yours') return;
    put({ ...now.current, state: 'agent' });
    closeMicrophone();
    whenFree(() => {
      write(mark(fresh('b'), 'back', now.current.seconds));
      later(REST, () => sayAll([A5, C4], end));
    });
  }, [closeMicrophone, end, later, put, sayAll, whenFree, write]);

  const take = useCallback(
    (byHand: boolean) => {
      if (now.current.state !== 'agent') return;
      const flagged = now.current.items.some((item) => item.kind === 'flag');
      // The key answers at once. The agent ends its sentence and tells the caller a colleague is coming, so they never
      // hear silence, then you are on.
      put({ ...now.current, state: 'yours', waiting: false });
      if (byHand && !auto) askMicrophone();
      whenFree(() =>
        sayAll([A4], () => {
          write(mark(fresh('j'), 'joined', now.current.seconds));
          later(REST, () =>
            sayAll([flagged ? Y1 : Y0, C3], () => {
              put({ ...now.current, speaking: undefined });
              if (auto === 'take') later(BACK_AT, handBack);
            }),
          );
        }),
      );
    },
    [askMicrophone, auto, handBack, later, put, sayAll, whenFree, write],
  );

  useEffect(() => {
    clear();
    after.current = null;
    put(first);
    if (state) return clear;
    // A card's still may hold the flag already, the agent mid-sentence: it goes on with it, and the take-over lands.
    const going = first.items.find((item): item is Line => item.kind === 'line' && item.final === false);
    if (going && first.waiting) {
      say(going, () => put({ ...now.current, speaking: undefined }), true);
      if (auto === 'take') later(TAKE_SOON, () => take(false));
      return clear;
    }
    if (auto === 'quiet') {
      later(600, () => sayAll([A1, C1, A2, C5, A6], () => later(REST, end)));
      return clear;
    }
    later(600, () =>
      sayAll([A1, C1, A2, C2], () => {
        write(FLAG, { waiting: true });
        // The agent keeps the caller company while it waits for a person.
        later(REST, () =>
          sayAll([A3], () => {
            put({ ...now.current, speaking: undefined });
            if (auto === 'take') later(TAKE_AT, () => take(false));
          }),
        );
      }),
    );
    return clear;
  }, [first, state, nonce, auto, clear, end, later, put, say, sayAll, take, write]);

  // The call time, once a second, for as long as the call is live. A picture stands still.
  const live = frame.state !== 'ended' && !(state && frozen);
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => put({ ...now.current, seconds: now.current.seconds + 1 }), 1000);
    return () => window.clearInterval(timer);
  }, [live, put]);

  // Another state, a replay, a film, another page or a page put away: the microphone never outlives the moment it was
  // opened in.
  useEffect(() => {
    window.addEventListener('pagehide', closeMicrophone);
    return () => {
      window.removeEventListener('pagehide', closeMicrophone);
      closeMicrophone();
    };
  }, [first, state, nonce, auto, closeMicrophone]);

  const level = useCallback(() => {
    const seconds = performance.now() / 1000;
    const speaking = now.current.speaking;
    if (speaking === 'you' && microphone.current) return microphone.current.read();
    return speechLevel(seconds + (speaking === 'agent' ? 0 : speaking === 'you' ? 23 : 11));
  }, []);

  return (
    <ListenIn
      key={shot}
      caller={CALLER}
      about={ABOUT}
      seconds={frame.seconds}
      state={frame.state}
      items={frame.items}
      speaking={frame.speaking}
      waiting={frame.waiting}
      level={level}
      onTake={() => take(true)}
      onHandBack={handBack}
      still={Boolean(state) && frozen}
    />
  );
}
