'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ChecklistReview, type ChecklistItem, type ChecklistVerdict } from './checklist-review';

const CHECKS: ChecklistItem[] = [
  {
    id: 'payment',
    name: 'Payment terms',
    verdict: 'pass',
    reason: 'Net 45. The policy asks for 30 days or more.',
    source: '§4.2',
  },
  {
    id: 'cap',
    name: 'Liability cap',
    verdict: 'fail',
    reason: 'The cap is 3 months of fees. The policy asks for 12.',
    source: '§9.1',
    note: 'Please raise the liability cap to 12 months of fees, in line with our standard terms.',
  },
  {
    id: 'renewal',
    name: 'Auto-renewal',
    verdict: 'ask',
    reason: 'It renews every year, but I could not find a notice period.',
    source: '§12.3',
    note: 'What is the notice period to stop the renewal? I could not find it in section 12.',
  },
  {
    id: 'law',
    name: 'Governing law',
    verdict: 'pass',
    reason: 'England and Wales, as the policy asks.',
    source: '§15.1',
  },
  {
    id: 'data',
    name: 'Data protection',
    verdict: 'pass',
    reason: 'A data processing addendum is attached and signed.',
    source: 'Annex B',
  },
  {
    id: 'exit',
    name: 'Termination',
    verdict: 'pass',
    reason: 'Either side can end it with 60 days of notice.',
    source: '§11.1',
  },
  {
    id: 'price',
    name: 'Price changes',
    verdict: 'pass',
    reason: 'Increases are capped at 3% a year.',
    source: '§4.5',
  },
  {
    id: 'insurance',
    name: 'Insurance',
    verdict: 'na',
    reason: 'No work happens on our premises, so the rule does not apply.',
  },
  {
    id: 'secrecy',
    name: 'Confidentiality',
    verdict: 'pass',
    reason: 'It runs both ways and lasts 5 years.',
    source: '§8',
  },
];

interface Frame {
  /** The verdicts a person changed. */
  verdicts: Record<string, ChecklistVerdict>;
  sent: boolean;
  /** The rule that starts open. */
  open?: string;
}

const START: Frame = { verdicts: {}, sent: false };

const STATES: Record<string, Frame> = {
  review: START,
  open: { verdicts: {}, sent: false, open: 'cap' },
  changed: { verdicts: { renewal: 'pass', price: 'fail' }, sent: false, open: 'price' },
  sent: { verdicts: {}, sent: true },
};

export function ChecklistReviewDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "review", "open", "changed", "sent". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "run" opens the failed rule and sends by itself, for a recording. */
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
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    clear();
    put(state ?? START);
    if (state || !auto) return clear;
    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLButtonElement>(selector)[index]?.click();
    later(1500, () => press('.cr-name', 1));
    later(3700, () => press('.cr-key'));
    return clear;
  }, [state, nonce, auto, clear, later, put]);

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      <ChecklistReview
        key={shot}
        title="Contract check"
        subtitle="Supply agreement, Halden Freight"
        checks={CHECKS}
        verdicts={frame.verdicts}
        onVerdictsChange={(verdicts) => put({ ...now.current, verdicts })}
        defaultOpen={state?.open ?? null}
        sent={frame.sent}
        onSend={() => put({ ...now.current, sent: true })}
        onSource={() => undefined}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
