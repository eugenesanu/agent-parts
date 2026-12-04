'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { BellIcon, BoltIcon } from '@/parts/kit/icons';
import { RiskTiers, type RiskAsk, type RiskDecision } from './risk-tiers';

const ASK: RiskAsk = {
  title: 'Refund €1,240.00 to Northwind Ltd',
  why: 'Over your €500 limit',
  warning: 'Cannot be undone',
};

interface Frame {
  own: { count: number; note: string };
  told: { count: number; note: string };
  asking: boolean;
  decision: RiskDecision | null;
}

const START: Frame = {
  own: { count: 31, note: 'Drafted 3 replies' },
  told: { count: 5, note: 'Sent the Monday digest' },
  asking: false,
  decision: null,
};

const WAITING: Frame = {
  own: { count: 34, note: 'Filed 2 receipts' },
  told: { count: 6, note: 'Emailed the weekly summary' },
  asking: true,
  decision: null,
};

const STILLS: Record<string, Frame> = {
  running: {
    own: { count: 33, note: 'Added a note to Anna Keller' },
    told: { count: 5, note: 'Sent the Monday digest' },
    asking: false,
    decision: null,
  },
  waiting: WAITING,
  approved: { ...WAITING, decision: 'approved' },
  declined: { ...WAITING, decision: 'declined' },
};

/** How long a film that starts on the waiting box waits before it answers. */
const DECIDE_AFTER = 1500;

export function RiskTiersDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state drawn still: "running", "waiting", "approved", "declined". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "approve" or "decline" presses that button by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const stillFrame = STILLS[view] ?? null;
  const first = stillFrame ?? (from ? STILLS[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, change: (current: Frame) => Frame) => {
    timers.current.push(window.setTimeout(() => setFrame(change), ms));
  }, []);

  const decide = useCallback(
    (decision: RiskDecision) => {
      clear();
      setFrame((current) => ({ ...current, decision }));
    },
    [clear],
  );

  useEffect(() => {
    clear();
    if (stillFrame) {
      setFrame(stillFrame);
      return clear;
    }
    setFrame(first);
    if (first.decision) return clear;
    if (first === START) {
      later(900, (f) => ({ ...f, own: { count: 32, note: 'Tagged invoice 1042 as paid' } }));
      later(1700, (f) => ({ ...f, own: { count: 33, note: 'Added a note to Anna Keller' } }));
      later(2500, (f) => ({ ...f, told: { count: 6, note: 'Emailed the weekly summary' } }));
      later(3300, (f) => ({ ...f, own: { count: 34, note: 'Filed 2 receipts' } }));
      later(4300, (f) => ({ ...f, asking: true }));
    }
    if (!first.asking && first !== START) return clear;
    const answerAt = first.asking ? DECIDE_AFTER : 7400;
    if (auto === 'approve') later(answerAt, (f) => ({ ...f, decision: 'approved' }));
    if (auto === 'decline') later(answerAt, (f) => ({ ...f, decision: 'declined' }));
    return clear;
  }, [first, stillFrame, nonce, auto, clear, later]);

  return (
    <RiskTiers
      key={shot}
      heading="Today"
      tiers={[
        { id: 'own', icon: <BoltIcon />, name: 'Ran on its own', note: frame.own.note, count: frame.own.count },
        { id: 'told', icon: <BellIcon />, name: 'Told you after', note: frame.told.note, count: frame.told.count },
      ]}
      ask={frame.asking ? ASK : null}
      decision={frame.decision}
      decidedNote={frame.decision === 'approved' ? 'Refund of €1,240.00 sent' : 'Nothing was sent'}
      onApprove={() => decide('approved')}
      onDecline={() => decide('declined')}
      still={Boolean(stillFrame) && frozen}
    />
  );
}
