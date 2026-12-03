'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { DryRun, type Phase, type Sample } from './dry-run';

const COUNT = 1201;
const SAMPLES: Sample[] = [
  { id: 'safari', name: 'Login loop on Safari', before: 'Solved', after: 'Archived' },
  { id: 'invoice', name: 'Invoice PDF is blank', before: 'Pending', after: 'Archived' },
];
const LINES = {
  rehearsing: 'Checking tickets',
  ready: 'tickets would be archived',
  running: 'archived so far',
  done: 'tickets archived',
};

/** How long the rehearsal takes, and how the real run reports its progress, in ms. */
const REHEARSAL = 1900;
const STEPS = 12;
const STEP_EVERY = 220;

interface Frame {
  phase: Phase;
  progress: number;
}

const START: Frame = { phase: 'rehearsing', progress: 0 };

const STATES: Record<string, Frame> = {
  rehearsing: START,
  ready: { phase: 'ready', progress: 0 },
  running: { phase: 'running', progress: 640 },
  done: { phase: 'done', progress: COUNT },
  cancelled: { phase: 'cancelled', progress: 0 },
};

export function DryRunDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "rehearsing", "ready", "running", "done", "cancelled". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "run" or "cancel" presses that button by itself, for a recording. */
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

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const run = useCallback(() => {
    clear();
    setFrame({ phase: 'running', progress: 0 });
    for (let step = 1; step <= STEPS; step += 1) {
      later(step * STEP_EVERY, () => setFrame({ phase: 'running', progress: Math.round((COUNT * step) / STEPS) }));
    }
    later(STEPS * STEP_EVERY + 420, () => setFrame({ phase: 'done', progress: COUNT }));
  }, [clear, later]);

  const cancel = useCallback(() => {
    clear();
    setFrame({ phase: 'cancelled', progress: 0 });
  }, [clear]);

  useEffect(() => {
    clear();
    setFrame(state ?? START);
    if (state) return clear;
    later(REHEARSAL, () => setFrame({ phase: 'ready', progress: 0 }));
    if (auto === 'run') later(REHEARSAL + 2400, run);
    if (auto === 'cancel') later(REHEARSAL + 2400, cancel);
    return clear;
  }, [state, nonce, auto, clear, later, run, cancel]);

  return (
    <DryRun
      key={shot}
      action="Archive tickets older than 90 days"
      phase={frame.phase}
      count={COUNT}
      progress={frame.progress}
      lines={LINES}
      samples={SAMPLES}
      more="and 1,199 more"
      caution="3 more got a reply this week. They would be left alone."
      aftermath="3 with a reply this week were left alone."
      onRun={run}
      onCancel={cancel}
      still={Boolean(state) && frozen}
    />
  );
}
