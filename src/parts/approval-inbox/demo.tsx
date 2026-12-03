'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { MailIcon, MoneyIcon, TrashIcon } from '@/parts/kit/icons';
import { ApprovalInbox, type ApprovalDecision, type ApprovalRequest, type ApprovalVerdict } from './approval-inbox';

const REQUESTS: ApprovalRequest[] = [
  { id: 'refund', icon: <MoneyIcon />, title: 'Refund €1,240.00 to Northwind Ltd', detail: 'Over your €500 limit' },
  { id: 'delete', icon: <TrashIcon />, title: 'Delete 14 inactive accounts', detail: 'Cannot be undone' },
  { id: 'email', icon: <MailIcon />, title: 'Email 2,300 customers', detail: 'First send to this list' },
];

interface Frame {
  decided: ApprovalDecision[];
  open: boolean;
}

const START: Frame = { decided: [], open: false };

const STATES: Record<string, Frame> = {
  stack: START,
  list: { decided: [], open: true },
  decided: { decided: [{ id: 'refund', verdict: 'approved' }], open: false },
  empty: {
    decided: [
      { id: 'refund', verdict: 'approved' },
      { id: 'delete', verdict: 'declined' },
      { id: 'email', verdict: 'approved' },
    ],
    open: false,
  },
};

/** What each ?auto= presses, and when, in ms. */
const AUTOS: Record<string, { at: number; verdict: ApprovalVerdict }[]> = {
  approve: [{ at: 1500, verdict: 'approved' }],
  clear: [
    { at: 1500, verdict: 'approved' },
    { at: 2900, verdict: 'declined' },
    { at: 4300, verdict: 'approved' },
  ],
};

export function ApprovalInboxDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "stack", "list", "decided", "empty". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "approve" approves the top request by itself, "clear" decides all three, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const run = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(run);
  if (drawn !== run) {
    setDrawn(run);
    setFrame(state ?? START);
  }
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    setFrame(state ?? START);
    if (state) return clear;
    for (const press of AUTOS[auto ?? ''] ?? []) {
      timers.current.push(
        window.setTimeout(() => {
          setFrame((current) => {
            const next = REQUESTS.find((request) => !current.decided.some((item) => item.id === request.id));
            return next
              ? { ...current, decided: [...current.decided, { id: next.id, verdict: press.verdict }] }
              : current;
          });
        }, press.at),
      );
    }
    return clear;
  }, [state, nonce, auto, clear]);

  return (
    <ApprovalInbox
      key={run}
      requests={REQUESTS}
      decided={frame.decided}
      onDecide={(id, verdict) =>
        setFrame((current) => ({ ...current, decided: [...current.decided, { id, verdict }] }))
      }
      onUndo={() => setFrame((current) => ({ ...current, decided: current.decided.slice(0, -1) }))}
      open={frame.open}
      onOpenChange={(open) => setFrame((current) => ({ ...current, open }))}
      still={Boolean(state) && frozen}
    />
  );
}
