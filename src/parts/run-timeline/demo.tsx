'use client';

import { useEffect, useState } from 'react';

import { RunTimeline, type Kind, type Status, type Step } from './run-timeline';

const TITLE = 'Refunds for 14 late orders';

/** The run as it went, in seconds from its start. */
const PLAN: {
  id: string;
  name: string;
  parts: { from: number; to: number; kind?: Kind }[];
  detail: string;
  meta?: string;
}[] = [
  {
    id: 'read',
    name: 'Read the 14 orders',
    parts: [{ from: 0, to: 18 }],
    detail: 'Pulled each order with its payment and its delivery date.',
    meta: 'orders.list · 14 rows',
  },
  {
    id: 'policy',
    name: 'Check the refund policy',
    parts: [{ from: 18, to: 41 }],
    detail: 'All 14 are inside the 30 day window. Three are over €200, and those need a person.',
  },
  {
    id: 'approve',
    name: 'Wait for approval',
    parts: [{ from: 41, to: 171, kind: 'wait' }],
    detail: 'Asked Dana to approve the three refunds over €200. Dana approved all three.',
  },
  {
    id: 'send',
    name: 'Send the refunds',
    parts: [
      { from: 171, to: 189, kind: 'fail' },
      { from: 189, to: 226 },
    ],
    detail: 'The payment provider timed out on the first try. The second try sent all 14.',
    meta: 'refunds.create · 2 tries',
  },
  {
    id: 'email',
    name: 'Email the customers',
    parts: [{ from: 226, to: 252 }],
    detail: '14 emails, each with the amount and the day it arrives.',
  },
];
const END = 252;
/** The demo plays a four minute run in about eleven seconds: one of its seconds counts for this many. */
const SCALE = 22;
const TICK = 100;
/** How long the finished run rests before a recording opens the step that failed. */
const OPEN_AFTER = 1100;

interface Frame {
  /** Where the run's clock stands, in seconds. */
  at: number;
  open: string | null;
}

const START: Frame = { at: 0, open: null };

const STATES: Record<string, Frame> = {
  running: { at: 31, open: null },
  waiting: { at: 118, open: null },
  done: { at: END, open: null },
  open: { at: END, open: 'send' },
};

/** The steps as they stand at one moment: what has started, what is still going, what is over. */
function stepsAt(at: number): Step[] {
  return PLAN.map(({ id, name, parts, detail, meta }) => {
    const over = at >= parts[parts.length - 1].to;
    return {
      id,
      name,
      stretches: parts
        .filter((part) => at >= part.from)
        .map((part) => ({ from: part.from, to: at >= part.to ? part.to : undefined, kind: part.kind })),
      // A step says what happened once it is over.
      detail: over ? detail : undefined,
      meta: over ? meta : undefined,
    };
  });
}

function statusAt(at: number): Status {
  if (at >= END) return 'done';
  const waiting = PLAN.some((step) =>
    step.parts.some((part) => part.kind === 'wait' && at >= part.from && at < part.to),
  );
  return waiting ? 'waiting' : 'running';
}

export function RunTimelineDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "waiting", "done", "open". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens the step that failed once the run is over, for a recording. */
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

  useEffect(() => {
    if (state) return;
    let at = first.at;
    let clock: number | undefined;
    let opener: number | undefined;
    const ended = () => {
      if (auto === 'open')
        opener = window.setTimeout(() => setFrame((frame) => ({ ...frame, open: 'send' })), OPEN_AFTER);
    };
    if (at >= END) ended();
    else {
      clock = window.setInterval(() => {
        at = Math.min(END, at + (SCALE * TICK) / 1000);
        setFrame((frame) => ({ ...frame, at }));
        if (at < END) return;
        window.clearInterval(clock);
        ended();
      }, TICK);
    }
    return () => {
      window.clearInterval(clock);
      window.clearTimeout(opener);
    };
  }, [first, state, nonce, auto]);

  return (
    <RunTimeline
      key={shot}
      title={TITLE}
      status={statusAt(frame.at)}
      steps={stepsAt(frame.at)}
      elapsed={frame.at}
      expected={300}
      open={frame.open}
      onOpenChange={(open) => setFrame((frame) => ({ ...frame, open }))}
      still={Boolean(state) && frozen}
    />
  );
}
