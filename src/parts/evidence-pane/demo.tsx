'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { EvidencePane, type DocPage, type EvidenceCheck, type EvidenceVerdict } from './evidence-pane';

const CHECKS: EvidenceCheck[] = [
  {
    id: 'payment',
    name: 'Payment terms',
    verdict: 'pass',
    reason: 'Net 45. The policy asks for 30 days or more.',
    source: '§4.2',
  },
  {
    id: 'price',
    name: 'Price changes',
    verdict: 'pass',
    reason: 'Increases are capped at 3% a year.',
    source: '§4.5',
  },
  {
    id: 'cap',
    name: 'Liability cap',
    verdict: 'fail',
    reason: 'The cap is 3 months of fees. The policy asks for 12.',
    source: '§9.1',
  },
  {
    id: 'exit',
    name: 'Termination',
    verdict: 'pass',
    reason: 'Either side can end it with 60 days of notice.',
    source: '§11.1',
  },
  {
    id: 'renewal',
    name: 'Auto-renewal',
    verdict: 'ask',
    reason: 'It renews every year. I read all of section 12 and found no notice period to stop it.',
    source: '§12.3',
    looked: 'term',
  },
  {
    id: 'insurance',
    name: 'Insurance',
    verdict: 'na',
    reason: 'The contract does not mention it. No work happens on our premises, so the rule does not apply.',
  },
];

const PAGES: DocPage[] = [
  {
    sections: [
      {
        id: 'fees',
        heading: '4. Fees and payment',
        clauses: [
          {
            number: '4.1',
            text: 'The Customer shall pay the Supplier a base rate of €240.00 for each pallet moved, as set out in Schedule 1.',
          },
          {
            number: '4.2',
            text: 'The Supplier shall invoice monthly in arrears. The Customer shall pay each undisputed invoice [[payment|within forty-five (45) days of the date of invoice]].',
          },
          {
            number: '4.3',
            text: 'A fuel surcharge of eight per cent (8%) of the base rate applies to every invoice.',
          },
          {
            number: '4.5',
            text: 'The rates in Schedule 1 [[price|shall not increase by more than three per cent (3%) in any Contract Year]].',
          },
        ],
      },
      {
        id: 'secrecy',
        heading: '8. Confidentiality',
        clauses: [
          {
            number: '8.1',
            text: 'Each party shall keep the other’s Confidential Information secret during this Agreement and for five (5) years after it ends.',
          },
        ],
      },
    ],
  },
  {
    sections: [
      {
        id: 'liability',
        heading: '9. Liability',
        clauses: [
          {
            number: '9.1',
            text: 'Subject to clause 9.3, the Supplier’s total liability under this Agreement shall not exceed [[cap|the Fees paid in the three (3) months]] before the event giving rise to the claim.',
          },
          {
            number: '9.2',
            text: 'Neither party is liable for loss of profit, or for any indirect or consequential loss.',
          },
        ],
      },
      {
        id: 'exit',
        heading: '11. Termination',
        clauses: [
          {
            number: '11.1',
            text: 'Either party may end this Agreement at any time [[exit|by giving not less than sixty (60) days’ written notice]] to the other.',
          },
        ],
      },
      {
        id: 'term',
        heading: '12. Term and renewal',
        clauses: [
          {
            number: '12.1',
            text: 'This Agreement starts on the date above and runs for an Initial Term of twelve (12) months.',
          },
          {
            number: '12.2',
            text: 'Each renewal period is a Contract Year for the purposes of clause 4.5.',
          },
          {
            number: '12.3',
            text: 'At the end of the Initial Term, this Agreement shall [[renewal|renew automatically for successive periods of twelve (12) months]].',
          },
        ],
      },
      {
        id: 'law',
        heading: '15. Governing law',
        clauses: [{ number: '15.1', text: 'This Agreement is governed by the law of England and Wales.' }],
      },
    ],
  },
];

interface Frame {
  selected: string | null;
  /** The verdicts a person changed. */
  verdicts: Record<string, EvidenceVerdict>;
  sent: boolean;
}

const START: Frame = { selected: 'payment', verdicts: {}, sent: false };

const STATES: Record<string, Frame> = {
  fail: { selected: 'cap', verdicts: {}, sent: false },
  looked: { selected: 'renewal', verdicts: {}, sent: false },
  nowhere: { selected: 'insurance', verdicts: {}, sent: false },
  changed: { selected: 'renewal', verdicts: { renewal: 'fail' }, sent: false },
  sent: { selected: null, verdicts: { renewal: 'fail' }, sent: true },
};

/** The width the part is drawn at on a home card, before the card shrinks it. */
const TILE_WIDE = 820;

export function EvidencePaneDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
  from,
}: {
  /** "play", or one state: "fail", "looked", "nowhere", "changed", "sent". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "walk" opens a few rules and changes one by itself, for a recording. */
  auto?: string;
  /** "tile" draws the part at full width and shrinks it, for a home card. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}`;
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

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  useEffect(() => {
    clear();
    put(first);
    if (state || auto !== 'walk') return clear;
    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLButtonElement>(selector)[index]?.click();
    // From a card's still the price cap is already open, so the walk starts at the next rule.
    const ahead = first.selected === 'cap' ? 2300 : 0;
    if (!ahead) later(1300, () => press('.ev-row', 2));
    later(3600 - ahead, () => press('.ev-row', 4));
    later(5600 - ahead, () => press('.ev-pop .ev-choice', 1));
    later(7400 - ahead, () => press('.ev-step', 1));
    return clear;
  }, [first, state, nonce, auto, clear, later, put]);

  const part = (
    <EvidencePane
      key={shot}
      title="Contract check"
      subtitle="Supply agreement, Halden Freight"
      checks={CHECKS}
      pages={PAGES}
      docName="Supply agreement · Halden Freight Ltd"
      docTitle="Supply Agreement"
      docLede="Between Mercer Home Ltd and Halden Freight Ltd, 3 March 2026"
      selected={frame.selected}
      onSelect={(selected) => put({ ...now.current, selected })}
      verdicts={frame.verdicts}
      onVerdictsChange={(verdicts) => put({ ...now.current, verdicts })}
      sent={frame.sent}
      onSend={() => put({ ...now.current, sent: true })}
      still={Boolean(state) && frozen}
      arrive={from === undefined}
    />
  );

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      {variant === 'tile' ? <div style={{ width: TILE_WIDE, zoom: 440 / TILE_WIDE }}>{part}</div> : part}
    </div>
  );
}
