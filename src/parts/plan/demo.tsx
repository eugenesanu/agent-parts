'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { Plan, type Question, type Step, type StepState } from './plan';

const TEXTS = [
  'Read the last 90 days of tickets',
  'Archive what is solved',
  'Tag what is left',
  'Write a summary for the team',
];

const QUESTIONS: Question[] = [
  {
    id: 'recent',
    text: 'Some old tickets got a reply this week. Archive those too?',
    choices: [
      { id: 'leave', label: 'Leave them alone', detail: 'They stay open until they go quiet.', recommended: true },
      { id: 'archive', label: 'Archive them too', detail: 'Everything older than 90 days goes.' },
    ],
    other: true,
  },
  {
    id: 'tell',
    text: 'Tell the customers their ticket was archived?',
    choices: [
      { id: 'quiet', label: 'No message', detail: 'They can still reopen it by replying.', recommended: true },
      { id: 'note', label: 'Send a short note', detail: 'One email per customer.' },
    ],
  },
];

const FIRST = { recent: 'Leave them alone' };
const BOTH = { ...FIRST, tell: 'No message' };

interface Frame {
  /** How many steps are done. The next one is the current step. */
  done: number;
  /** What the current step is doing. */
  now: StepState;
  answers?: Record<string, string>;
}

const START: Frame = { done: 0, now: 'running' };

const STATES: Record<string, Frame & { given?: Record<string, string> }> = {
  running: START,
  asking: { done: 1, now: 'waiting' },
  second: { done: 1, now: 'waiting', given: FIRST },
  resumed: { done: 1, now: 'running', answers: BOTH },
  done: { done: 4, now: 'done', answers: BOTH },
};

function stepsOf({ done, now, answers }: Frame): Step[] {
  return TEXTS.map((text, index) => ({
    id: `s${index}`,
    text,
    state: index < done ? 'done' : index === done ? now : 'queued',
    // The step that asked keeps the answers under it.
    note: index === 1 && answers ? Object.values(answers).join(' · ') : undefined,
  }));
}

export function PlanDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "running", "asking", "second", "resumed", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "answer" answers both questions by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(state ?? START);
  }
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** With the answers in, the agent works through the rest of the plan. */
  const resume = useCallback(
    (answers: Record<string, string>) => {
      setFrame({ done: 1, now: 'running', answers });
      later(2400, () => setFrame({ done: 2, now: 'running', answers }));
      later(4400, () => setFrame({ done: 3, now: 'running', answers }));
      later(6400, () => setFrame({ done: 4, now: 'done', answers }));
    },
    [later],
  );

  useEffect(() => {
    clear();
    setFrame(state ?? START);
    if (state) return clear;
    later(1800, () => setFrame({ done: 1, now: 'waiting' }));
    if (auto === 'answer') {
      const press = () => stage.current?.querySelector<HTMLButtonElement>('.pl-choice')?.click();
      later(3600, press);
      later(5400, press);
    }
    return clear;
  }, [state, nonce, auto, clear, later]);

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      <Plan
        key={shot}
        steps={stepsOf(frame)}
        questions={QUESTIONS}
        defaultAnswers={state?.given}
        onAnswered={resume}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
