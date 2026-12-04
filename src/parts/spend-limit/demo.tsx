'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { SpendLimit, type SpendState } from './spend-limit';

const LIMIT = 5;
const RAISES = [10, 20];
const NEXT = 1.4;
const OUTCOME = '42 suppliers compared';

/** What it spends on the way to the limit, and after the step is allowed. */
const BEFORE = [
  { spent: 3.45, doing: 'Reading price lists' },
  { spent: 3.8, doing: 'Reading price lists' },
  { spent: 4.2, doing: 'Checking delivery terms' },
];
const AFTER = [
  { spent: 4.9, doing: 'Comparing prices' },
  { spent: 5.6, doing: 'Comparing prices' },
];

const STEP = 900;
/** A recording: when it picks a higher limit, and when it answers. */
const PICK_AT = 1500;
const ANSWER_AT = 3000;

interface Frame {
  state: SpendState;
  spent: number;
  limit: number;
  pick: number;
  doing: string;
}

const START: Frame = { state: 'running', spent: 3.1, limit: LIMIT, pick: LIMIT, doing: 'Reading price lists' };
const ASKING: Frame = { state: 'asking', spent: 4.2, limit: LIMIT, pick: LIMIT, doing: '' };

const STATES: Record<string, Frame> = {
  running: { ...START, spent: 3.45 },
  asking: ASKING,
  raising: { ...ASKING, pick: 10 },
  stopped: { ...ASKING, state: 'stopped' },
  done: { state: 'done', spent: 5.6, limit: 10, pick: 10, doing: '' },
};

export function SpendLimitDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "asking", "raising", "stopped", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "allow", "raise" or "stop" answers by itself, for a recording. */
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

  /** Spends its way through the steps, one after the other, then does what comes after them. */
  const spend = useCallback(
    (steps: typeof BEFORE, then: () => void) => {
      steps.forEach((step, index) =>
        later(STEP * (index + 1), () => {
          if (now.current.state === 'running') put({ ...now.current, ...step });
        }),
      );
      later(STEP * (steps.length + 1), () => {
        if (now.current.state === 'running') then();
      });
    },
    [later, put],
  );

  const allow = useCallback(
    (limit: number) => {
      if (now.current.state !== 'asking') return;
      put({ ...now.current, state: 'running', limit, pick: limit, doing: AFTER[0].doing });
      spend(AFTER, () => put({ ...now.current, state: 'done' }));
    },
    [put, spend],
  );

  const stop = useCallback(() => {
    if (now.current.state === 'asking') put({ ...now.current, state: 'stopped' });
  }, [put]);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    const answer = () => {
      if (!auto) return;
      if (auto === 'raise') later(PICK_AT, () => put({ ...now.current, pick: RAISES[0] }));
      later(ANSWER_AT, auto === 'stop' ? stop : () => allow(now.current.pick));
    };
    if (first.state === 'asking') answer();
    else if (first === START)
      spend(BEFORE, () => {
        put({ ...now.current, state: 'asking' });
        answer();
      });
    return clear;
  }, [first, state, nonce, auto, clear, later, put, spend, allow, stop]);

  return (
    <SpendLimit
      key={shot}
      title="Research agent"
      detail="Comparing 42 suppliers"
      spent={frame.spent}
      limit={frame.limit}
      next={NEXT}
      raises={RAISES}
      pick={frame.pick}
      onPick={(pick) => put({ ...now.current, pick })}
      state={frame.state}
      doing={frame.doing}
      outcome={OUTCOME}
      onAllow={allow}
      onStop={stop}
      still={Boolean(state) && frozen}
    />
  );
}
