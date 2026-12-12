'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ReadBack, type ReadBackFact, type ReadBackState } from './read-back';

import './demo.css';

const LINE = 'I’m about to send €2,400.00 to Halden Freight from the operating account. Shall I?';
const FACTS: ReadBackFact[] = [
  { id: 'amount', label: 'Amount', value: '€2,400.00' },
  { id: 'to', label: 'To', value: 'Halden Freight' },
  { id: 'from', label: 'From', value: 'Operating account' },
];
const ACT = 'Send €2,400.00';
const CANCEL = 'Don’t send';
const WHEN = '14:32';
/** The part's words, for money. */
const WORDS = {
  cancel: CANCEL,
  yes: 'Voice never sends money on its own. Tap to send.',
  no: 'Holding it. Nothing goes until you tap Send.',
  sending: 'Sending €2,400.00',
  sent: (when?: string) => (when ? `Sent at ${when}` : 'Sent'),
  cancelled: 'Nothing was sent.',
  failed: 'The bank turned it down. Nothing was sent.',
  saidNo: 'Heard no. Nothing was sent.',
};

/**
 * The agent's pace, as a speech engine's timings would give it: a rest before the first word, a character a beat, and
 * a rest after a comma or the end of a sentence, in ms.
 */
const FIRST_MS = 180;
const CHAR_MS = 32;
const COMMA_MS = 170;
const STOP_MS = 300;
/** Punctuation inside a figure ("€2,400.00") is not a pause: only one before a space or the end is. */
const restAfter = (char: string, next = ' ') =>
  next.trim() ? CHAR_MS : char === ',' ? COMMA_MS : char === '.' || char === '?' ? STOP_MS : CHAR_MS;
/** When each count of characters has been said, in ms from the start of a telling. */
const SAID_AT = [0];
for (let count = 0; count < LINE.length; count++) {
  SAID_AT.push(SAID_AT[count] + (count ? restAfter(LINE[count - 1], LINE[count]) : FIRST_MS));
}
/** A still picture of it reading: said as far as the payee, so two of the three facts are in. */
const READING_AT = LINE.indexOf('Halden Freight') + 'Halden Freight'.length;

/** A calm, made-up voice: syllables, a little uneven. Its rests are the line's own pauses, and the person's silence. */
const madeUp = (ms: number) => {
  const s = ms / 1000;
  const syllable = Math.abs(Math.sin(s * 10.7) * Math.sin(s * 3.3 + 0.6));
  return Math.min(1, 0.05 + 0.9 * (0.3 + 0.7 * syllable) * (0.88 + 0.12 * Math.random()));
};

const personLevel = () => madeUp(performance.now());

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the person says back, word by word. */
const YES = ['Yes, ', 'send ', 'it'];
const NO = ['No, ', 'wait'];

/** A recording: when the person starts to answer after it has read it back, how fast the words come, and the tap. */
const ANSWER_AT = 900;
const WORD_MS = 260;
const SETTLE_MS = 600;
const TAP_AT = 1700;
/** The tap, when the film starts with the yes already heard. */
const TAP_SOON = 1200;
/** How long the bank takes to answer a send. */
const SEND_MS = 1600;

type Answer = 'yes' | 'no';

interface Frame {
  state: ReadBackState;
  answer: Answer | null;
  /** How many of the answer's words have been heard. */
  heard: number;
  talking: boolean;
  /** How much of the line the agent has said in this telling. Left out once all of it is said. */
  said?: number;
}

const QUIET = { answer: null, heard: 0, talking: false } as const;
const SAID_YES = { answer: 'yes', heard: YES.length, talking: false } as const;
const START: Frame = { ...QUIET, state: 'reading', said: 0 };
/** It reading, said as far as the payee: the still picture, and where a film from it picks up. */
const MIDWAY: Frame = { ...START, said: READING_AT };

const STATES: Record<string, Frame> = {
  reading: START,
  listening: { ...QUIET, state: 'listening' },
  'heard-yes': { ...SAID_YES, state: 'heard-yes' },
  held: { state: 'heard-no', answer: 'no', heard: NO.length, talking: false },
  sending: { ...SAID_YES, state: 'sending' },
  sent: { ...SAID_YES, state: 'sent' },
  failed: { ...SAID_YES, state: 'failed' },
  cancelled: { ...QUIET, state: 'cancelled' },
};

const heardText = ({ answer, heard }: Frame) =>
  answer ? (answer === 'yes' ? YES : NO).slice(0, heard).join('').trimEnd() : '';

export function ReadBackDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "reading", "listening", "heard-yes", "held", "sending", "sent", "failed", "cancelled". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "confirm" taps Send after a voice yes, "cancel" taps Don’t send, "no" answers no aloud. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const picked = STATES[view];
  const still = Boolean(picked) && frozen;
  const first =
    (picked === START && still) || (!picked && from === 'reading') ? MIDWAY : (picked ?? STATES[from ?? ''] ?? START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  // The made-up agent voice rests where the line pauses.
  const resting = useRef(true);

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

  /** Presses a key the way a person would, by its words. */
  const press = useCallback((text: string) => {
    Array.from(stage.current?.querySelectorAll<HTMLButtonElement>('.rb-key') ?? [])
      .find((key) => key.textContent === text)
      ?.click();
  }, []);

  /** The person answers aloud, word by word, then falls quiet. */
  const say = useCallback(
    (answer: Answer, then?: () => void) => {
      const words = answer === 'yes' ? YES : NO;
      later(ANSWER_AT, () => put({ ...now.current, answer, heard: 0, talking: true }));
      words.forEach((_, index) =>
        later(ANSWER_AT + 120 + index * WORD_MS, () => put({ ...now.current, heard: index + 1 })),
      );
      later(ANSWER_AT + 120 + words.length * WORD_MS + SETTLE_MS, () => {
        if (now.current.state !== 'listening') return;
        put({ ...now.current, talking: false, state: answer === 'yes' ? 'heard-yes' : 'heard-no' });
        then?.();
      });
    },
    [later, put],
  );

  // Once it has said the action in full, it listens, and the person answers.
  const listen = useCallback(() => {
    if (now.current.state !== 'reading') return;
    put({ ...now.current, state: 'listening' });
    if (auto === 'cancel') later(TAP_AT, () => press(CANCEL));
    else if (auto === 'no') say('no');
    else say('yes', auto === 'confirm' ? () => later(TAP_AT, () => press(ACT)) : undefined);
  }, [auto, later, press, put, say]);

  /** The agent says the line from character `at` on, reporting each one as a speech engine would. */
  const speak = useCallback(
    (at: number) => {
      if (reducedMotion()) {
        put({ ...now.current, said: undefined });
        listen();
        return;
      }
      resting.current = at === 0;
      for (let count = at + 1; count <= LINE.length; count++) {
        later(SAID_AT[count] - SAID_AT[at], () => {
          const done = count === LINE.length;
          resting.current = !done && restAfter(LINE[count - 1], LINE[count]) > CHAR_MS;
          put({ ...now.current, said: done ? undefined : count });
          if (done) listen();
        });
      }
    },
    [later, listen, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (!still && first.state === 'reading') speak(first.said ?? 0);
    // A card's still may already have heard the yes: then the film goes straight to the tap.
    else if (!picked && first.state === 'heard-yes' && auto === 'confirm') later(TAP_SOON, () => press(ACT));
    return clear;
  }, [first, picked, still, nonce, auto, clear, put, later, press, speak]);

  const agentLevel = useCallback(() => (resting.current ? 0.02 : madeUp(performance.now())), []);

  /** Say it again: from the first word, over whatever the person had started to say. */
  const replay = () => {
    const at = now.current.state;
    if (at === 'sending' || at === 'sent' || at === 'cancelled') return;
    clear();
    put({ ...now.current, said: 0, talking: false, ...(at === 'listening' ? { answer: null, heard: 0 } : {}) });
    speak(0);
  };

  const decide = (to: 'sent' | 'cancelled') => {
    const at = now.current.state;
    if (at === 'reading' || at === 'sending' || at === 'sent' || at === 'cancelled') return;
    clear();
    const answered = { ...now.current, talking: false, said: undefined };
    if (to === 'cancelled') return put({ ...answered, state: 'cancelled' });
    put({ ...answered, state: 'sending' });
    later(SEND_MS, () => put({ ...now.current, state: 'sent' }));
  };

  return (
    <div ref={stage} className="rbd">
      <ReadBack
        key={shot}
        line={LINE}
        facts={FACTS}
        act={ACT}
        state={frame.state}
        said={frame.said}
        heard={heardText(frame)}
        talking={frame.talking}
        level={personLevel}
        agentLevel={agentLevel}
        done="Sent €2,400.00 to Halden Freight"
        when={WHEN}
        onReplay={replay}
        onConfirm={() => decide('sent')}
        onCancel={() => decide('cancelled')}
        still={still}
        words={WORDS}
      />
    </div>
  );
}
