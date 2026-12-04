'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { CodeChange, type CodeFile, type CodeState } from './code-change';

import './demo.css';

const QUESTION = 'Halden Freight’s invoices come out a cent off now and then. Can you fix it?';
const LINE =
  'VAT was rounded once on the whole invoice, so the lines could miss the total by a cent. This rounds it on each line.';

const TITLE = 'Round VAT on each line';
const DETAIL = 'billing-api on main';

const FILES: CodeFile[] = [
  {
    name: 'invoice.ts',
    lines: [
      { kind: 'kept', at: 1, text: "import { vatOn } from './tax';" },
      { kind: 'kept', at: 2, text: "import type { Invoice } from './types';" },
      {
        kind: 'unchanged',
        from: 3,
        lines: [
          '',
          'export function dueDate(issued: Date) {',
          '  const due = new Date(issued);',
          '  due.setDate(due.getDate() + 30);',
          '  return due;',
          '}',
          '',
          'export function number(invoice: Invoice) {',
          '  const year = invoice.issued.getFullYear();',
          "  return ['HF', year, invoice.seq].join('-');",
          '}',
          '',
        ],
      },
      { kind: 'added', at: 15, text: '/** VAT is rounded on each line, so the' },
      { kind: 'added', at: 16, text: ' * lines always add up to the total. */' },
      { kind: 'kept', at: 17, text: 'export function totals(invoice: Invoice) {' },
      { kind: 'kept', at: 18, text: '  let net = 0;' },
      { kind: 'added', at: 19, text: '  let vat = 0;' },
      { kind: 'kept', at: 20, text: '  for (const line of invoice.lines) {' },
      { kind: 'removed', text: '    net += line.qty * line.cents;' },
      { kind: 'added', at: 21, text: '    const cents = line.qty * line.cents;' },
      { kind: 'added', at: 22, text: '    net += cents;' },
      { kind: 'added', at: 23, text: '    vat += vatOn(cents);' },
      { kind: 'kept', at: 24, text: '  }' },
      { kind: 'removed', text: '  const vat = Math.round(vatOn(net));' },
      { kind: 'kept', at: 25, text: '  return { net, vat, gross: net + vat };' },
      { kind: 'kept', at: 26, text: '}' },
    ],
  },
  {
    name: 'tax.ts',
    lines: [
      { kind: 'kept', at: 1, text: 'export const VAT_RATE = 0.21;' },
      { kind: 'kept', at: 2, text: '' },
      { kind: 'kept', at: 3, text: '/** VAT on an amount in cents. */' },
      { kind: 'kept', at: 4, text: 'export function vatOn(cents: number) {' },
      { kind: 'removed', text: '  return cents * VAT_RATE;' },
      { kind: 'added', at: 5, text: '  return Math.round(cents * VAT_RATE);' },
      { kind: 'kept', at: 6, text: '}' },
    ],
  },
];

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** How long writing the files takes. */
const APPLY_MS = 800;
/** How long the copy key says so. */
const COPIED_MS = 2400;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  state: CodeState;
  expanded: boolean;
  copied: boolean;
}

const START: Frame = { out: 0, card: false, state: 'proposed', expanded: false, copied: false };
const WHOLE: Frame = { ...START, out: LINE.length, card: true };

const STATES: Record<string, Frame> = {
  proposed: WHOLE,
  expanded: { ...WHOLE, expanded: true },
  applied: { ...WHOLE, state: 'applied' },
  conflict: { ...WHOLE, state: 'conflict' },
};

/** The apply film, once the card is whole: a look at the change, then Apply. */
const APPLY_AT = 1800;
/** The review film: the other file, back, then the lines the change leaves alone. */
const TAX_AT = 1300;
const BACK_AT = 3100;
const OPEN_AT = 4300;

export function CodeChangeDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "proposed", "expanded", "applied", "conflict". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "apply" presses Apply; "review" looks at the other file, comes back and opens the unchanged lines. */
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

    if (auto === 'apply') later(ready + APPLY_AT, () => press('.cd-key[data-main="true"]'));
    if (auto === 'review') {
      later(ready + TAX_AT, () => press('.cd-tab:nth-child(2)'));
      later(ready + BACK_AT, () => press('.cd-tab:nth-child(1)'));
      later(ready + OPEN_AT, () => press('.cd-more'));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;

  return (
    <div key={shot} ref={stage} className="cdd" data-alone={alone} data-still={still}>
      {!alone && <div className="cdd-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="cdd-turn">
        {!alone && frame.out > 0 && (
          <p className="cdd-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="cdd-caret" />
                <span className="cdd-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <CodeChange
            title={TITLE}
            detail={DETAIL}
            files={FILES}
            state={frame.state}
            changed="invoice.ts"
            expanded={frame.expanded}
            copied={frame.copied}
            onCopy={() => {
              put({ ...now.current, copied: true });
              later(COPIED_MS, () => put({ ...now.current, copied: false }));
            }}
            onApply={() => {
              put({ ...now.current, state: 'applying' });
              later(APPLY_MS, () => put({ ...now.current, state: 'applied' }));
            }}
            onUndo={() => put({ ...now.current, state: 'proposed' })}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
