'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { RunSteps, type RunStatus, type RunStep } from './run-steps';

const TITLE = 'Reconcile March invoices';

const PLAN: RunStep[] = [
  { id: 'read', label: 'Read invoices', detail: '42 invoices in the March folder', status: 'queued' },
  { id: 'match', label: 'Match payments', detail: 'Against the bank feed', status: 'queued' },
  {
    id: 'post',
    label: 'Post to ledger',
    detail: '42 entries',
    status: 'queued',
    reason: 'The ledger did not answer for 30 seconds.',
    note: 'Nothing was written. Steps 1 and 2 are saved.',
  },
  { id: 'email', label: 'Email the summary', detail: 'To the finance team', status: 'queued' },
];

const READ_DONE = { status: 'done', detail: '42 invoices read', time: '2 s' } as const;
const MATCH_DONE = { status: 'done', detail: '42 payments matched', time: '3 s' } as const;
const POST_DONE = { status: 'done', detail: '42 entries posted', time: '2 s' } as const;
const EMAIL_DONE = { status: 'done', detail: 'Sent to 3 people', time: '1 s' } as const;

interface Frame {
  steps: RunStep[];
  status: RunStatus;
  summary: string;
}

function withChanges(changes: Record<string, Partial<RunStep>>): RunStep[] {
  return PLAN.map((step) => ({ ...step, ...changes[step.id] }));
}

const STILLS: Record<string, Frame> = {
  running: {
    steps: withChanges({ read: READ_DONE, match: { status: 'running', detail: 'Matched 18 of 42' } }),
    status: 'running',
    summary: 'Step 2 of 4',
  },
  'needs-you': {
    steps: withChanges({ read: READ_DONE, match: MATCH_DONE, post: { status: 'failed' } }),
    status: 'needs-you',
    summary: 'Needs you',
  },
  done: {
    steps: withChanges({ read: READ_DONE, match: MATCH_DONE, post: POST_DONE, email: EMAIL_DONE }),
    status: 'done',
    summary: 'Done',
  },
  skipped: {
    steps: withChanges({
      read: READ_DONE,
      match: MATCH_DONE,
      post: { status: 'skipped', detail: 'Skipped by you' },
      email: EMAIL_DONE,
    }),
    status: 'done',
    summary: 'Done, 1 skipped',
  },
  failed: {
    steps: withChanges({
      read: READ_DONE,
      match: MATCH_DONE,
      post: { status: 'failed', reason: 'The ledger did not answer after 3 tries.' },
    }),
    status: 'failed',
    summary: 'Failed',
  },
  stopped: {
    steps: withChanges({ read: READ_DONE, match: MATCH_DONE, post: { detail: 'Stopped by you' } }),
    status: 'stopped',
    summary: 'Stopped',
  },
};

const START: Frame = { steps: PLAN, status: 'running', summary: 'Starting' };
/** When a film that starts on the failure presses its button. */
const PRESS_RESUMED_AT = 1300;

export function RunStepsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state drawn still: "running", "needs-you", "done", "skipped", "failed", "stopped". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "retry" or "skip" presses that button by itself after the failure, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const stillFrame = STILLS[view] ?? null;
  const resumed = (from ? STILLS[from] : undefined) ?? null;
  const [frame, setFrame] = useState<Frame>(stillFrame ?? resumed ?? START);
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => {
      window.clearTimeout(timer);
      window.clearInterval(timer);
    });
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const patch = useCallback((id: string, change: Partial<RunStep>, run?: Partial<Omit<Frame, 'steps'>>) => {
    setFrame((current) => ({
      ...current,
      ...run,
      steps: current.steps.map((step) => (step.id === id ? { ...step, ...change } : step)),
    }));
  }, []);

  const countUp = useCallback(
    (id: string, total: number, ms: number, words: (n: number) => string) => {
      const started = performance.now();
      const timer = window.setInterval(() => {
        const share = Math.min(1, (performance.now() - started) / ms);
        patch(id, { detail: words(Math.max(1, Math.round(share * total))) });
        if (share >= 1) window.clearInterval(timer);
      }, 60);
      timers.current.push(timer);
    },
    [patch],
  );

  const finish = useCallback(
    (from: number, summary: string) => {
      later(from, () =>
        patch('email', { status: 'running', detail: 'Sending to 3 people' }, { summary: 'Step 4 of 4' }),
      );
      later(from + 1100, () => patch('email', EMAIL_DONE, { status: 'done', summary }));
    },
    [later, patch],
  );

  const retry = useCallback(() => {
    clear();
    patch('post', { status: 'running', detail: 'Trying again' }, { status: 'running', summary: 'Step 3 of 4' });
    later(2000, () => patch('post', POST_DONE));
    finish(2300, 'Done');
  }, [clear, finish, later, patch]);

  const skip = useCallback(() => {
    clear();
    patch('post', { status: 'skipped', detail: 'Skipped by you' }, { status: 'running', summary: 'Step 4 of 4' });
    finish(450, 'Done, 1 skipped');
  }, [clear, finish, patch]);

  useEffect(() => {
    clear();
    if (stillFrame) {
      setFrame(stillFrame);
      return clear;
    }

    if (resumed) {
      setFrame(resumed);
      if (resumed.status === 'needs-you') {
        if (auto === 'retry') later(PRESS_RESUMED_AT, retry);
        if (auto === 'skip') later(PRESS_RESUMED_AT, skip);
      }
      return clear;
    }

    setFrame(START);
    later(650, () => {
      patch('read', { status: 'running', detail: 'Reading 1 of 42' }, { summary: 'Step 1 of 4' });
      countUp('read', 42, 1100, (n) => `Reading ${n} of 42`);
    });
    later(2050, () => patch('read', READ_DONE));
    later(2350, () => {
      patch('match', { status: 'running', detail: 'Matched 1 of 42' }, { summary: 'Step 2 of 4' });
      countUp('match', 42, 1500, (n) => `Matched ${n} of 42`);
    });
    later(4150, () => patch('match', MATCH_DONE));
    later(4450, () => patch('post', { status: 'running', detail: 'Writing 42 entries' }, { summary: 'Step 3 of 4' }));
    later(6500, () => patch('post', { status: 'failed' }, { status: 'needs-you', summary: 'Needs you' }));
    if (auto === 'retry') later(9600, retry);
    if (auto === 'skip') later(9600, skip);
    return clear;
  }, [stillFrame, resumed, nonce, auto, clear, countUp, later, patch, retry, skip]);

  return (
    <RunSteps
      key={`${view}-${nonce}-${from ?? ''}`}
      title={TITLE}
      steps={frame.steps}
      status={frame.status}
      summary={frame.summary}
      onRetry={retry}
      onSkip={skip}
      still={Boolean(stillFrame) && frozen}
      instant={Boolean(resumed)}
    />
  );
}
