'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, Undo2 } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './show-the-math.css';

export interface MathLine {
  id: string;
  /** What the line is: "Fuel surcharge". */
  label: string;
  /** How it was worked out, short: "8% of €10,080.00". */
  working: string;
  /** What it adds to the figure. A credit is negative. */
  amount: number;
  /** The rule it comes from: "§4.3". */
  rule: string;
  /** The words of that rule, quoted when the line is opened. */
  quote: string;
  /** False for a line the agent ruled out. */
  counted: boolean;
  /** Why the agent ruled it out, in one line. Only on a line it ruled out. */
  why?: string;
}

export interface ShowTheMathProps {
  /** Without it, `words.title`. */
  title?: string;
  /** "November · invoice HF-1182" */
  subtitle?: string;
  lines: MathLine[];
  /** Writes an amount as it should read. Without it, `words.format`. */
  format?: (amount: number) => string;
  /** The lines a person moved, by id: true counts a line the agent ruled out, false leaves out one it counted. */
  defaultMoved?: Record<string, boolean>;
  /**
   * The id of the line that starts open. Several lines can be open: each stays so until its row is pressed again, or
   * until it moves to the other list, where it arrives shut.
   */
  defaultOpen?: string | null;
  /** True to start with the ruled-out lines shown. */
  defaultShowRuled?: boolean;
  onChange?: (counted: string[], total: number) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  title: 'Figure',
  /** Writes an amount: two decimals, a minus sign in front of a credit. */
  format: (amount: number) =>
    `${amount < 0 ? '−' : ''}${Math.abs(amount).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  ruledOut: 'Ruled out',
  agentSaid: (figure: string) => `Agent said ${figure}`,
  reset: 'Reset',
  count: 'Count it',
  leave: 'Leave it out',
  added: 'Added by you',
  left: 'Left out by you',
};

/** One digit that rolls to the next: in from above when the number falls, in from below when it rises. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }

  return (
    <span className="sm-roll" style={{ '--sm-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="sm-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="sm-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** Text in which only the digit that changed moves. The words around it stay where they are. */
function Digits({ text }: { text: string }) {
  const pieces = text.split(/(\d)/).filter(Boolean);
  return (
    <>
      {pieces.map((piece, index) => {
        // Counted from the right, so a digit keeps its piece while the number in front of it grows.
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? <Digit key={place} value={piece} /> : <span key={place}>{piece}</span>;
      })}
    </>
  );
}

function Fold({ open, className, children }: { open: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={className ? `sm-fold ${className}` : 'sm-fold'} data-open={open}>
      <div className="sm-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

export function ShowTheMath({
  title: ownTitle,
  subtitle,
  lines,
  format: ownFormat,
  defaultMoved = {},
  defaultOpen = null,
  defaultShowRuled = false,
  onChange,
  words: ownWords,
  still = false,
}: ShowTheMathProps) {
  const words = { ...WORDS, ...ownWords };
  const title = ownTitle ?? words.title;
  const format = ownFormat ?? words.format;
  const base = useId();
  const [moved, setMoved] = useState<Record<string, boolean>>(defaultMoved);
  // A line opened by hand never shuts another: the one above it would close, and the line just pressed would jump up
  // under the pointer.
  const [opened, setOpened] = useState<string[]>(defaultOpen === null ? [] : [defaultOpen]);
  const [showRuled, setShowRuled] = useState(defaultShowRuled);
  const root = useRef<HTMLDivElement>(null);
  // A pressed key folds away with its line, so the keyboard follows the line to its new place, or goes to the figure.
  const refocus = useRef<{ id: string; place: 'in' | 'out' } | 'figure' | null>(null);
  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  useEffect(() => {
    const want = refocus.current;
    const node = root.current;
    refocus.current = null;
    if (!want || !node) return;
    let target = node.querySelector<HTMLElement>(
      want === 'figure' ? '.sm-figure' : `[data-id="${want.id}"] .sm-row[data-place="${want.place}"]`,
    );
    // A line moved out while the ruled-out list is shut: the toggle that opens it.
    if (target?.closest('[inert]')) target = node.querySelector<HTMLElement>('.sm-ruled');
    target?.focus({ preventScroll: true });
  }, [moved]);

  const counts = (line: MathLine) => moved[line.id] ?? line.counted;
  const total = lines.filter(counts).reduce((sum, line) => sum + line.amount, 0);
  const agentTotal = lines.filter((line) => line.counted).reduce((sum, line) => sum + line.amount, 0);
  const changed = Object.keys(moved).length > 0;
  const ruled = lines.filter((line) => !counts(line));

  // A moved line folds away under the pointer and the lines below slide up: the tail of the press must not move the
  // one that took its place.
  const press = usePress(moved);
  // A moved line arrives in its new place shut.
  const shut = (ids: string[]) => setOpened((now) => now.filter((id) => !ids.includes(id)));

  const move = (event: { detail: number }, line: MathLine, count: boolean) =>
    press(event, () => {
      if (holdsFocus()) refocus.current = { id: line.id, place: count ? 'in' : 'out' };
      // Moving a line back to where the agent had it is no change.
      const next = { ...moved };
      if (count === line.counted) delete next[line.id];
      else next[line.id] = count;
      setMoved(next);
      shut([line.id]);
      const ids = lines.filter((item) => next[item.id] ?? item.counted).map((item) => item.id);
      onChange?.(
        ids,
        lines.filter((item) => ids.includes(item.id)).reduce((sum, item) => sum + item.amount, 0),
      );
    });

  const reset = (event: { detail: number }) =>
    press(event, () => {
      if (holdsFocus()) refocus.current = 'figure';
      setMoved({});
      shut(Object.keys(moved));
      onChange?.(
        lines.filter((line) => line.counted).map((line) => line.id),
        agentTotal,
      );
    });

  /** One line of the working: what it is and what it adds, and under them how it was worked out and the rule. */
  const row = (line: MathLine, place: 'in' | 'out', index: number) => {
    const isOpen = opened.includes(line.id);
    const yours = line.id in moved;
    const bodyId = `${base}-${place}-${line.id}`;
    return (
      <div className="sm-item" data-id={line.id} data-open={isOpen} style={{ '--sm-i': index } as CSSProperties}>
        <button
          type="button"
          className="sm-row"
          data-place={place}
          aria-expanded={isOpen}
          aria-controls={bodyId}
          onClick={() =>
            setOpened((now) => (now.includes(line.id) ? now.filter((id) => id !== line.id) : [...now, line.id]))
          }
        >
          <span className="sm-label">
            {line.label}
            <ChevronDown className="sm-chev" data-open={isOpen} aria-hidden />
          </span>
          <span className="sm-amount">{format(line.amount)}</span>
          <span className="sm-working">
            {place === 'out' && !yours ? line.why : line.working}
            <span className="sm-rule">{line.rule}</span>
            {yours && <span className="sm-yours">{place === 'in' ? words.added : words.left}</span>}
          </span>
        </button>
        <Fold open={isOpen}>
          <div id={bodyId} className="sm-body">
            <div className="sm-box">
              <blockquote className="sm-quote">
                <span className="sm-num">{line.rule.replace('§', '')}</span>
                {line.quote}
              </blockquote>
              <div className="sm-box-foot">
                {place === 'out' && <span className="sm-would">{line.working}</span>}
                <button type="button" className="sm-key" onClick={(event) => move(event, line, place === 'out')}>
                  {place === 'out' ? words.count : words.leave}
                </button>
              </div>
            </div>
          </div>
        </Fold>
      </div>
    );
  };

  return (
    <div ref={root} className="sm" data-still={still} onKeyDown={holdOnce}>
      <div className="sm-title">{title}</div>
      {subtitle && <div className="sm-sub">{subtitle}</div>}

      {/* The figure, then the working that adds up to it. */}
      <div className="sm-figure" role="status" tabIndex={-1}>
        <Digits text={format(total)} />
      </div>
      <Fold open={changed}>
        <div className="sm-was">
          {words.agentSaid(format(agentTotal))}
          <button type="button" className="sm-reset" onClick={reset}>
            <Undo2 aria-hidden />
            {words.reset}
          </button>
        </div>
      </Fold>

      <ul className="sm-list">
        {lines.map((line, index) => (
          <li key={line.id} className="sm-slot">
            <Fold open={counts(line)}>{row(line, 'in', index)}</Fold>
          </li>
        ))}
      </ul>

      {/* What the agent left out, and why. The place a wrong figure hides. */}
      <button
        type="button"
        className="sm-ruled"
        aria-expanded={showRuled}
        aria-controls={`${base}-ruled`}
        onClick={() => setShowRuled((value) => !value)}
      >
        {words.ruledOut}
        <span className="sm-ruled-count">
          <Digits text={String(ruled.length)} />
        </span>
        <ChevronDown className="sm-ruled-chev" data-open={showRuled} aria-hidden />
      </button>
      <Fold open={showRuled} className="sm-fold-out">
        <ul id={`${base}-ruled`} className="sm-list sm-list-out">
          {lines.map((line, index) => (
            <li key={line.id} className="sm-slot">
              <Fold open={!counts(line)}>{row(line, 'out', index)}</Fold>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  );
}
