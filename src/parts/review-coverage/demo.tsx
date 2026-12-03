'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ReviewCoverage, type Call, type CoverageItem } from './review-coverage';

const money = (value: number) =>
  `€${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const SUPPLIERS: [string, number][] = [
  ['Halden Freight', 11336.4],
  ['Mercer Paper', 412.8],
  ['Oakline Studio', 2400],
  ['Brightwater Cleaning', 1180],
  ['Norvik Office', 236.5],
  ['Tallis & Co', 3150],
  ['Fenwick Print', 1280],
  ['Kestrel IT', 1925],
  ['Arbor Coffee', 318.4],
  ['Lumen Lighting', 864],
  ['Pike Couriers', 547.2],
  ['Greywell Legal', 2750],
  ['Marlow Signs', 690],
  ['Ashby Catering', 1436.75],
  ['Corvid Security', 1620],
  ['Juniper Hosting', 489],
  ['Delta Linen', 372.6],
  ['Elm Street Rentals', 4200],
  ['Foundry Tools', 958.3],
  ['Glade Plants', 145],
  ['Harbor Water', 96.8],
  ['Iris Translation', 780],
  ['Kinloch Insurance', 1310.45],
  ['Larch Furniture', 2865],
  ['Moss Telecom', 352.9],
  ['Nettle Design', 1750],
  ['Orchard Fruit', 128.6],
  ['Pebble Payroll', 340],
];

const FLAGS: Record<string, { flag: string; reason: string; match: string }> = {
  'Fenwick Print': {
    flag: 'The invoice is €40.00 over the order.',
    reason: '€40.00 over the order',
    match: 'Amount differs',
  },
  'Juniper Hosting': {
    flag: 'Same amount as JH-0412, paid on 4 Nov. It may be billed twice.',
    reason: 'May be billed twice',
    match: 'Lines agree',
  },
};

const ITEMS: CoverageItem[] = SUPPLIERS.map(([name, amount], index) => ({
  id: `inv-${index}`,
  name,
  amount: money(amount),
  flag: FLAGS[name]?.flag,
  reason: FLAGS[name]?.reason,
  detail: [
    { label: 'Order', value: `PO-${2231 + index * 7}` },
    { label: 'Received', value: `${1 + ((index * 5) % 27)} Nov` },
    { label: 'Match', value: FLAGS[name]?.match ?? 'Amount and lines agree' },
  ],
}));

const TOTAL = money(SUPPLIERS.reduce((sum, [, amount]) => sum + amount, 0));
const FENWICK = 'inv-6';
const JUNIPER = 'inv-15';
const SEEN = ['inv-0', 'inv-2', 'inv-5', 'inv-11'];
/** The spot check is fixed here, so a recording comes out the same every time. */
const SPOT = ['inv-19', 'inv-8', 'inv-23', 'inv-13', 'inv-26', 'inv-3'];
const pickFixed = (unseen: string[], count: number) => SPOT.filter((id) => unseen.includes(id)).slice(0, count);

interface Frame {
  seen: string[];
  open: string[];
  calls: Record<string, Call>;
  picked: string[];
  paid: boolean;
}

const START: Frame = { seen: SEEN, open: [], calls: {}, picked: [], paid: false };

const STATES: Record<string, Frame> = {
  start: START,
  flagged: { seen: SEEN, open: [FENWICK, JUNIPER], calls: { [FENWICK]: 'pay' }, picked: [], paid: false },
  sampled: {
    seen: [...SEEN, FENWICK, JUNIPER],
    open: SPOT.slice(0, 3),
    calls: { [FENWICK]: 'pay', [JUNIPER]: 'hold' },
    picked: SPOT.slice(0, 3),
    paid: false,
  },
  paid: {
    seen: [...SEEN, FENWICK, JUNIPER, ...SPOT.slice(0, 3)],
    open: [],
    calls: { [FENWICK]: 'pay', [JUNIPER]: 'hold' },
    picked: SPOT.slice(0, 3),
    paid: true,
  },
};

export function ReviewCoverageDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "start", "flagged", "sampled", "paid". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "run" opens the flagged, makes both calls, spot checks and pays by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const frame = state ?? START;
  const [paid, setPaid] = useState(frame.paid);
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setPaid(frame.paid);
  }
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
    if (state || auto !== 'run') return clear;
    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLButtonElement>(selector)[index]?.click();
    later(1400, () => press('.rc-key-main'));
    later(3000, () => press(`[data-id="${FENWICK}"] .rc-switch button`, 0));
    later(4200, () => press(`[data-id="${JUNIPER}"] .rc-switch button`, 1));
    later(5600, () => press('.rc-key-quiet'));
    later(8400, () => press('.rc-key-main'));
    return clear;
  }, [state, nonce, auto, clear, later]);

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      <ReviewCoverage
        key={shot}
        title="Supplier invoices"
        subtitle={`November · ${TOTAL}, matched to orders by the agent`}
        items={ITEMS}
        defaultSeen={frame.seen}
        defaultOpen={frame.open}
        defaultCalls={frame.calls}
        defaultPicked={frame.picked}
        pick={pickFixed}
        paid={paid}
        onPay={() => setPaid(true)}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
