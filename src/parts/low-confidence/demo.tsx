'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { LowConfidence, type Field } from './low-confidence';

const FIELDS: Field[] = [
  { id: 'vendor', label: 'Vendor', value: 'Northwind Ltd' },
  { id: 'number', label: 'Invoice no.', value: 'INV-0412' },
  {
    id: 'amount',
    label: 'Amount',
    value: '€1,240.60',
    doubt: { why: 'A 0 or an 8: the print is faint.', other: '€1,248.60' },
  },
  {
    id: 'due',
    label: 'Due date',
    value: '14 Mar 2026',
    doubt: { why: 'The month is smudged in the scan.', other: '14 May 2026' },
  },
  { id: 'account', label: 'Pay to', value: 'DE89 3704 0044 0532 0130 00' },
];

interface Frame {
  answers: Record<string, string>;
  saved: boolean;
}

const START: Frame = { answers: {}, saved: false };
const BOTH = { amount: '€1,240.60', due: '14 May 2026' };

const STATES: Record<string, Frame> = {
  checking: START,
  'one-left': { answers: { amount: BOTH.amount }, saved: false },
  checked: { answers: BOTH, saved: false },
  saved: { answers: BOTH, saved: true },
};

export function LowConfidenceDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "checking", "one-left", "checked", "saved". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "check" settles both fields and saves by itself, for a recording. */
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

  useEffect(() => {
    clear();
    setFrame(state ?? START);
    if (state || auto !== 'check') return clear;
    const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    later(1700, () => setFrame((current) => ({ ...current, answers: { ...current.answers, amount: BOTH.amount } })));
    later(3200, () => setFrame((current) => ({ ...current, answers: { ...current.answers, due: BOTH.due } })));
    later(4800, () => setFrame((current) => ({ ...current, saved: true })));
    return clear;
  }, [state, nonce, auto, clear]);

  return (
    <LowConfidence
      key={shot}
      title="Invoice"
      source="Read from invoice-0412.pdf"
      fields={FIELDS}
      answers={frame.answers}
      onAnswer={(id, value) =>
        setFrame((current) => {
          const answers = { ...current.answers };
          if (value === null) delete answers[id];
          else answers[id] = value;
          return { ...current, answers };
        })
      }
      onSave={() => setFrame((current) => ({ ...current, saved: true }))}
      saved={frame.saved}
      still={Boolean(state) && frozen}
    />
  );
}
