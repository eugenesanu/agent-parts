'use client';

import { useEffect, useState } from 'react';

import { MoneyIcon } from '@/parts/kit/icons';
import { DecideFirst, type AgentCall, type Fact, type Option } from './decide-first';

const OPTIONS: Option[] = [
  { id: 'refund', label: 'Refund', done: 'Refund sent' },
  { id: 'decline', label: 'Decline', done: 'Declined' },
];

const FACTS: Fact[] = [
  { label: 'Customer', value: 'Anna Keller' },
  { label: 'Amount', value: '€48.00' },
  { label: 'Bought', value: '41 days ago' },
  { label: 'Policy', value: 'Refunds within 30 days' },
];

// The agent has seen something the facts do not say, so a different call is worth a second look.
const AGENT: AgentCall = {
  pick: 'refund',
  confidence: 'High confidence',
  reason: 'She was charged twice on 2 March. This is the duplicate, so the 30-day rule does not apply.',
};

interface Frame {
  pick: string | null;
  final: string | null;
}

const START: Frame = { pick: null, final: null };

const STATES: Record<string, Frame> = {
  deciding: START,
  agree: { pick: 'refund', final: null },
  differ: { pick: 'decline', final: null },
  settled: { pick: 'decline', final: 'decline' },
};

export function DecideFirstDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "deciding", "agree", "differ", "settled". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "agree" or "differ" makes that call by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);

  useEffect(() => {
    if (state) {
      setFrame(state);
      return;
    }
    setFrame(START);
    const call = auto === 'agree' ? 'refund' : auto === 'differ' ? 'decline' : null;
    if (!call) return;
    const timer = window.setTimeout(() => setFrame({ pick: call, final: null }), 2200);
    return () => window.clearTimeout(timer);
  }, [state, nonce, auto]);

  return (
    <DecideFirst
      key={`${view}-${nonce}`}
      id="refund-1"
      count="3 of 12"
      icon={<MoneyIcon />}
      subject="Refund request"
      facts={FACTS}
      options={OPTIONS}
      agent={AGENT}
      pick={frame.pick}
      final={frame.final}
      onPick={(id) => setFrame({ pick: id, final: null })}
      onSettle={(id) => setFrame((current) => ({ ...current, final: id }))}
      still={Boolean(state) && frozen}
    />
  );
}
