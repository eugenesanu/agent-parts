'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { OrderSummary, type OrderLine, type OrderState } from './order-summary';

import './demo.css';

const QUESTION = 'Reorder the paper and ink we got in February.';
const LINE = 'Here’s the order from your February list. Change anything, then pay when it looks right.';

/** What the shop sells, in cents. */
const ITEMS = [
  { id: 'matte', name: 'Matte paper, A3', unit: '250 sheets', each: 3890 },
  { id: 'cyan', name: 'Cyan ink', unit: '130 ml', each: 4649 },
  { id: 'gloss', name: 'Gloss paper, A4', unit: '100 sheets', each: 2845 },
];
const DELIVERY = 990;
const VAT_RATE = 0.2;
const ADDRESSES = ['14 Kiln Yard, Lindenmoor', 'Unit 3, Fennel Works, Lindenmoor'];
const CARDS = ['Card ending 4417', 'Card ending 9021'];

/** The app writes money; the demo writes it the one way it needs: "€1,234.50", and a whole amount as "€412". */
function euro(cents: number) {
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return cents % 100 === 0 ? `€${whole}` : `€${whole}.${String(cents % 100).padStart(2, '0')}`;
}

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** How long the bank takes to answer. */
const PAYING_MS = 1400;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  quantities: Record<string, number>;
  removed: string[];
  state: OrderState;
  address: number;
  payWith: number;
}

const START: Frame = {
  out: 0,
  card: false,
  quantities: { matte: 4, cyan: 2, gloss: 3 },
  removed: [],
  state: 'review',
  address: 0,
  payWith: 0,
};
const WHOLE: Frame = { ...START, out: LINE.length, card: true };

const STATES: Record<string, Frame> = {
  review: WHOLE,
  changed: { ...WHOLE, quantities: { ...WHOLE.quantities, matte: 5 }, removed: ['gloss'] },
  paying: { ...WHOLE, state: 'paying' },
  paid: { ...WHOLE, state: 'paid' },
  opened: { ...WHOLE, state: 'paid' },
  declined: { ...WHOLE, state: 'declined' },
};

/** The films, after the card is whole. "pay": Pay is pressed and goes through. "edit": one more pack of matte paper,
    then the gloss paper comes out. */
const PAY_AT = 1500;
const MORE_AT = 1100;
const REMOVE_AT = 2500;

export function OrderSummaryDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "review", "changed", "paying", "paid", "opened", "declined". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "pay" presses Pay and the payment goes through; "edit" changes a count and takes a line out. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  const first = state ?? (alone ? WHOLE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${variant ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    // The line is typed, then the card comes under it.
    const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = alone ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!alone) later(ready, () => put({ ...now.current, card: true }));

    if (auto === 'pay') later(ready + PAY_AT, () => press('.os-key[data-main="true"]'));
    if (auto === 'edit') {
      later(ready + MORE_AT, () => press('[data-line="matte"] .os-step-key:last-child'));
      later(ready + REMOVE_AT, () => press('[data-line="gloss"] .os-remove'));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;

  // The card alone on a tile has two lines, so it fits whole with its keys.
  const items = alone ? ITEMS.slice(0, 2) : ITEMS;
  // The app works the sums out again after every change and hands the part written amounts.
  const lines: OrderLine[] = items.map((item) => {
    const quantity = frame.quantities[item.id] ?? 1;
    return {
      id: item.id,
      name: item.name,
      detail: `${item.unit}, ${euro(item.each)} each`,
      quantity,
      price: euro(item.each * quantity),
      removed: frame.removed.includes(item.id),
    };
  });
  const subtotal = items
    .filter((item) => !frame.removed.includes(item.id))
    .reduce((sum, item) => sum + item.each * (frame.quantities[item.id] ?? 1), 0);
  const delivery = subtotal > 0 ? DELIVERY : 0;
  const vat = Math.round((subtotal + delivery) * VAT_RATE);
  const total = subtotal + delivery + vat;

  return (
    <div key={shot} ref={stage} className="osd" data-alone={alone} data-still={still}>
      {!alone && <div className="osd-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="osd-turn">
        {!alone && frame.out > 0 && (
          <p className="osd-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="osd-caret" />
                <span className="osd-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <OrderSummary
            title="Paper and ink reorder"
            detail="For Okapi Print Studio, from your February list"
            lines={lines}
            totals={{ subtotal: euro(subtotal), delivery: euro(delivery), vat: euro(vat), total: euro(total) }}
            words={{ vat: 'VAT 20%' }}
            shipTo={ADDRESSES[frame.address]}
            payWith={CARDS[frame.payWith]}
            orderId="OK-20418"
            state={frame.state}
            defaultOpen={view === 'opened'}
            onQuantity={(id, quantity) =>
              put({ ...now.current, quantities: { ...now.current.quantities, [id]: quantity } })
            }
            onRemove={(id) => put({ ...now.current, removed: [...now.current.removed, id] })}
            onRestore={(id) => put({ ...now.current, removed: now.current.removed.filter((item) => item !== id) })}
            onChangeShipTo={() => put({ ...now.current, address: (now.current.address + 1) % ADDRESSES.length })}
            onChangePayWith={() =>
              put({ ...now.current, payWith: (now.current.payWith + 1) % CARDS.length, state: 'review' })
            }
            onPay={() => {
              put({ ...now.current, state: 'paying' });
              later(PAYING_MS, () => {
                if (now.current.state === 'paying') put({ ...now.current, state: 'paid' });
              });
            }}
            onCancel={() => put({ ...now.current, state: 'cancelled' })}
            onReopen={() => put({ ...now.current, state: 'review' })}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
