'use client';

import { ChevronDown, Minus, Pencil, Plus, Undo2, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

import { CornerGlow, holdOnce, usePress } from '@/parts/kit/ui';

import './order-summary.css';

export interface OrderLine {
  id: string;
  /** "Matte paper, A3". */
  name: string;
  /** What one is and what it costs, as the app writes it: "250 sheets, €38.90 each". */
  detail?: string;
  quantity: number;
  /** What the line costs at this quantity, as the app writes it: "€155.60". */
  price: string;
  /** Taken out by the person: it keeps its place as one quiet line with Undo, until the order is paid. */
  removed?: boolean;
}

/** Every amount as the app writes it. The part does no sums: the app works them out again after each change. */
export interface OrderTotals {
  subtotal: string;
  delivery: string;
  vat: string;
  total: string;
}

/** Being checked, the charge under way, paid, turned down by the bank, or called off. */
export type OrderState = 'review' | 'paying' | 'paid' | 'declined' | 'cancelled';

export interface OrderSummaryProps {
  /** What the order is: "Paper and ink reorder". */
  title: string;
  /** Where it came from: "For Okapi Print Studio, from your February list". */
  detail?: string;
  lines: OrderLine[];
  totals: OrderTotals;
  /** Where it goes, as one line: "14 Kiln Yard, Lindenmoor". */
  shipTo: string;
  /** What pays: "Card ending 4417". */
  payWith: string;
  /** The number the shop gives the order once paid: "OK-20418". */
  orderId?: string;
  state: OrderState;
  /** The most of one thing. The fewest is 1: below that, the line comes out with ×. */
  most?: number;
  onQuantity?: (id: string, quantity: number) => void;
  onRemove?: (id: string) => void;
  onRestore?: (id: string) => void;
  onChangeShipTo?: () => void;
  onChangePayWith?: () => void;
  /**
   * Called once with the exact total the key showed when it was pressed. Return the request and the key takes no second
   * press until it has settled.
   */
  onPay?: (total: string) => void | Promise<unknown>;
  onCancel?: () => void;
  /** Undoes a cancel: the order comes back as it was. */
  onReopen?: () => void;
  /** The main key once the bank said no. Leave out to use onChangePayWith. */
  onAnotherCard?: () => void | Promise<unknown>;
  /** Paid, the order folds into one row that opens on a press. True to start with it open. */
  defaultOpen?: boolean;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  subtotal: 'Subtotal',
  delivery: 'Delivery',
  vat: 'VAT',
  total: 'Total',
  shipTo: 'Ship to',
  payWith: 'Pay with',
  changeShipTo: 'Change address',
  changePayWith: 'Change card',
  cancel: 'Cancel',
  /** The word before the total on the main key: "Pay €412.60". */
  pay: 'Pay',
  paying: 'Paying…',
  paid: 'Paid',
  /** The row that names the order, in the paid order once it is opened. */
  receipt: 'Receipt sent',
  declined: 'Your bank declined it.',
  nothingCharged: 'Nothing was charged.',
  anotherCard: 'Use another card',
  cancelled: 'Order cancelled',
  cancelledNote: 'Nothing was charged',
  undo: 'Undo',
  removed: 'Removed',
  remove: 'Remove',
  removeLabel: (name: string) => `Remove ${name}`,
  restoreLabel: (name: string) => `Put ${name} back`,
  fewer: 'One fewer',
  more: 'One more',
  least: 'At least 1: remove it with ×',
  atMost: (most: number) => `At most ${most}`,
  quantityOf: (name: string) => `How many: ${name}`,
  empty: 'Nothing left to pay for. Put something back first.',
  /** Read once on each change. */
  saidQuantity: (name: string, quantity: number, total: string) => `${name}: ${quantity}. Total ${total}.`,
  saidRemoved: (name: string, total: string) => `${name} removed. Total ${total}.`,
  saidRestored: (name: string, total: string) => `${name} put back. Total ${total}.`,
  saidShipTo: (shipTo: string) => `Ships to ${shipTo}.`,
  saidPayWith: (payWith: string) => `Pays with ${payWith}.`,
  saidPaying: (total: string) => `Paying ${total}.`,
  saidPaid: (orderId: string) => `Paid. Order ${orderId}. Receipt sent.`,
  saidDeclined: 'Your bank declined it. Nothing was charged. Use another card.',
  saidCancelled: 'Order cancelled. Nothing was charged.',
  saidReopened: (total: string) => `Order back. Total ${total}.`,
};

type Words = typeof WORDS;

const STEPS: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };
/** How long the order takes to fold away once paid, in ms. */
const FOLD_MS = 320;

/**
 * An order the agent put together, to check and pay: the lines with their counts, what it all comes to, where it goes
 * and what pays. The main key always names the exact total, and nothing is charged until it is pressed.
 */
export function OrderSummary({
  title,
  detail,
  lines,
  totals,
  shipTo,
  payWith,
  orderId = '',
  state,
  most = 99,
  onQuantity,
  onRemove,
  onRestore,
  onChangeShipTo,
  onChangePayWith,
  onPay,
  onCancel,
  onReopen,
  onAnotherCard,
  defaultOpen = false,
  still = false,
  words: ownWords,
}: OrderSummaryProps) {
  const words: Words = { ...WORDS, ...ownWords };
  const locked = state === 'paying' || state === 'paid' || state === 'cancelled';
  const busy = state === 'paying';
  const paid = state === 'paid';
  const cancelled = state === 'cancelled';
  // Paid, the whole order folds away behind one row: nothing on it can change any more.
  const [opened, setOpened] = useState(defaultOpen);
  const bodyId = useId();
  const kept = lines.filter((line) => !line.removed);
  const [empty, setEmpty] = useState(false);
  const note = state === 'declined' ? 'declined' : empty && kept.length === 0 && state === 'review' ? 'empty' : null;

  const root = useRef<HTMLDivElement>(null);
  const mainKey = useRef<HTMLButtonElement>(null);
  const said = useRef<HTMLDivElement>(null);
  const paidRow = useRef<HTMLButtonElement>(null);
  // Whether a person paid, and not a script: only then may the page be moved.
  const byHand = useRef(false);

  // Said once on a change, never on the first draw.
  const snapshot = `${state}|${lines.map((line) => `${line.id}:${line.quantity}:${line.removed ? 1 : 0}`).join(',')}|${shipTo}|${payWith}`;
  const [heard, setHeard] = useState({ snapshot, lines, state, shipTo, payWith, line: '' });
  if (heard.snapshot !== snapshot) {
    let line = '';
    if (state === 'paid') line = words.saidPaid(orderId);
    else if (state === 'paying') line = words.saidPaying(totals.total);
    else if (state === 'cancelled') line = words.saidCancelled;
    else if (state === 'declined' && heard.state !== 'declined') line = words.saidDeclined;
    else if (heard.state === 'cancelled') line = words.saidReopened(totals.total);
    else {
      const moved = lines.find((now) => {
        const was = heard.lines.find((item) => item.id === now.id);
        return was && (was.quantity !== now.quantity || Boolean(was.removed) !== Boolean(now.removed));
      });
      const was = moved && heard.lines.find((item) => item.id === moved.id);
      if (moved && was && Boolean(was.removed) !== Boolean(moved.removed)) {
        line = moved.removed
          ? words.saidRemoved(moved.name, totals.total)
          : words.saidRestored(moved.name, totals.total);
      } else if (moved) line = words.saidQuantity(moved.name, moved.quantity, totals.total);
      else if (heard.payWith !== payWith) line = words.saidPayWith(payWith);
      else if (heard.shipTo !== shipTo) line = words.saidShipTo(shipTo);
    }
    setHeard({ snapshot, lines, state, shipTo, payWith, line });
  }

  // What held focus, kept when the control is taken out from under it.
  const held = useRef<HTMLElement | null>(null);
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    held.current = event.target;
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    // A control taken away or folded shut loses focus too: that is not the person leaving the card.
    if (event.target.isConnected && event.target.closest('[inert]') === null) held.current = null;
  };

  // A control that leaves takes focus only to the next thing on the card, never to the page: × to its line's Undo and
  // back, the keys to the line that says what happened.
  const removedNow = lines.map((line) => (line.removed ? '1' : '0')).join('');
  useLayoutEffect(() => {
    const card = root.current;
    const was = held.current;
    if (!card || still || !was) return;
    if (was.isConnected && was.closest('[inert]') === null) return;
    const active = document.activeElement;
    if (active && active !== document.body && !card.contains(active)) return;
    const row = was.closest<HTMLElement>('[data-line]');
    const now = row && card.contains(row) ? row : null;
    const target =
      state === 'paid'
        ? paidRow.current
        : state === 'cancelled'
          ? said.current
          : now && !locked
            ? now.querySelector<HTMLElement>(now.dataset.removed === 'true' ? '.os-restore' : '.os-remove')
            : mainKey.current;
    target?.focus({ preventScroll: true });
  }, [state, removedNow, locked, still]);

  // On a small screen the top of a long order can be scrolled away, and the row it folds into with it. Once the fold
  // has closed the row is brought back on screen. Where it shows already, nothing moves.
  useEffect(() => {
    if (state !== 'paid' || !byHand.current) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(
      () => paidRow.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }),
      FOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [state]);

  // The keys under the order stand in one place and change what they do: the second click on Use another card, or on
  // Undo, must never pay. Pay names the total, so a new total makes it a new key too.
  const press = usePress(`${state} ${totals.total}`);
  const pay = (event: MouseEvent<HTMLButtonElement>) => {
    if (state === 'declined') {
      press(event, () => (onAnotherCard ?? onChangePayWith)?.());
      return;
    }
    if (state !== 'review') return;
    if (kept.length === 0) {
      // Never a key that does nothing: pressed with nothing left, it says so and goes to what would put a line back.
      setEmpty(true);
      const back = root.current?.querySelectorAll<HTMLElement>('.os-restore');
      back?.[back.length - 1]?.focus({ preventScroll: true });
      return;
    }
    press(event, () => {
      setEmpty(false);
      byHand.current = event.isTrusted;
      return onPay?.(totals.total);
    });
  };

  const fill = (index: number) => ({ '--os-i': index }) as CSSProperties;
  const after = lines.length + 1;

  return (
    <div
      ref={root}
      className="os"
      data-state={state}
      data-locked={locked}
      data-still={still}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={holdOnce}
    >
      {/* Its corner glows while the order waits for Pay. Paid, one wave of colour rises from where Pay was. */}
      <CornerGlow on={state === 'review'} />
      <span className="kit-light" data-on={paid} aria-hidden />

      {/* Paid, this row is the card: what was paid, and a press opens what it was for. */}
      <div className="os-fold os-paid-fold" data-open={paid} inert={!paid}>
        <div className="os-fold-in">
          <button
            ref={paidRow}
            type="button"
            className="os-paid"
            aria-expanded={opened}
            aria-controls={bodyId}
            onClick={() => setOpened(!opened)}
          >
            {paid && (
              <svg className="os-tick" viewBox="0 0 16 16" aria-hidden>
                <path className="os-check" d="M3.6 8.3l2.7 2.7 5.6-5.9" />
              </svg>
            )}
            <span className="os-paid-words">
              {words.paid} <span className="os-paid-total">{totals.total}</span>
            </span>
            <ChevronDown className="os-chev" data-open={opened} aria-hidden />
          </button>
        </div>
      </div>

      <div className="os-fold" data-open={!paid || opened} inert={paid && !opened}>
        <div className="os-fold-in">
          <div className="os-head os-fill" style={fill(0)}>
            <div className="os-title">{title}</div>
            {detail && <div className="os-detail">{detail}</div>}
          </div>
        </div>
      </div>

      {/* Called off, the order folds away under its title and one line says so. */}
      <div
        id={bodyId}
        className="os-fold"
        data-open={!cancelled && (!paid || opened)}
        inert={cancelled || (paid && !opened)}
      >
        <div className="os-fold-in">
          <div className="os-lines">
            {lines.map((line, index) => (
              <Line
                key={line.id}
                line={line}
                index={index + 1}
                gone={paid && Boolean(line.removed)}
                locked={locked}
                most={most}
                words={words}
                onQuantity={onQuantity}
                onRemove={(id) => {
                  setEmpty(false);
                  onRemove?.(id);
                }}
                onRestore={(id) => {
                  setEmpty(false);
                  onRestore?.(id);
                }}
              />
            ))}
          </div>

          <div className="os-sums os-fill" style={fill(after)}>
            <div className="os-sum">
              <span className="os-sum-label">{words.subtotal}</span>
              <Figure text={totals.subtotal} />
            </div>
            <div className="os-sum">
              <span className="os-sum-label">{words.delivery}</span>
              <Figure text={totals.delivery} />
            </div>
            <div className="os-sum">
              <span className="os-sum-label">{words.vat}</span>
              <Figure text={totals.vat} />
            </div>
            <div className="os-sum os-total">
              <span className="os-sum-label">{words.total}</span>
              <Figure text={totals.total} />
            </div>
          </div>

          <div className="os-rows os-fill" style={fill(after + 1)}>
            <Row
              label={words.shipTo}
              value={shipTo}
              tip={words.changeShipTo}
              locked={locked}
              onChange={onChangeShipTo}
            />
            <Row
              label={words.payWith}
              value={payWith}
              tip={words.changePayWith}
              locked={locked}
              onChange={onChangePayWith}
            />
            {orderId && (
              <div className="os-fold" data-open={paid} inert={!paid}>
                <div className="os-fold-in">
                  <Row label={words.receipt} value={orderId} locked />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="os-foot os-fill" data-paid={paid} inert={paid} style={fill(after + 2)}>
        {!cancelled ? (
          <div className="os-keys">
            {/* Once the charge has started there is nothing left to cancel: the key goes, it is not left dimmed. */}
            <button
              type="button"
              className="os-key"
              data-gone={busy || paid}
              inert={busy || paid}
              onClick={(event) => press(event, () => onCancel?.())}
            >
              {words.cancel}
            </button>
            {/* The key names the exact total and turns into the next thing it can do. It is never greyed. */}
            <button
              ref={mainKey}
              type="button"
              className="os-key"
              data-main="true"
              aria-busy={busy || paid || undefined}
              onClick={pay}
            >
              <span key={busy || paid ? 'paying' : state === 'declined' ? 'another' : 'pay'} className="os-swap">
                {busy || paid ? (
                  words.paying
                ) : state === 'declined' ? (
                  words.anotherCard
                ) : (
                  <>
                    <span>{words.pay}</span>
                    <Figure text={totals.total} />
                  </>
                )}
              </span>
            </button>
          </div>
        ) : (
          <div className="os-line">
            {/* The words the status line has said: focus lands here when the keys under it go. */}
            <div ref={said} className="os-said" tabIndex={-1}>
              <span className="os-said-words">{words.cancelled}</span>
              <span className="os-said-note">{words.cancelledNote}</span>
            </div>
            {onReopen && (
              <button
                type="button"
                className="os-key"
                data-size="small"
                onClick={(event) => press(event, () => onReopen())}
              >
                <Undo2 aria-hidden />
                {words.undo}
              </button>
            )}
          </div>
        )}
      </div>

      {/* One line under the keys, so they stay where they are: the bank said no, or there is nothing left to pay for. */}
      <div className="os-note-fold" data-open={Boolean(note)}>
        <div className="os-note-in">
          {note === 'declined' && (
            <p className="os-note">
              <svg className="os-mark" viewBox="0 0 18 18" aria-hidden>
                <circle className="os-mark-disc" cx="9" cy="9" r="8" />
                <path className="os-mark-ink" d="M9 4.9v4.7" />
                <path className="os-mark-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
              </svg>
              <span>
                <span className="os-note-strong">{words.declined}</span> {words.nothingCharged}
              </span>
            </p>
          )}
          {note === 'empty' && (
            <p className="os-note" data-tone="missing" role="alert">
              {words.empty}
            </p>
          )}
        </div>
      </div>

      <span className="os-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** One thing in the order: its name, how many, what they cost, and ×. Removed, it keeps its room as one quiet line. */
function Line({
  line,
  index,
  gone,
  locked,
  most,
  words,
  onQuantity,
  onRemove,
  onRestore,
}: {
  line: OrderLine;
  index: number;
  gone: boolean;
  locked: boolean;
  most: number;
  words: Words;
  onQuantity?: ((id: string, quantity: number) => void) | undefined;
  onRemove: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  const removed = Boolean(line.removed);
  const value = line.quantity;
  const set = (next: number) => {
    const kept = Math.min(most, Math.max(1, next));
    if (!locked && kept !== value) onQuantity?.(line.id, kept);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (locked) return;
    const step = STEPS[event.key];
    if (step) set(value + step);
    else if (event.key === 'Home') set(1);
    else if (event.key === 'End') set(most);
    else return;
    event.preventDefault();
  };
  // × and Undo share one spot: the second press of a double click would take straight back what the first did.
  const press = usePress(removed);

  return (
    <div
      className="os-line-fold os-fill"
      data-line={line.id}
      data-removed={removed}
      data-gone={gone}
      inert={gone}
      style={{ '--os-i': index } as CSSProperties}
    >
      <div className="os-line-in">
        <div className="os-cell">
          {/* Once locked, the count box and × go, and the count stays as a soft figure beside the price. */}
          <div className="os-item" data-on={!removed} inert={removed}>
            <div className="os-name">
              <div className="os-name-text">{line.name}</div>
              {line.detail && <div className="os-name-detail">{line.detail}</div>}
            </div>

            <div className="os-step">
              <button
                type="button"
                tabIndex={-1}
                className="os-step-key os-tip"
                data-tip={value <= 1 ? words.least : words.fewer}
                aria-label={value <= 1 ? words.least : words.fewer}
                aria-disabled={value <= 1}
                inert={locked}
                onClick={() => set(value - 1)}
              >
                <Minus aria-hidden />
              </button>
              {/* The count is one stop for the keyboard and the arrows move it; the two keys are for a pointer or a finger. */}
              <span
                role="spinbutton"
                tabIndex={locked ? -1 : 0}
                className="os-qty"
                aria-label={words.quantityOf(line.name)}
                aria-valuenow={value}
                aria-valuemin={1}
                aria-valuemax={most}
                aria-readonly={locked || undefined}
                onKeyDown={onKeyDown}
              >
                <Figure text={String(value)} />
              </span>
              <button
                type="button"
                tabIndex={-1}
                className="os-step-key os-tip"
                data-tip={value >= most ? words.atMost(most) : words.more}
                aria-label={value >= most ? words.atMost(most) : words.more}
                aria-disabled={value >= most}
                inert={locked}
                onClick={() => set(value + 1)}
              >
                <Plus aria-hidden />
              </button>
            </div>

            <div className="os-price">
              <span className="os-count" aria-hidden>
                {value}
              </span>
              <Figure text={line.price} />
            </div>

            <button
              type="button"
              className="os-icon os-remove os-tip"
              data-tip={words.remove}
              aria-label={words.removeLabel(line.name)}
              inert={locked}
              onClick={(event) => press(event, () => onRemove(line.id))}
            >
              <X aria-hidden />
            </button>
          </div>

          <div className="os-gone" data-on={removed} inert={!removed || locked}>
            <div className="os-name">
              <div className="os-name-text">{line.name}</div>
              <div className="os-name-detail">{words.removed}</div>
            </div>
            <button
              type="button"
              className="os-key os-restore"
              data-size="small"
              aria-label={words.restoreLabel(line.name)}
              onClick={(event) => press(event, () => onRestore(line.id))}
            >
              <Undo2 aria-hidden />
              {words.undo}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Where it goes or what pays, read like a sum, with a pencil in the × column. Once locked, the pencil goes. */
function Row({
  label,
  value,
  tip,
  locked,
  onChange,
}: {
  label: string;
  value: string;
  tip?: string;
  locked: boolean;
  onChange?: (() => void) | undefined;
}) {
  return (
    <div className="os-row">
      <span className="os-row-label">{label}</span>
      <span className="os-row-value">
        <span key={value} className="os-swap">
          {value}
        </span>
      </span>
      {onChange && (
        <button
          type="button"
          className="os-icon os-pencil os-tip"
          data-tip={tip}
          aria-label={tip}
          inert={locked}
          onClick={onChange}
        >
          <Pencil aria-hidden />
        </button>
      )}
    </div>
  );
}

/** An amount in which only the characters that changed roll, like a counter. A screen reader reads it whole. */
function Figure({ text }: { text: string }) {
  const [roll, setRoll] = useState({ text, gone: text, way: 1, turn: 0 });
  if (roll.text !== text) {
    setRoll({ text, gone: roll.text, way: amountOf(text) >= amountOf(roll.text) ? 1 : -1, turn: roll.turn + 1 });
  }
  const chars = Array.from(text);
  const old = Array.from(roll.gone);
  return (
    <span className="os-figure">
      <span className="os-sr">{text}</span>
      <span className="os-chars" style={{ '--os-way': roll.way } as CSSProperties} aria-hidden>
        {chars.map((char, index) => {
          const fromRight = chars.length - 1 - index;
          const was = old[old.length - 1 - fromRight];
          const changed = roll.turn > 0 && char !== was;
          return (
            <span key={fromRight} className="os-char">
              {changed && was && (
                <span key={`gone-${roll.turn}`} className="os-roll-gone">
                  {was}
                </span>
              )}
              <span key={changed ? `now-${roll.turn}` : 'still'} className={changed ? 'os-roll-now' : undefined}>
                {char}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

/** Which way an amount moved: its digits read as one number, whatever the separators. */
function amountOf(text: string) {
  return Number(text.replace(/\D/g, '')) || 0;
}
