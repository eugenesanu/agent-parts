'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { TalkToType, type Listening } from './talk-to-type';

import './demo.css';

const OPENING = 'Your call with Anna is on Wednesday at 15:00.';
/** What each press of the mic hears, word by word. The first one mishears “four”. */
const TAKES = [
  ['Move', 'my', 'call', 'with', 'Anna', 'to', 'Thursday', 'at', 'for'],
  ['and', 'tell', 'her', 'it', 'moved'],
];
/** A word speech first got wrong while it was still guessing: take, word, and the wrong guess. */
const MISHEARD = { take: 0, word: 2, as: 'Paul' };
const HEARD = TAKES[0].join(' ');
const FIXED = HEARD.replace(/for$/, 'four');
const DONE = 'Done. It is now on Thursday at 16:00.';
const UNCLEAR = 'Thursday at what time? I heard “at for”.';

/** A new word every so often while the mic listens, and the beat after the last one before it settles. */
const WORD_MS = 320;
const SETTLE_MS = 450;
/** Typing speed of the agent's lines: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
/** How loud the made-up voice is in a still picture, and how long a film going on from one takes to leave it, in s. */
const STILL_LEVEL = 0.33;
const WARM_S = 0.4;

/** A voice that is not there: syllables, a rise and fall over a phrase, and a breath now and then. */
function madeUpVoice(seconds: number) {
  const syllables = Math.abs(Math.sin(seconds * 9.3)) * 0.6 + Math.abs(Math.sin(seconds * 3.7 + 1.3)) * 0.4;
  const phrase = 0.7 + 0.3 * Math.sin(seconds * 1.1 + 0.5);
  const breath = seconds % 3.4 > 3 ? 0.06 : 1;
  return Math.min(1, syllables * phrase * breath * (0.72 + Math.random() * 0.36));
}
const stillLevel = () => STILL_LEVEL;
/** The time on the box's clock, as the part draws it, for a film that goes on from a still. */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

interface Message {
  id: number;
  from: 'you' | 'agent';
  text: string;
  /** Typed out as it arrives. */
  typed?: boolean;
}

interface Frame {
  listening: Listening | null;
  /** The box's words from before this press of the mic. */
  base: string;
  /** Which take the mic hears, and how far into it: words heard, then one more step once they have all settled. */
  take: number;
  heard: number;
  /** The words in the box while it does not listen. */
  text: string;
  thread: Message[];
  /** How long it had listened when this take was drawn: a still picture shows it, a film goes on from it. */
  seconds?: number;
}

/** How far a finger is from where it pressed the mic, in px: left and up are negative. */
interface Pull {
  x: number;
  y: number;
}

const OPENED: Message = { id: 1, from: 'agent', text: OPENING };
const START: Frame = {
  listening: null,
  base: '',
  take: 0,
  heard: 0,
  text: '',
  thread: [{ ...OPENED, typed: true }],
};

const STATES: Record<string, Frame> = {
  idle: { ...START, thread: [OPENED] },
  listening: { ...START, thread: [OPENED], listening: 'held', heard: 6, seconds: 2 },
  locked: { ...START, thread: [OPENED], listening: 'locked', heard: 8, seconds: 3 },
  heard: { ...START, thread: [OPENED], take: 1, text: HEARD },
  sent: {
    ...START,
    take: 1,
    thread: [OPENED, { id: 2, from: 'you', text: FIXED }, { id: 3, from: 'agent', text: DONE }],
  },
};

const join = (...parts: string[]) => parts.filter(Boolean).join(' ');

/** What the box shows while it listens: the settled words, and the last two still being guessed. */
function spoken(frame: Frame) {
  const words = TAKES[frame.take % TAKES.length];
  const count = Math.min(frame.heard, words.length);
  const settles = frame.heard > words.length ? count : Math.max(0, count - 2);
  const guess = words.slice(settles, count).map((word, index) => {
    const at = settles + index;
    const wrong = frame.take === MISHEARD.take && at === MISHEARD.word && count === MISHEARD.word + 1;
    return wrong ? MISHEARD.as : word;
  });
  return { value: join(frame.base, words.slice(0, settles).join(' ')), guess: guess.join(' ') };
}

/** Everything heard so far, settled: what stays in the box when listening stops. */
const settled = (frame: Frame) => join(frame.base, TAKES[frame.take % TAKES.length].slice(0, frame.heard).join(' '));

/** What the agent says, typed out, no caret. The words still to come hold their room, so no line jumps as it fills. */
function Typed({ text, instant, wait = 0 }: { text: string; instant: boolean; wait?: number }) {
  const [shown, setShown] = useState(instant ? text.length : 0);
  const done = shown >= text.length;

  useEffect(() => {
    if (instant || done) return;
    let typing = 0;
    const start = window.setTimeout(() => {
      typing = window.setInterval(() => setShown((count) => Math.min(text.length, count + TYPE_CHARS)), TYPE_MS);
    }, wait);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(typing);
    };
  }, [text, instant, wait, done]);

  return (
    <p className="ttd-say">
      {text.slice(0, shown)}
      <span className="ttd-untyped" aria-hidden>
        {text.slice(shown)}
      </span>
    </p>
  );
}

/** The mic, for real, only while a person holds it in the live demo. Its loudness drives the voice; the words stay made up. */
function useMic() {
  const loud = useRef(0);
  const [on, setOn] = useState(false);
  const session = useRef<{ stop: () => void } | null>(null);
  const asked = useRef(0);

  const stop = useCallback(() => {
    asked.current += 1;
    session.current?.stop();
    session.current = null;
    setOn(false);
  }, []);

  const start = useCallback(() => {
    stop();
    const ask = asked.current;
    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!media?.getUserMedia) return;
    media
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (ask !== asked.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        // Held from here, so a mic that opened but can't be read is still let go.
        session.current = { stop: () => stream.getTracks().forEach((track) => track.stop()) };
        const context = new AudioContext();
        let frame = 0;
        session.current = {
          stop: () => {
            cancelAnimationFrame(frame);
            stream.getTracks().forEach((track) => track.stop());
            context.close().catch(() => {});
          },
        };
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        const read = () => {
          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          for (const sample of samples) sum += sample * sample;
          // Loudness in decibels, from a quiet room (-55) to a raised voice (-15), eased so it does not flicker.
          const db = 20 * Math.log10(Math.sqrt(sum / samples.length) || 1e-6);
          const level = Math.max(0, Math.min(1, (db + 55) / 40));
          loud.current += (level - loud.current) * (level > loud.current ? 0.6 : 0.25);
          frame = requestAnimationFrame(read);
        };
        frame = requestAnimationFrame(read);
        setOn(true);
      })
      // No mic, no leave to use it, or none that can be read: it is off, and the voice is made up instead.
      .catch(() => {
        if (ask === asked.current) stop();
      });
  }, [stop]);

  // Gone from the page, or the page put away: the mic is let go.
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [stop]);

  const level = useCallback(() => loud.current, []);
  return { start, stop, level: on ? level : undefined };
}

export function TalkToTypeDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
  variant,
}: {
  /** "play", or one state: "idle", "listening", "locked", "heard", "sent". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /**
   * For a recording. "talk" holds the mic, lets go, fixes the misheard word and sends; "lock" taps the mic on and off;
   * "edge" holds long and lets go, so the voice wanders and settles in a pause; "slide" slides one take away, then
   * slides up to keep the next on.
   */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
  /** How the voice is drawn: "bars", "wave" or "glow". */
  variant?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  /** When the made-up voice began, and whether it eases out of a still's level, for a take that goes on from one. */
  const madeUpFrom = useRef<{ at: number | null; warm: boolean }>({ at: null, warm: Boolean(first.listening) });
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
    madeUpFrom.current = { at: null, warm: Boolean(first.listening) };
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const words = useRef<number[]>([]);
  const ids = useRef(10);
  const scene = useRef<HTMLDivElement>(null);
  const { start: micStart, stop: micStop, level: micLevel } = useMic();
  const still = Boolean(state) && frozen;

  const madeUp = useCallback(() => {
    const at = performance.now();
    const from = madeUpFrom.current;
    from.at ??= at;
    const seconds = (at - from.at) / 1000;
    const voice = madeUpVoice(seconds);
    return from.warm && seconds < WARM_S ? STILL_LEVEL + (voice - STILL_LEVEL) * (seconds / WARM_S) : voice;
  }, []);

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
  const quiet = useCallback(() => {
    words.current.forEach((timer) => window.clearTimeout(timer));
    words.current = [];
  }, []);

  /**
   * The mic goes down: from here on the words of this take land one by one, for as long as it listens. `going` picks up
   * a take already under way, as a card's still shows it, from the words it has heard.
   */
  const listen = useCallback(
    (at: Frame, going = false) => {
      quiet();
      const next: Frame = going ? at : { ...at, listening: 'held', base: at.text, heard: 0, seconds: 0 };
      if (!going) madeUpFrom.current = { at: null, warm: false };
      put(next);
      const count = TAKES[next.take % TAKES.length].length;
      for (let step = next.heard + 1; step <= count + 1; step++) {
        words.current.push(
          window.setTimeout(
            () => {
              if (now.current.listening) put({ ...now.current, heard: step });
            },
            (step - next.heard) * WORD_MS + (step > count ? SETTLE_MS - WORD_MS : 0),
          ),
        );
      }
    },
    [put, quiet],
  );

  const lock = useCallback(() => {
    if (now.current.listening) put({ ...now.current, listening: 'locked' });
  }, [put]);

  const stop = useCallback(() => {
    quiet();
    micStop();
    const at = now.current;
    if (!at.listening) return;
    put({
      ...at,
      listening: null,
      text: settled(at),
      take: at.heard > 0 ? at.take + 1 : at.take,
      heard: 0,
    });
  }, [put, quiet, micStop]);

  const discard = useCallback(() => {
    quiet();
    micStop();
    const at = now.current;
    put({ ...at, listening: null, text: at.base, heard: 0 });
  }, [put, quiet, micStop]);

  /** A finger on the mic, for a film: it presses, moves this far from where it pressed, or lifts, as a mouse would. */
  const finger = useCallback((type: 'pointerdown' | 'pointermove' | 'pointerup', to: Pull = { x: 0, y: 0 }) => {
    const key = scene.current?.querySelector<HTMLButtonElement>('.tt-mic');
    if (!key) return;
    const box = key.getBoundingClientRect();
    const pressed = type !== 'pointerup';
    key.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: type === 'pointermove' ? -1 : 0,
        buttons: pressed ? 1 : 0,
        clientX: box.left + box.width / 2 + to.x,
        clientY: box.top + box.height / 2 + to.y,
      }),
    );
  }, []);

  /** The finger on the held mic, moving from where it went down to `to`, in `ms`: quick off the mark, then slower. */
  const drag = useCallback(
    (from: number, to: Pull, ms: number) => {
      const steps = Math.round(ms / 16);
      for (let step = 1; step <= steps; step++) {
        const eased = 1 - (1 - step / steps) ** 2;
        later(from + (step * ms) / steps, () => finger('pointermove', { x: to.x * eased, y: to.y * eased }));
      }
    },
    [later, finger],
  );

  const send = useCallback(
    (text: string) => {
      quiet();
      micStop();
      const at = now.current;
      const fixed = /\b(four|4|16)\b/i.test(text);
      const you: Message = { id: (ids.current += 1), from: 'you', text };
      const reply: Message = { id: (ids.current += 1), from: 'agent', text: fixed ? DONE : UNCLEAR, typed: true };
      put({ ...at, listening: null, text: '', heard: 0, thread: [...at.thread, you] });
      later(700, () => put({ ...now.current, thread: [...now.current.thread, reply] }));
    },
    [put, quiet, later, micStop],
  );

  useEffect(() => {
    clear();
    quiet();
    put(first);
    // The microphone too: another state, a replay or a film never goes on listening to the room.
    const stopAll = () => {
      clear();
      quiet();
      micStop();
    };
    if (state || !auto) return stopAll;
    const press = 1500;
    const allWords = (TAKES[0].length + 1) * WORD_MS + SETTLE_MS;
    if (auto === 'lock') {
      later(press, () => listen(now.current));
      later(press + 140, lock);
      later(press + allWords + 900, stop);
    } else if (auto === 'edge') {
      // Pressed early and held long, so the voice has time to wander and settle in a pause.
      later(600, () => listen(now.current));
      later(600 + allWords + 3400, stop);
    } else if (auto === 'slide') {
      // Held, then slid left past the line and let go: the take is gone, the box is as it was.
      const firstAt = 1200;
      later(firstAt, () => finger('pointerdown'));
      drag(firstAt + 1800, { x: -130, y: 0 }, 650);
      later(firstAt + 3050, () => finger('pointerup', { x: -130, y: 0 }));
      // Held again, then slid up to the lock: it keeps listening with no hand on it, until a tap stops it.
      const second = firstAt + 3950;
      later(second, () => finger('pointerdown'));
      drag(second + 900, { x: 0, y: -60 }, 420);
      later(second + 1400, () => finger('pointerup', { x: 0, y: -60 }));
      later(second + allWords + 700, () => {
        finger('pointerdown');
        finger('pointerup');
      });
    } else {
      // From a card's still the mic is already down: the take goes on from the words it has heard.
      const going = Boolean(first.listening);
      if (going) listen(now.current, true);
      else later(press, () => listen(now.current));
      const letGo = (going ? 0 : press) + (TAKES[0].length + 1 - first.heard) * WORD_MS + SETTLE_MS + 500;
      later(letGo, stop);
      // Picks out “for” as a person would, then types over it.
      later(letGo + 900, () => {
        const node = scene.current?.querySelector<HTMLTextAreaElement>('textarea');
        const at = now.current.text.lastIndexOf('for');
        if (!node || at < 0) return;
        node.focus({ preventScroll: true });
        node.setSelectionRange(at, at + 3);
      });
      ['f', 'fo', 'fou', 'four'].forEach((typed, index) =>
        later(letGo + 1700 + index * 110, () => put({ ...now.current, text: now.current.text.replace(/\S*$/, typed) })),
      );
      later(letGo + 2600, () => send(now.current.text));
    }
    return stopAll;
  }, [first, state, nonce, auto, clear, quiet, later, put, listen, lock, stop, drag, finger, send, micStop]);

  const live = !auto && !frozen;
  const box = frame.listening ? spoken(frame) : { value: frame.text, guess: '' };
  // A take that goes on from a still picture: its clock goes on from the still's time, until the next take starts at 0.
  const lead = still ? 0 : (frame.seconds ?? 0);

  return (
    <div key={shot} ref={scene} className="ttd" data-still={still}>
      <div className="ttd-thread">
        {frame.thread.map((message) =>
          message.from === 'you' ? (
            <div key={message.id} className="ttd-user">
              {message.text}
            </div>
          ) : (
            <Typed
              key={message.id}
              text={message.text}
              instant={still || !message.typed}
              wait={message.id === 1 ? 300 : 0}
            />
          ),
        )}
      </div>

      <TalkToType
        value={box.value}
        guess={box.guess}
        listening={frame.listening ?? undefined}
        onChange={(text) => put({ ...now.current, text })}
        onListen={() => {
          listen(now.current);
          if (live) micStart();
        }}
        onLock={lock}
        onStop={stop}
        onDiscard={discard}
        onSend={send}
        level={still ? stillLevel : (micLevel ?? madeUp)}
        look={variant === 'wave' || variant === 'glow' ? variant : 'bars'}
        still={still}
        stillAt={still ? frame.seconds : undefined}
        words={lead ? { time: (seconds) => clock(seconds + lead) } : undefined}
      />
    </div>
  );
}
