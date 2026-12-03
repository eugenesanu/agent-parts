'use client';

import { useCallback, useEffect, useRef } from 'react';

import { ShowTheMath, type MathLine } from './show-the-math';

const money = (amount: number) =>
  `${amount < 0 ? '−' : ''}€${Math.abs(amount).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const LINES: MathLine[] = [
  {
    id: 'base',
    label: 'Base rate',
    working: '42 pallets × €240.00',
    amount: 10080,
    rule: '§4.1',
    quote:
      'The Customer shall pay the Supplier a base rate of €240.00 for each pallet moved, as set out in Schedule 1.',
    counted: true,
  },
  {
    id: 'fuel',
    label: 'Fuel surcharge',
    working: '8% of €10,080.00',
    amount: 806.4,
    rule: '§4.3',
    quote: 'A fuel surcharge of eight per cent (8%) of the base rate applies to every invoice.',
    counted: true,
  },
  {
    id: 'weekend',
    label: 'Weekend deliveries',
    working: '3 × €150.00',
    amount: 450,
    rule: '§4.4',
    quote: 'Each delivery on a Saturday or a Sunday carries a fee of €150.00.',
    counted: true,
  },
  {
    id: 'late',
    label: 'Late delivery credit',
    working: '1 delivery × −€240.00',
    why: 'For a delivery over 2 hours late. The tracking shows none.',
    amount: -240,
    rule: '§7.2',
    quote:
      'Where a delivery arrives more than two (2) hours after its agreed slot, the Supplier shall credit the base rate for that delivery.',
    counted: false,
  },
  {
    id: 'volume',
    label: 'Volume discount',
    working: '5% of €10,080.00',
    why: 'From 50 pallets in a month. 42 were moved.',
    amount: -504,
    rule: '§4.6',
    quote:
      'Where more than fifty (50) pallets are moved in a calendar month, a discount of five per cent (5%) applies to the base rate.',
    counted: false,
  },
  {
    id: 'waiting',
    label: 'Waiting time',
    working: '1 hour × €45.00',
    why: 'Charged after 2 free hours. The longest wait was 1 h 40 min.',
    amount: 45,
    rule: '§5.1',
    quote:
      'The first two (2) hours of waiting at a collection point are free. Each further hour, or part of an hour, costs €45.00.',
    counted: false,
  },
];

interface Frame {
  moved: Record<string, boolean>;
  open: string | null;
  showRuled: boolean;
}

const START: Frame = { moved: {}, open: null, showRuled: false };

const STATES: Record<string, Frame> = {
  math: START,
  open: { moved: {}, open: 'fuel', showRuled: false },
  ruled: { moved: {}, open: null, showRuled: true },
  changed: { moved: { late: true }, open: null, showRuled: true },
};

export function ShowTheMathDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "math", "open", "ruled", "changed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "count" opens the ruled-out lines and counts the late delivery credit by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const frame = state ?? START;
  const shot = `${view}-${nonce}`;
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  useEffect(() => {
    clear();
    if (state || auto !== 'count') return clear;
    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLButtonElement>(selector)[index]?.click();
    later(1300, () => press('.sm-ruled'));
    later(2500, () => press('.sm-list-out [data-id="late"] .sm-row'));
    later(4300, () => press('.sm-list-out [data-id="late"] .sm-key'));
    return clear;
  }, [state, nonce, auto, clear, later]);

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      <ShowTheMath
        key={shot}
        title="Owed to Halden Freight"
        subtitle="November · invoice HF-1182"
        lines={LINES}
        format={money}
        defaultMoved={frame.moved}
        defaultOpen={frame.open}
        defaultShowRuled={frame.showRuled}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
