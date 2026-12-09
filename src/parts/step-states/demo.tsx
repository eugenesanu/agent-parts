'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { StepStates, type Run, type StepState } from './step-states';

const STEPS = ['Fetch invoices', 'Match payments', 'Approve', 'Pay', 'Send receipts'];
const NOTES: Partial<Record<StepState, string>> = { skipped: 'Not needed, under €1,000', failed: 'Bank timed out' };
const NAMES = { acme: 'Acme Supplies', halden: 'Halden Freight', nord: 'Nordlicht GmbH', bright: 'Brightside Ltd' };
type Id = keyof typeof NAMES;

const q = 'queued';
const r = 'running';
const w = 'waiting';
const d = 'done';
const f = 'failed';
const s = 'skipped';

interface Now {
  marks: StepState[];
  line: string;
  /** Words for this frame's failed or skipped step, in place of NOTES. */
  notes?: Partial<Record<StepState, string>>;
  retrying?: boolean;
  stopped?: boolean;
}
type Frame = Record<Id, Now>;

const START: Frame = {
  acme: { marks: [d, d, d, d, r], line: 'Sending 32 receipts' },
  halden: { marks: [d, r, q, q, q], line: 'Matching 9 payments' },
  nord: { marks: [d, f, q, q, q], line: 'Bank timed out, trying again', retrying: true },
  bright: { marks: [d, d, s, r, q], line: 'Paying 14 invoices' },
};

const DONE: Frame = {
  acme: { marks: [d, d, d, d, d], line: 'Done in 2 min' },
  halden: { marks: [d, d, d, d, d], line: 'Done in 3 min' },
  nord: { marks: [d, d, s, d, d], line: 'Done in 5 min' },
  bright: { marks: [d, d, s, d, d], line: 'Done in 4 min' },
};

/** Halden, once a person approves its payment. */
const PAYING: Now = { marks: [d, d, d, r, q], line: 'Paying 9 invoices' };
/** Halden, once a person declines its payment: Pay and Send receipts are never taken. */
const DECLINED: Now = {
  marks: [d, d, s, q, q],
  line: 'Declined, nothing paid',
  notes: { skipped: 'Declined by you' },
  stopped: true,
};

const STATES: Record<string, Frame> = {
  mixed: {
    acme: DONE.acme,
    halden: { marks: [d, d, w, q, q], line: 'Waits for your approval · €4,200' },
    nord: START.nord,
    bright: START.bright,
  },
  approved: {
    acme: DONE.acme,
    halden: PAYING,
    nord: { marks: [d, d, s, r, q], line: 'Paying 6 invoices' },
    bright: DONE.bright,
  },
  failed: {
    acme: DONE.acme,
    halden: PAYING,
    nord: { marks: [d, f, q, q, q], line: 'Gave up after 3 tries', notes: { failed: 'Bank refused the file' } },
    bright: DONE.bright,
  },
  declined: { ...DONE, halden: DECLINED },
  done: DONE,
};

/** What happens by itself, in ms from the start: each run moves on, and Halden stops at Approve. */
const SCRIPT: [number, Id, Now][] = [
  [1100, 'acme', DONE.acme],
  [1500, 'nord', { marks: [d, r, q, q, q], line: 'Trying again, 2 of 3' }],
  [2000, 'halden', STATES.mixed.halden],
  [2700, 'nord', STATES.approved.nord],
  [3300, 'bright', { marks: [d, d, s, d, r], line: 'Sending 14 receipts' }],
  [4300, 'bright', DONE.bright],
  [4800, 'nord', { marks: [d, d, s, d, r], line: 'Sending 6 receipts' }],
  [5800, 'nord', DONE.nord],
];
/** After Approve: Halden pays, then sends its receipts. */
const AFTER: [number, Now][] = [
  [0, STATES.approved.halden],
  [1300, { marks: [d, d, d, d, r], line: 'Sending 9 receipts' }],
  [2300, DONE.halden],
];
/** When a recording presses Approve. */
const APPROVE_AT = 3800;
/** Where the clock stands when Halden asks: a film that starts on that question picks up there. */
const MIXED_AT = 2000;

const asks = (frame: Frame, id: string) => id === 'halden' && frame.halden.marks.includes('waiting');

const toRuns = (frame: Frame): Run[] =>
  (Object.keys(NAMES) as Id[]).map((id) => {
    const { marks, line, notes, retrying, stopped } = frame[id];
    return {
      id,
      name: NAMES[id],
      line,
      retrying,
      stopped,
      steps: STEPS.map((name, at) => {
        const state = marks[at];
        return { name, state, note: notes?.[state] ?? NOTES[state] };
      }),
    };
  });

export function StepStatesDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "mixed", "approved", "failed", "declined", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "approve" or "decline" presses that key by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const mixed = from === 'mixed';
  const first = state ?? (mixed ? STATES.mixed : START);
  const [frame, setFrame] = useState<Frame>(first);
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  const now = useRef(frame);
  const timers = useRef<number[]>([]);

  const move = useCallback((id: Id, next: Now) => {
    now.current = { ...now.current, [id]: next };
    setFrame(now.current);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const approve = useCallback(
    (id: string) => {
      if (!asks(now.current, id)) return;
      AFTER.forEach(([at, next]) => later(at, () => move('halden', next)));
    },
    [later, move],
  );

  const decline = useCallback(
    (id: string) => {
      if (asks(now.current, id)) move('halden', DECLINED);
    },
    [move],
  );

  useEffect(() => {
    clear();
    now.current = first;
    setFrame(now.current);
    if (state) return clear;
    const skipped = mixed ? MIXED_AT : 0;
    SCRIPT.forEach(([at, id, next]) => {
      if (at > skipped) later(at - skipped, () => move(id, next));
    });
    if (auto === 'approve') later(APPROVE_AT - skipped, () => approve('halden'));
    if (auto === 'decline') later(APPROVE_AT - skipped, () => decline('halden'));
    return clear;
  }, [first, state, mixed, nonce, auto, clear, later, move, approve, decline]);

  return (
    <StepStates
      key={shot}
      title="Invoice runs"
      subtitle="Paying this week's suppliers"
      runs={toRuns(frame)}
      onApprove={approve}
      onDecline={decline}
      still={Boolean(state) && frozen}
    />
  );
}
