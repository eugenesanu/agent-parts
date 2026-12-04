'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { StreamedAnswer } from '../streamed-answer/streamed-answer';
import { AnswerActions, type Vote } from './answer-actions';

import './demo.css';

const QUESTION = 'Write a short reply to a customer whose parcel is late.';
/** What each try comes back with. A fourth try starts over with the first. */
const ANSWERS = [
  `Hi Jonas,

Sorry for the wait. Your parcel left our warehouse on Tuesday and is with the courier now. It should reach you **by Friday**.

If it has not arrived by then, reply to this email and we will send a new one the same day.`,
  `Hi Jonas,

Your parcel is on its way and should arrive **by Friday**. I am sorry it is late.

If Friday passes without it, tell us and we will send a replacement at once.`,
  `Hi Jonas,

Thank you for your patience. The courier has your parcel and expects to deliver it **by Friday**.

Should it not turn up, one reply to this email is enough and a new one goes out the same day.`,
];

/** The question stands alone for a moment before the answer starts. */
const LEAD = 500;
/** The answer arrives a few characters at a time. */
const PIECE = 5;
const EVERY = 50;

interface Frame {
  /** How many tries there are, and which one is shown, counted from 1. */
  versions: number;
  shown: number;
  /** How much of the newest try has arrived, in characters. */
  arrived: number;
  done: boolean;
  /** What the buttons start with, for a picture. */
  vote?: Vote;
  asking?: boolean;
}

const START: Frame = { versions: 1, shown: 1, arrived: 0, done: false };
const WHOLE = ANSWERS[0].length;

const STATES: Record<string, Frame> = {
  resting: { ...START, arrived: WHOLE, done: true },
  liked: { ...START, arrived: WHOLE, done: true, vote: 'up' },
  asking: { ...START, arrived: WHOLE, done: true, vote: 'down', asking: true },
  retried: { versions: 2, shown: 2, arrived: ANSWERS[1].length, done: true },
};

const textOf = (version: number) => ANSWERS[(version - 1) % ANSWERS.length];

export function AnswerActionsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "resting", "liked", "asking", "retried". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "copy" presses Copy by itself, "down" gives a thumbs down and a reason, "retry" asks for another try. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // The server can be done a moment before the last words are out. The actions wait for the words.
  const [settled, setSettled] = useState(first.done);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
    setSettled(first.done);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const plan = useRef<string | undefined>(undefined);
  // Another try or another version draws the row anew. A button pressed from inside it gets the focus back once it is there.
  const refocus = useRef<string | null>(null);
  const keepFocus = useCallback(() => {
    const focused = document.activeElement;
    const name =
      focused instanceof HTMLElement && stage.current?.contains(focused) ? focused.getAttribute('aria-label') : null;
    if (name) refocus.current = name;
  }, []);

  useEffect(() => {
    const want = refocus.current;
    const button = want && stage.current?.querySelector<HTMLElement>(`.aa-btn[aria-label="${want}"]`);
    if (!button) return;
    refocus.current = null;
    const focused = document.activeElement;
    if (!focused || focused === document.body) button.focus({ preventScroll: true });
  });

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

  const press = useCallback(
    (selector: string, index = 0) => stage.current?.querySelectorAll<HTMLElement>(selector)[index]?.click(),
    [],
  );

  /** The recording's press, once the answer is whole. A thumbs down already given goes straight to a reason. */
  const act = useCallback(
    (todo: string | undefined) => {
      if (todo === 'copy') later(1100, () => press('.aa-btn', 0));
      if (todo === 'retry') later(1100, () => press('.aa-retry'));
      if (todo === 'down' && now.current.asking) later(1100, () => press('.aa-chip', 1));
      else if (todo === 'down') {
        later(1100, () => press('.aa-btn[aria-expanded]'));
        later(2700, () => press('.aa-chip', 1));
      }
    },
    [later, press],
  );

  /** Lets the newest try arrive, piece by piece. Once it is whole, the recording presses its button. */
  const pump = useCallback(() => {
    const frame = now.current;
    const whole = textOf(frame.versions).length;
    if (frame.arrived >= whole) {
      put({ ...frame, done: true });
      const todo = plan.current;
      plan.current = undefined;
      act(todo);
      return;
    }
    later(EVERY, () => {
      put({ ...now.current, arrived: Math.min(whole, now.current.arrived + PIECE) });
      again.current();
    });
  }, [act, later, put]);
  const again = useRef(pump);
  useEffect(() => {
    again.current = pump;
  }, [pump]);

  const retry = useCallback(() => {
    keepFocus();
    clear();
    const versions = now.current.versions + 1;
    setSettled(false);
    put({ versions, shown: versions, arrived: 0, done: false });
    later(350, pump);
  }, [keepFocus, clear, later, put, pump]);

  useEffect(() => {
    clear();
    put(first);
    plan.current = undefined;
    if (state) return clear;
    if (first.done) act(auto);
    else {
      plan.current = auto;
      later(LEAD, pump);
    }
    return clear;
  }, [first, state, nonce, auto, clear, later, put, pump, act]);

  const still = Boolean(state) && frozen;
  const newest = frame.shown === frame.versions;
  const text = textOf(frame.shown);

  return (
    <div key={shot} ref={stage} className="aad" data-still={still}>
      <div className="aad-user">{QUESTION}</div>

      <div className="aad-body">
        <StreamedAnswer
          key={frame.shown}
          text={newest ? text.slice(0, frame.arrived) : text}
          status={newest && !frame.done ? 'streaming' : 'done'}
          onSettled={() => setSettled(true)}
          still={still}
        />
        {frame.done && settled && (
          <div className="aad-actions">
            <AnswerActions
              key={frame.shown}
              text={text.replaceAll('**', '')}
              onRetry={retry}
              defaultVote={frame.vote ?? null}
              defaultAsking={frame.asking}
              version={frame.shown}
              versions={frame.versions}
              onVersion={(shown) => {
                keepFocus();
                put({ ...now.current, shown });
              }}
              still={still}
            />
          </div>
        )}
      </div>
    </div>
  );
}
