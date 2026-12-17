'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { holdOnce, Spinner, usePress } from '@/parts/kit/ui';

import './review-coverage.css';

/** How much of the list's foot fades while it runs on, in px. The same number is in the CSS. */
const FADE = 28;

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Call = 'pay' | 'hold';

export interface CoverageItem {
  id: string;
  /** Who it is from: "Fenwick Print". */
  name: string;
  /** The amount, as it should read: "€1,280.00". */
  amount: string;
  /** What the agent matched it to, as labels and values. Shown when the row is opened. */
  detail: { label: string; value: string }[];
  /** What the agent was not sure of. A flagged item waits for a person's call: it is not paid by default. */
  flag?: string | undefined;
  /** The flag in a few words, under the name in the label over its cell: "€40.00 over the order". */
  reason?: string | undefined;
}

export interface ReviewCoverageProps {
  /** Without it, `words.title`. */
  title?: string;
  /** "November · €41,280.00, matched to orders by the agent" */
  subtitle?: string;
  items: CoverageItem[];
  /** The ids a person has already opened. */
  defaultSeen?: string[];
  /** The ids of the rows that start open. */
  defaultOpen?: string[];
  /** The calls a person has already made. An item left out keeps the agent's: pay, unless it is flagged. */
  defaultCalls?: Record<string, Call>;
  /** The ids already picked at random. */
  defaultPicked?: string[];
  /** How many a spot check opens. */
  sample?: number;
  /** Picks the spot check from the items nobody has opened. Random by default. */
  pick?: (unseen: string[], count: number) => string[];
  /** True once the batch has gone. */
  paid?: boolean;
  /**
   * Called with the ids to pay, the ids held back, and what the person opened. It may return a promise: the key waits
   * until it settles.
   */
  onPay?: (pay: string[], hold: string[], coverage: { seen: number; picked: number }) => void | Promise<unknown>;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  title: 'Review',
  opened: (seen: number, of: number) => `You opened ${seen} of ${of}`,
  /** The main key while a flagged item has no call. A press opens them and brings the first into view. */
  seeFlagged: (count: number) => (count === 1 ? 'See the flagged one' : `See the ${count} flagged`),
  pay: (count: number) => `Pay ${count}`,
  spot: (count: number) => `Check ${count} at random`,
  random: 'At random',
  payOne: 'Pay',
  holdOne: 'Hold',
  call: 'Your call',
  paidTitle: (count: number) => `${count} ${count === 1 ? 'invoice' : 'invoices'} paid`,
  /** The line under it, which keeps how much was looked at with the decision. */
  paidBody: (held: number, seen: number, of: number, picked: number) =>
    `${held > 0 ? `${held} held back. ` : ''}You opened ${seen} of ${of}${picked > 0 ? `, ${picked} of them at random` : ''}.`,
};

function shuffle<T>(list: T[]) {
  const out = [...list];
  for (let index = out.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [out[index], out[other]] = [out[other]!, out[index]!];
  }
  return out;
}

const randomPick = (unseen: string[], count: number) => shuffle(unseen).slice(0, count);

/** How long the box of a swapped text holds a set width, in ms: the time it takes to ease to the new one. */
const FIT_MS = 320;
/** Paid: how long the card's contents take to fade, and how long the card takes to ease to its new height, in ms. */
const LEAVE_MS = 140;
const SETTLE_MS = 440;

/**
 * Swaps one text for another kind of text: the old one leaves upward as the new one rises in,
 * and the box eases to the new width so nothing beside it jumps.
 */
function Swap({ value, text, children }: { value: string; text?: string; children?: ReactNode }) {
  const said = text ?? value;
  const [now, setNow] = useState({ value, said, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  const [fitting, setFitting] = useState(false);
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone(now.said);
    setNow({ value, said, turn: now.turn + 1 });
    setFitting(true);
  } else if (said !== now.said) {
    setNow({ ...now, said });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [now.turn]);

  useEffect(() => {
    if (!fitting) return;
    const timer = window.setTimeout(() => setFitting(false), FIT_MS);
    return () => window.clearTimeout(timer);
  }, [fitting, now.turn]);

  return (
    <span className="rc-swap" style={fitting && wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="rc-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} ref={node} className="rc-swap-now" data-fresh={now.turn > 0}>
        {children ?? said}
      </span>
    </span>
  );
}

/** One digit that rolls to the next: in from above when the number falls, in from below when it rises. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }

  return (
    <span className="rc-roll" style={{ '--rc-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="rc-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="rc-roll-now" data-fresh={now.turn > 0}>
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

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="rc-fold" data-open={open}>
      <div className="rc-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

export function ReviewCoverage({
  title: ownTitle,
  subtitle,
  items,
  defaultSeen = [],
  defaultOpen = [],
  defaultCalls = {},
  defaultPicked = [],
  sample = 3,
  pick = randomPick,
  paid = false,
  onPay,
  words: ownWords,
  still = false,
}: ReviewCoverageProps) {
  const words = { ...WORDS, ...ownWords };
  const title = ownTitle ?? words.title;
  const base = useId();
  const [seen, setSeen] = useState(() => new Set([...defaultSeen, ...defaultOpen]));
  const [open, setOpen] = useState(() => new Set(defaultOpen));
  const [calls, setCalls] = useState<Record<string, Call>>(defaultCalls);
  const [picked, setPicked] = useState(() => new Set(defaultPicked));
  const list = useRef<HTMLUListElement>(null);
  // The row the list should bring into view once it has drawn the rows that just opened.
  const [reveal, setReveal] = useState<string | null>(null);
  // A mark at the foot of the list. While it is out of sight the list runs on, and its foot fades.
  const end = useRef<HTMLLIElement>(null);
  const [more, setMore] = useState(true);
  const following = useRef(0);
  // Where the keyboard goes when the key it was on goes away: the main key, or the success state.
  const refocus = useRef<'main' | 'done' | null>(null);
  const holdsFocus = () => Boolean(card.current?.contains(document.activeElement));

  const callOf = (item: CoverageItem): Call | null => calls[item.id] ?? (item.flag ? null : 'pay');
  const pending = items.filter((item) => callOf(item) === null);
  const held = items.filter((item) => callOf(item) === 'hold');
  const unseen = items.filter((item) => !seen.has(item.id) && !item.flag);

  // Two guards, as a spot check and a payment are two things. Each key is a new one when its count changes, as "Pay 27"
  // and "Pay 26" pay for different things. The last spot check gives its room to the main key, so that counts as a new
  // key under the pointer too.
  const press = usePress([paid, items.length, pending.length, held.length, unseen.length === 0].join('|'));
  const pressSpot = usePress(Math.min(sample, unseen.length));
  // While the payment is on its way, the calls it was sent with stand: one changed now would not be in it.
  const [paying, setPaying] = useState<Promise<unknown> | null>(null);

  const openRows = (ids: string[]) => {
    if (ids.length === 0) return;
    setOpen((now) => new Set([...now, ...ids]));
    setSeen((now) => new Set([...now, ...ids]));
    // The highest of the rows that just opened, so the others are below it, not out of sight above.
    setReveal(items.find((item) => ids.includes(item.id) && !open.has(item.id))?.id ?? ids[0]!);
  };

  const toggle = (id: string) => {
    if (open.has(id)) {
      setOpen((now) => {
        const next = new Set(now);
        next.delete(id);
        return next;
      });
      return;
    }
    setOpen((now) => new Set([...now, id]));
    setSeen((now) => new Set([...now, id]));
    follow(id);
  };

  // A row opened by hand near the foot of the list: the list goes down with it while it grows, so all of it shows,
  // clear of the fade. The row sets the pace, so there is no second motion on top of its own.
  const follow = (id: string) => {
    const room = list.current;
    const row = room?.querySelector<HTMLElement>(`[data-id="${id}"]`);
    if (!room || !row) return;
    const until = performance.now() + 560;
    const step = () => {
      const over = row.offsetTop + row.offsetHeight + FADE + 4 - (room.scrollTop + room.clientHeight);
      if (over > 0) room.scrollTop += over;
      if (performance.now() < until) following.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(following.current);
    following.current = requestAnimationFrame(step);
  };

  const decide = (item: CoverageItem, call: Call) => {
    if (paid || paying) return;
    setCalls((now) => ({ ...now, [item.id]: call }));
  };

  const spotCheck = () => {
    const ids = pick(
      unseen.map((item) => item.id),
      sample,
    );
    if (holdsFocus() && ids.length >= unseen.length) refocus.current = 'main';
    setPicked((now) => new Set([...now, ...ids]));
    openRows(ids);
  };

  const main = () => {
    if (paid) return;
    if (pending.length > 0) {
      openRows(pending.map((item) => item.id));
      return;
    }
    if (holdsFocus()) refocus.current = 'done';
    const answer = onPay?.(
      items.filter((item) => callOf(item) === 'pay').map((item) => item.id),
      held.map((item) => item.id),
      { seen: seen.size, picked: picked.size },
    );
    if (answer instanceof Promise) {
      setPaying(answer);
      // A payment that failed hands the calls back, so they can be changed before it is tried again.
      const free = () => setPaying((now) => (now === answer ? null : now));
      answer.then(free, free);
    }
    return answer;
  };

  // The rows open on a drawer curve, so the list glides to the first of them while they grow.
  useEffect(() => {
    const room = list.current;
    if (!reveal || !room) return;
    const row = room.querySelector<HTMLElement>(`[data-id="${reveal}"]`);
    setReveal(null);
    if (!row) return;
    const calm = still || reducedMotion();
    room.scrollTo({ top: Math.max(0, row.offsetTop - 4), behavior: calm ? 'auto' : 'smooth' });
  }, [reveal, still]);

  // Paid: the list fades, then the card eases to the height of the success state, which rises in.
  const card = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(paid);

  useEffect(() => {
    const room = list.current;
    const mark = end.current;
    if (!room || !mark || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([entry]) => setMore(!entry!.isIntersecting), { root: room });
    watch.observe(mark);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(following.current);
    };
  }, [done]);
  const [pin, setPin] = useState<number>();
  const wasPaid = useRef(paid);

  useEffect(() => {
    if (wasPaid.current === paid) return;
    wasPaid.current = paid;
    const node = card.current;
    if (!paid || still || !node) {
      setDone(paid);
      setPin(undefined);
      return;
    }
    setPin(node.offsetHeight);
    const timer = window.setTimeout(() => setDone(true), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [paid, still]);

  useLayoutEffect(() => {
    const node = card.current;
    if (!done || pin === undefined || !node) return;
    const heldHeight = node.style.height;
    node.style.height = 'auto';
    const target = node.offsetHeight;
    node.style.height = heldHeight;
    // The old height is drawn first, so the change to the new one eases.
    void node.offsetHeight;
    setPin(target);
    const timer = window.setTimeout(() => setPin(undefined), SETTLE_MS);
    return () => window.clearTimeout(timer);
    // Runs once, when the success state takes the place of the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it sets pin itself, so following pin would measure again mid-ease.
  }, [done]);

  useEffect(() => {
    const want = refocus.current;
    const target = want && card.current?.querySelector<HTMLElement>(want === 'done' ? '.rc-done' : '.rc-key-main');
    if (!target) return;
    refocus.current = null;
    const at = document.activeElement;
    if (!at || at === document.body || card.current?.contains(at)) target.focus({ preventScroll: true });
  }, [done, picked]);

  const frame = {
    ref: card,
    className: 'rc',
    'data-still': still,
    'data-leaving': paid && !done,
    'data-moving': pin !== undefined,
    style: { '--rc-n': items.length, height: pin } as CSSProperties,
    onKeyDown: holdOnce,
  };

  // Paid: the house empty state. It keeps how much was looked at with the decision.
  if (done) {
    const payCount = items.length - held.length;
    return (
      <div {...frame}>
        <div className="rc-done" role="status" tabIndex={-1}>
          <span className="rc-done-icon" aria-hidden>
            <Check />
          </span>
          <div className="rc-done-text">
            <p className="rc-done-title">{words.paidTitle(payCount)}</p>
            <p className="rc-done-body">{words.paidBody(held.length, seen.size, items.length, picked.size)}</p>
          </div>
        </div>
      </div>
    );
  }

  /** What a cell and a row's dot say: not opened, opened, flagged and waiting, held back. */
  const stateOf = (item: CoverageItem) => {
    const call = callOf(item);
    if (call === 'hold') return 'held';
    if (call === null) return 'flagged';
    return seen.has(item.id) ? 'seen' : 'unseen';
  };

  const mainWords =
    pending.length > 0
      ? { kind: 'open', text: words.seeFlagged(pending.length) }
      : { kind: 'pay', text: words.pay(items.length - held.length) };

  return (
    <div {...frame}>
      <div className="rc-title">{title}</div>
      {subtitle && <div className="rc-sub">{subtitle}</div>}

      {/* One cell for each item. The bar is a reading, not a control: nothing in it is raised. */}
      <div className="rc-cells" aria-hidden>
        {items.map((item, index) => {
          // The label over a cell near either end of the bar grows inward, so it stays on the card.
          const at = index / Math.max(items.length - 1, 1);
          return (
            <span
              key={item.id}
              className="rc-cell"
              data-state={stateOf(item)}
              data-edge={at < 0.2 ? 'start' : at > 0.8 ? 'end' : undefined}
              onClick={() => {
                if (!open.has(item.id)) openRows([item.id]);
                else setReveal(item.id);
              }}
            >
              <i />
              <span className="rc-tip">
                <span className="rc-tip-name">{item.name}</span>
                {item.reason && <span className="rc-tip-why">{item.reason}</span>}
              </span>
            </span>
          );
        })}
      </div>
      <div className="rc-legend" role="status">
        <Digits text={words.opened(seen.size, items.length)} />
      </div>

      <ul ref={list} className="rc-list" data-more={more}>
        {items.map((item, index) => {
          const isOpen = open.has(item.id);
          const call = callOf(item);
          const bodyId = `${base}-${item.id}`;
          return (
            <li
              key={item.id}
              data-id={item.id}
              className="rc-item"
              data-open={isOpen}
              style={{ '--rc-i': Math.min(index, 8) } as CSSProperties}
            >
              <button
                type="button"
                className="rc-row"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => toggle(item.id)}
              >
                <span className="rc-dot" data-state={stateOf(item)} aria-hidden />
                <span className="rc-name">{item.name}</span>
                {picked.has(item.id) && <span className="rc-random">{words.random}</span>}
                <ChevronDown className="rc-chev" data-open={isOpen} aria-hidden />
                <span className="rc-amount" data-held={call === 'hold'}>
                  {item.amount}
                </span>
              </button>
              <Fold open={isOpen}>
                <div id={bodyId} className="rc-body">
                  <div className="rc-box">
                    <div className="rc-facts">
                      {item.flag && <p className="rc-flag">{item.flag}</p>}
                      <dl className="rc-detail">
                        {item.detail.map((field) => (
                          <div key={field.label} className="rc-field">
                            <dt>{field.label}</dt>
                            <dd>{field.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    {/* Pay or hold, on a sunk track. A flagged item has no call yet, so nothing is raised. */}
                    <div
                      className="rc-switch"
                      role="group"
                      aria-label={`${words.call}: ${item.name}`}
                      data-at={call ?? 'none'}
                    >
                      {(['pay', 'hold'] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={call === option}
                          aria-disabled={paying !== null || undefined}
                          data-option={option}
                          onClick={() => decide(item, option)}
                        >
                          {option === 'pay' ? words.payOne : words.holdOne}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Fold>
            </li>
          );
        })}
        <li ref={end} className="rc-end" aria-hidden />
      </ul>

      <div className="rc-keys">
        <button
          type="button"
          className="rc-key rc-key-quiet"
          data-gone={unseen.length === 0}
          tabIndex={unseen.length === 0 ? -1 : undefined}
          aria-hidden={unseen.length === 0 || undefined}
          onClick={(event) => pressSpot(event, spotCheck)}
        >
          {words.spot(Math.min(sample, Math.max(unseen.length, 1)))}
        </button>
        <button
          type="button"
          className="rc-key rc-key-main"
          data-kind={mainWords.kind}
          aria-busy={paying !== null || undefined}
          onClick={(event) => press(event, main)}
        >
          <Swap value={mainWords.kind} text={mainWords.text}>
            <Digits text={mainWords.text} />
          </Swap>
          {paying && <Spinner />}
        </button>
      </div>
    </div>
  );
}
