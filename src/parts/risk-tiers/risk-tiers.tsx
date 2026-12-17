'use client';

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './risk-tiers.css';

export interface RiskTier {
  id: string;
  icon: ReactNode;
  /** The tier's name, for example "Ran on its own". */
  name: string;
  /** The latest action in this tier. */
  note: string;
  count: number;
}

export interface RiskAsk {
  /** The risky action, for example "Refund €1,240.00 to Northwind Ltd". */
  title: string;
  /** The rule that stopped it, for example "Over your €500 limit". */
  why: string;
  /** What is at stake, in red on a strip that hangs under the box, for example "Cannot be undone". */
  warning?: string;
}

export type RiskDecision = 'approved' | 'declined';

export interface RiskTiersProps {
  /** Words before the total, for example "Today". */
  heading: string;
  /** The tiers that never stop for a person, safest first. */
  tiers: RiskTier[];
  /** The action that waits. Leave out while nothing waits. */
  ask?: RiskAsk | null;
  decision?: RiskDecision | null;
  /** The line under "Approved by you" or "Declined by you". */
  decidedNote?: string;
  /**
   * Called once: more presses, on either key, are ignored until `decision` or `ask` changes or the promise it returns
   * settles. Return the request's promise, so a failed one can be pressed again. So does onDecline.
   */
  onApprove?: () => void | Promise<unknown>;
  onDecline?: () => void | Promise<unknown>;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  /** After the heading: "Today, 41 actions". */
  actions: 'actions',
  /** The heading line, with the count that rolls. The total is there to pick the word for one. */
  line: (heading: string, count: ReactNode, total: number, actions: string): ReactNode => (
    <>
      {heading}, {count}
      {` ${actions}`}
    </>
  ),
  /** The same line, for a screen reader. */
  label: (heading: string, total: number, actions: string) => `${heading}, ${total} ${actions}`,
  running: 'Running',
  done: 'Done',
  waits: 'Waits for you',
  approve: 'Approve',
  decline: 'Decline',
  approved: 'Approved by you',
  declined: 'Declined by you',
};

/** One digit that rolls to the next: in from below when the number rises, in from above when it falls. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }

  return (
    <span className="ra-roll" style={{ '--ra-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ra-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ra-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** A count in which only the digit that changed moves. */
function Count({ value }: { value: number }) {
  const digits = [...String(value)];
  // Counted from the right, so a digit keeps its place while the number in front of it grows.
  return (
    <>
      {digits.map((digit, index) => (
        <Digit key={digits.length - index} value={digit} />
      ))}
    </>
  );
}

/** Words that change in place: the old ones fade out as the new ones fade in. Nothing moves. */
function Swap({ text }: { text: string }) {
  const [now, setNow] = useState({ text, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);

  if (text !== now.text) {
    setGone(now.text);
    setNow({ text, turn: now.turn + 1 });
  }

  return (
    <span className="ra-swap">
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ra-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ra-swap-now" data-fresh={now.turn > 0}>
        {now.text}
      </span>
    </span>
  );
}

export function RiskTiers({
  heading,
  tiers,
  ask,
  decision,
  decidedNote,
  onApprove,
  onDecline,
  words: ownWords,
  still = false,
}: RiskTiersProps) {
  const words = { ...WORDS, ...ownWords };
  const root = useRef<HTMLElement>(null);
  const decided = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  const waiting = Boolean(ask) && !decision;
  const total = tiers.reduce((sum, tier) => sum + tier.count, 0) + (ask ? 1 : 0);
  const status = waiting ? 'waiting' : decision ? 'done' : 'running';
  // The amber box says what waits, so the pill steps aside until it is answered.
  const pill = decision ? words.done : words.running;

  const press = usePress(waiting && ask && [ask.title, ask.why].join('\n'));
  // The keys fold away once pressed, so a keyboard user who pressed one lands on the answer.
  const answer = (act?: () => void | Promise<unknown>) => (event: MouseEvent) => {
    if (!waiting) return;
    press(event, () => {
      refocus.current = Boolean(root.current?.contains(document.activeElement));
      return act?.();
    });
  };

  useEffect(() => {
    if (!decision || !refocus.current) return;
    refocus.current = false;
    const at = document.activeElement;
    if (!at || at === document.body || root.current?.contains(at)) decided.current?.focus({ preventScroll: true });
  }, [decision]);

  return (
    <section
      ref={root}
      className="ra"
      data-still={still}
      aria-label={words.label(heading, total, words.actions)}
      onKeyDown={holdOnce}
    >
      <header className="ra-head">
        <div className="ra-title">{words.line(heading, <Count value={total} />, total, words.actions)}</div>
        <div className="ra-pill" data-status={status} aria-hidden={waiting} aria-live="polite">
          {pill}
        </div>
      </header>

      {tiers.map((tier, index) => (
        <div key={tier.id} className="ra-row" data-line={index > 0}>
          <span className="ra-disc">{tier.icon}</span>
          <div className="ra-words">
            <div className="ra-name">{tier.name}</div>
            <div className="ra-note">
              <Swap text={tier.note} />
            </div>
          </div>
          <div className="ra-count">
            <Count value={tier.count} />
          </div>
        </div>
      ))}

      <div className="ra-fold" data-open={waiting}>
        <div className="ra-fold-in" inert={!waiting}>
          {ask && (
            <div className="ra-ask-shell" data-warn={Boolean(ask.warning)} role={waiting ? 'alert' : undefined}>
              <div className="ra-ask">
                <div className="ra-ask-label">{words.waits}</div>
                <div className="ra-ask-title">{ask.title}</div>
                <div className="ra-ask-why">{ask.why}</div>
                <div className="ra-ask-actions">
                  <button type="button" className="ra-key" tabIndex={waiting ? 0 : -1} onClick={answer(onApprove)}>
                    {words.approve}
                  </button>
                  <button type="button" className="ra-key" tabIndex={waiting ? 0 : -1} onClick={answer(onDecline)}>
                    {words.decline}
                  </button>
                </div>
              </div>
              {ask.warning && <p className="ra-ask-strip">{ask.warning}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="ra-fold" data-open={Boolean(decision)}>
        <div className="ra-fold-in">
          {decision && (
            <div ref={decided} className="ra-row" data-line data-answer tabIndex={-1}>
              <span className="ra-disc" data-tone={decision}>
                {decision === 'approved' ? <Check /> : <X />}
              </span>
              <div className="ra-words">
                <div className="ra-name">{decision === 'approved' ? words.approved : words.declined}</div>
                {decidedNote && <div className="ra-note">{decidedNote}</div>}
              </div>
              <div className="ra-count">1</div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
