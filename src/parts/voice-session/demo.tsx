'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { VoiceSession, type VoiceLine, type VoicePhase } from './voice-session';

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

/** The made-up voice drawn across the 32 bars of a still picture. */
const shape = (from: number) => Array.from({ length: 32 }, (_, index) => speechLevel(from + index * 0.075));
const AGENT_SHAPE = shape(3.1);
const YOUR_SHAPE = shape(8.4);
/** A still picture of each state that has a voice. A cut-in shows the agent, then the person from bar 18 on. */
const STILL_LEVELS: Record<string, number[]> = {
  listening: YOUR_SHAPE,
  speaking: AGENT_SHAPE,
  interrupted: [...AGENT_SHAPE.slice(0, 18), ...YOUR_SHAPE.slice(18)],
};

const TITLE = 'Billing agent';

const GREETING: VoiceLine = { id: 'greeting', from: 'agent', text: 'Hi, this is Billing. What can I help with?' };
const ASK: VoiceLine = { id: 'ask', from: 'you', text: 'Why was I charged twice this month?' };
const ANSWER: VoiceLine = {
  id: 'answer',
  from: 'agent',
  text: 'I see two charges of €48.00 on the 2nd. The second is a duplicate, so I’ve asked for it back.',
};
const NEXT: VoiceLine = { id: 'next', from: 'you', text: 'And when is my next invoice?' };
const LONG: VoiceLine = {
  id: 'long',
  from: 'agent',
  text: 'On 3 January. It includes the annual plan you moved to last week, which comes to €480.00.',
};
/** Where the person cuts in: after "the annual plan". */
const CUT_AT = LONG.text.indexOf(' you moved');
const CUT_IN: VoiceLine = { id: 'cut-in', from: 'you', text: 'Wait, I never moved to annual.' };
const FIX: VoiceLine = {
  id: 'fix',
  from: 'agent',
  text: 'You’re right, sorry. You’re still on monthly, so nothing changes on 3 January.',
};

/** How fast a person's words land and how fast the agent's letters are typed, in ms. */
const WORD = 300;
const LETTER = 42;
const THINK = 1300;

interface Frame {
  phase: VoicePhase;
  muted: boolean;
  seconds: number;
  line?: VoiceLine;
  previous?: VoiceLine;
}

const START: Frame = { phase: 'listening', muted: false, seconds: 61, previous: GREETING };

const STATES: Record<string, Frame> = {
  listening: { ...START, seconds: 64, line: { ...ASK, said: ASK.text.indexOf(' this') } },
  thinking: { phase: 'thinking', muted: false, seconds: 67, previous: ASK },
  speaking: {
    phase: 'speaking',
    muted: false,
    seconds: 69,
    previous: ASK,
    line: { ...ANSWER, said: ANSWER.text.indexOf(', so') },
  },
  interrupted: {
    phase: 'interrupted',
    muted: false,
    seconds: 92,
    previous: { ...LONG, said: CUT_AT, cut: true },
    line: { ...CUT_IN, said: CUT_IN.text.indexOf(' moved') },
  },
  muted: { phase: 'listening', muted: true, seconds: 81, previous: ANSWER },
  ended: { phase: 'ended', muted: false, seconds: 134, previous: FIX },
};

/** Where each word of a line ends: a person's words land one at a time. */
const wordEnds = (text: string) => [...text.matchAll(/\S+/g)].map((word) => (word.index ?? 0) + word[0].length);
/** Every letter up to a point: the agent's words are typed in step with its voice. */
const letters = (upTo: number) => Array.from({ length: upTo }, (_, index) => index + 1);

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

export function VoiceSessionDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "listening", "thinking", "speaking", "interrupted", "muted", "ended". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "talk" asks and answers, "interrupt" cuts the agent off mid-sentence, "mute" mutes and unmutes. */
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
  // Whether the person is saying something in the script, so their wave moves.
  const talking = useRef(false);
  const microphone = useRef<Microphone | null>(null);
  /** Counts each time the microphone was asked for or closed, so a late answer knows it is late. */
  const asked = useRef(0);
  // The real microphone is used only after the person has pressed Mute and then Unmute themself.
  const mutedByHand = useRef(false);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    talking.current = false;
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

  /** Says a line bit by bit, then does what comes after it. */
  const say = useCallback(
    (line: VoiceLine, stops: number[], every: number, then: () => void) => {
      talking.current = line.from === 'you';
      let index = 0;
      const step = () => {
        if (index >= stops.length) {
          talking.current = false;
          then();
          return;
        }
        // The last step hands in the whole line, with no count: that is when a screen reader reads it.
        put({ ...now.current, line: stops[index] < line.text.length ? { ...line, said: stops[index] } : line });
        index += 1;
        later(every, step);
      };
      step();
    },
    [later, put],
  );

  /** The person asks, the agent thinks, then answers, and it listens again. */
  const exchange = useCallback(
    (ask: VoiceLine, answer: VoiceLine, then?: () => void) => {
      put({ ...now.current, phase: 'listening' });
      say(ask, wordEnds(ask.text), WORD, () => {
        put({ ...now.current, phase: 'thinking', previous: ask, line: undefined });
        later(THINK, () => {
          put({ ...now.current, phase: 'speaking' });
          say(answer, letters(answer.text.length), LETTER, () => {
            put({ ...now.current, phase: 'listening', previous: answer, line: undefined });
            then?.();
          });
        });
      });
    },
    [later, put, say],
  );

  /** The agent gets as far as "the annual plan", the person cuts in, and it puts the answer right. */
  const cutIn = useCallback(() => {
    say(LONG, letters(CUT_AT), LETTER, () => {
      put({
        ...now.current,
        phase: 'interrupted',
        previous: { ...LONG, said: CUT_AT, cut: true },
        line: undefined,
      });
      say(CUT_IN, wordEnds(CUT_IN.text), WORD, () => {
        put({ ...now.current, phase: 'thinking', previous: CUT_IN, line: undefined });
        later(THINK, () => {
          put({ ...now.current, phase: 'speaking' });
          say(FIX, letters(FIX.text.length), LETTER, () =>
            put({ ...now.current, phase: 'listening', previous: FIX, line: undefined }),
          );
        });
      });
    });
  }, [later, put, say]);

  const film = useCallback(
    (name: string, answering = false) => {
      if (name === 'interrupt' && answering) {
        // From a card's still the agent is mid-answer: it finishes, the person asks the next thing and cuts in on that.
        say(ANSWER, letters(ANSWER.text.length).slice(now.current.line?.said ?? 0), LETTER, () => {
          put({ ...now.current, phase: 'listening', previous: ANSWER, line: undefined });
          later(600, () =>
            say(NEXT, wordEnds(NEXT.text), WORD, () => {
              put({ ...now.current, phase: 'thinking', previous: NEXT, line: undefined });
              later(THINK, () => {
                put({ ...now.current, phase: 'speaking' });
                cutIn();
              });
            }),
          );
        });
        return;
      }
      if (name === 'interrupt') {
        put({ phase: 'speaking', muted: false, seconds: 88, previous: NEXT });
        cutIn();
        return;
      }
      if (name === 'mute') {
        put({ ...STATES.muted, muted: false });
        later(1200, () => put({ ...now.current, muted: true }));
        later(3400, () => put({ ...now.current, muted: false }));
        return;
      }
      put(START);
      later(900, () => exchange(ASK, ANSWER));
    },
    [exchange, later, put, say, cutIn],
  );

  useEffect(() => {
    clear();
    mutedByHand.current = false;
    put(first);
    if (state) {
      // A state held on the stage stays alive: while the person is mid-sentence, their voice keeps moving.
      talking.current = state.line?.from === 'you';
      return clear;
    }
    film(auto ?? 'talk', first.phase === 'speaking' && first.line?.id === ANSWER.id);
    return clear;
  }, [first, state, nonce, auto, clear, put, film]);

  // The call time, once a second, for as long as the call is live. A picture stands still.
  const live = frame.phase !== 'ended' && !(state && frozen);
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
    if (microphone.current) return microphone.current.read();
    return talking.current ? speechLevel(seconds + 11) : 0.02 + 0.02 * Math.sin(seconds * 2.3);
  }, []);
  const agentLevel = useCallback(() => speechLevel(performance.now() / 1000), []);

  const mute = (muted: boolean) => {
    put({ ...now.current, muted });
    if (muted) {
      mutedByHand.current = true;
      closeMicrophone();
      return;
    }
    if (mutedByHand.current && !auto) askMicrophone();
  };

  const end = () => {
    clear();
    closeMicrophone();
    put({ ...now.current, phase: 'ended', muted: false, line: undefined });
  };

  const restart = () => {
    clear();
    film('talk');
  };

  return (
    <VoiceSession
      key={shot}
      title={TITLE}
      seconds={frame.seconds}
      phase={frame.phase}
      muted={frame.muted}
      line={frame.line}
      previous={frame.previous}
      level={level}
      agentLevel={agentLevel}
      onMute={mute}
      onEnd={end}
      onRestart={restart}
      still={Boolean(state) && frozen}
      stillLevels={STILL_LEVELS[view]}
    />
  );
}
