'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { BellRingIcon } from '@/parts/kit/icons';
import { holdOnce, usePress } from '@/parts/kit/ui';

import './critical-alert.css';

/** raised: nobody has answered. paged: the next person was called too. taken: someone has it. resolved: decided. */
export type AlertState = 'raised' | 'paged' | 'taken' | 'resolved';

export interface AlertOutcome {
  /** Takes the title's place: "Payment cancelled". */
  title: string;
  /** Who decided and when, then what the agent did next. */
  lines: string[];
}

export interface CriticalAlertProps {
  /** What stopped and what the agent did about it, in two or three words: "Payment held". */
  title: string;
  /** The size of it, under the title: "€18,460.00 to Okapi Print". */
  detail?: string;
  /** Why it stopped: two or three short facts, the strongest first. */
  reasons: string[];
  state: AlertState;
  /** Who is paged when nobody answers. Leave out and nobody is: the row is not drawn. */
  next?: string;
  /** Seconds before the next person is paged. */
  seconds?: number;
  /** When they were paged: "15:13". */
  pagedAt?: string;
  /** Who has it once it is taken, when that is not the person reading. */
  owner?: string;
  ownerAt?: string;
  /** The way out that can be taken back. One press. */
  safe: string;
  /** The way out that cannot. The key is held down, so it says so: "Hold to release". */
  risky: string;
  /** How long that key is held, in ms. */
  holdMs?: number;
  /** How it ended, once resolved. */
  outcome?: AlertOutcome;
  /** "I'm on it": the paging stops. */
  onTake?: () => void;
  /** The clock ran out: page the next person. */
  onPage?: () => void;
  onSafe?: () => void;
  /** Return the request: if it fails, the key can be held again. */
  onRisky?: () => void | Promise<unknown>;
  words?: Partial<typeof WORDS>;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** Seconds left on the clock in a still picture. */
  stillAt?: number;
  /** Seconds left when the clock starts, for a demo that picks up part way through. */
  startAt?: number;
  /** Draws the held key part-way, from 0 to 1, until it is touched: for a picture. */
  heldAt?: number;
}

const WORDS = {
  take: 'I’m on it',
  /** The clock stands after these words: "I page Dana Whitlock in 0:18". */
  pageIn: (name: string) => `I page ${name} in`,
  paged: (name: string, at?: string) => (at ? `Paged ${name} at ${at}` : `Paged ${name}`),
  took: (name: string, at?: string) => (at ? `${name} took it at ${at}` : `${name} took it`),
  /** Said for a moment when the held key is let go too soon. */
  pressAndHold: 'Press and hold',
  /** For a screen reader, which cannot hold a key: the second press does it. */
  pressAgain: 'Press again to confirm',
  /** Read once by screen readers in place of the ticking clock. */
  clock: (name: string, seconds: number) => `${name} is paged in ${seconds} seconds if nobody answers`,
  stopped: 'You have it. Paging stopped.',
};

const TICK_MS = 100;
/** Until the next person is paged the time of it is not known: a time of five characters holds its room. */
const SOME_TIME = '00:00';

const clockOf = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Swaps one piece of text for the next: the old one leaves upward as the new one rises in. */
function Swap({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
  }

  return (
    <span className="al-swap">
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="al-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="al-swap-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** A block that makes its own room, then rises into it. Leaving, it fades first and the room closes after. */
function Fold({ open, wide = false, children }: { open: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <div className="al-fold" data-open={open} data-wide={wide}>
      <div className="al-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

type Hold = 'idle' | 'holding' | 'short' | 'armed' | 'done';

/**
 * The key for what cannot be taken back. It is held down while it fills; let go early and it drains.
 * A slip of the finger never fires it. A screen reader's press cannot be held, so there it takes two presses.
 */
function HoldKey({
  label,
  more,
  again,
  ms,
  onDone,
  heldAt,
}: {
  label: string;
  more: string;
  again: string;
  ms: number;
  onDone?: (() => void | Promise<unknown>) | undefined;
  heldAt?: number | undefined;
}) {
  const [phase, setPhase] = useState<Hold>('idle');
  const [touched, setTouched] = useState(false);
  const at = useRef<Hold>('idle');
  const timer = useRef<number | undefined>(undefined);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (next: Hold, then?: { after: number; run: () => void }) => {
    window.clearTimeout(timer.current);
    at.current = next;
    setPhase(next);
    if (then) timer.current = window.setTimeout(then.run, then.after);
  };
  const finish = () => {
    go('done');
    const answer = done.current?.();
    if (answer instanceof Promise) answer.catch(() => go('idle'));
  };
  const start = () => {
    if (at.current === 'holding' || at.current === 'done') return;
    setTouched(true);
    go('holding', { after: ms, run: finish });
  };
  const stop = () => {
    if (at.current !== 'holding') return;
    go('short', { after: 1600, run: () => go('idle') });
  };

  const fixed = heldAt !== undefined && !touched;

  return (
    <button
      type="button"
      className="al-key al-hold"
      data-phase={fixed ? 'holding' : phase}
      style={{ '--al-hold': `${ms}ms` } as CSSProperties}
      onPointerDown={(event) => {
        if (event.button === 0) start();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      // Space and Enter hold it like a finger does. Their own click is stopped, so letting go never fires it.
      onKeyDown={(event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat) start();
      }}
      onKeyUp={(event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        stop();
      }}
      // A long press on a phone must not open the menu over the key.
      onContextMenu={(event) => event.preventDefault()}
      // A click with no pointer and no key behind it comes from a screen reader: the second one confirms.
      onClick={(event) => {
        if (event.detail !== 0 || at.current === 'holding' || at.current === 'done') return;
        if (at.current === 'armed') finish();
        else go('armed', { after: 4000, run: () => go('idle') });
      }}
    >
      <i
        className="al-hold-fill"
        style={fixed ? { transform: `scaleX(${heldAt})`, transition: 'none' } : undefined}
        aria-hidden
      />
      <span className="al-hold-words">
        <Swap value={phase === 'short' ? more : phase === 'armed' ? again : label} />
      </span>
    </button>
  );
}

export function CriticalAlert({
  title,
  detail,
  reasons,
  state,
  next,
  seconds = 20,
  pagedAt,
  owner,
  ownerAt,
  safe,
  risky,
  holdMs = 1200,
  outcome,
  onTake,
  onPage,
  onSafe,
  onRisky,
  words: ownWords,
  still = false,
  stillAt,
  startAt,
  heldAt,
}: CriticalAlertProps) {
  const words = { ...WORDS, ...ownWords };
  const full = seconds * 1000;
  const [left, setLeft] = useState(
    still && stillAt !== undefined ? stillAt * 1000 : !still && startAt !== undefined ? startAt * 1000 : full,
  );
  const page = useRef(onPage);
  useLayoutEffect(() => {
    page.current = onPage;
  });

  const open = state === 'raised' || state === 'paged';
  const counting = state === 'raised' && Boolean(next);
  const mine = state === 'taken' && !owner;
  const resolved = state === 'resolved';

  // A clock that starts later starts full, as does one a picture comes back to life in, or one given a new length.
  const live = counting && !still;
  // Set while rendering, so the clock of an alert raised again is full before anything reads it.
  const [was, setWas] = useState({ live, full });
  if (was.live !== live || was.full !== full) {
    setWas({ live, full });
    if (live) setLeft(full);
  }

  // The clock does not stop for a pointer that rests on the card: reading an alert is not answering it.
  useEffect(() => {
    if (!counting || still) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const step = now - last;
      last = now;
      setLeft((value) => Math.max(0, value - step));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [counting, still]);

  useEffect(() => {
    if (counting && !still && left <= 0) page.current?.();
  }, [counting, still, left]);

  // The keys that were last on stay drawn while their room closes.
  const keys = useRef<'ask' | 'decide'>(mine ? 'decide' : 'ask');
  if (open) keys.current = 'ask';
  if (mine) keys.current = 'decide';
  // "I'm on it" and the safe key share one spot: the end of a double click would press a key not yet shown.
  const press = usePress(open ? 'ask' : state);
  // The line under the reasons that was last shown stays drawn while its room closes.
  const line = useRef<'in' | 'paged' | 'mine'>('in');
  if (state === 'raised') line.current = 'in';
  if (state === 'paged') line.current = 'paged';
  if (mine) line.current = 'mine';
  // What the outcome said stays drawn the same way.
  const ended = useRef(outcome);
  if (outcome) ended.current = outcome;
  const took = useRef({ owner, ownerAt });
  if (owner) took.current = { owner, ownerAt };
  // Each time the keys to decide come back, the held key starts fresh.
  const [round, setRound] = useState({ mine, n: 0 });
  if (round.mine !== mine) setRound({ mine, n: round.n + (mine ? 1 : 0) });

  const root = useRef<HTMLElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  // A key that was pressed folds away or turns inert, so the keyboard goes to the line that says what happened.
  // A layout effect, so that key still holds focus here.
  const stood = useRef(state);
  useLayoutEffect(() => {
    if (stood.current === state) return;
    stood.current = state;
    const focus = document.activeElement;
    if (focus instanceof HTMLElement && root.current?.contains(focus) && focus.closest('.al-key'))
      status.current?.focus({ preventScroll: true });
  }, [state]);

  const shownTitle = resolved ? (outcome?.title ?? title) : title;
  const said =
    state === 'paged' && next
      ? words.paged(next, pagedAt)
      : state === 'taken'
        ? owner
          ? words.took(owner, ownerAt)
          : words.stopped
        : resolved && outcome
          ? [outcome.title, ...outcome.lines].join('. ')
          : '';

  return (
    <section
      ref={root}
      className="al"
      aria-label={title}
      data-state={state}
      data-open={open}
      data-still={still}
      onKeyDown={holdOnce}
    >
      <div className="al-head">
        <div className="al-heading">
          <div className="al-title">
            <Swap value={shownTitle} />
          </div>
          {detail && <div className="al-detail">{detail}</div>}
        </div>
        <span className="al-mark" data-kind={resolved ? 'done' : 'alert'} aria-hidden>
          <i className="al-halo" />
          <svg className="al-bang" viewBox="0 0 18 18">
            <path d="M9 4.1v5.7" />
            <circle cx="9" cy="13.5" r="1.3" />
          </svg>
          <svg className="al-tick" viewBox="0 0 18 18">
            <path d="M4.6 9.4l2.9 2.9 5.9-6.3" />
          </svg>
        </span>
      </div>

      {/* Why it stopped. Once it is decided this folds into the outcome. */}
      <Fold open={!resolved}>
        <ul className="al-why">
          {reasons.map((reason, index) => (
            <li key={reason} style={{ '--al-k': index } as CSSProperties}>
              {reason}
            </li>
          ))}
        </ul>
      </Fold>

      <Fold open={resolved}>
        <div className="al-outcome">
          {(outcome ?? ended.current)?.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </Fold>

      {/* Who is next if nobody answers. The clock is not read out as it ticks. Once you have it the row stays, with one
          quiet line, so the two ways out stand where "I'm on it" was until it is decided. */}
      {next && (
        <Fold open={open || mine}>
          <div className="al-next" data-paged={line.current !== 'in'}>
            <span className="al-next-words">
              {/* Each of the row's lines stands unseen in one place, so the row is as tall as the longest from the
                  start. */}
              <span className="al-next-room" aria-hidden>
                <span>
                  {words.pageIn(next)} <span className="al-clock">{clockOf(full)}</span>
                </span>
                <span>
                  <BellRingIcon className="al-bell" />
                  {words.paged(next, pagedAt ?? SOME_TIME)}
                </span>
                <span>{words.stopped}</span>
              </span>
              {line.current === 'in' ? (
                <span key="in" className="al-rise">
                  <span aria-hidden>
                    {words.pageIn(next)} <span className="al-clock">{clockOf(left)}</span>
                  </span>
                  <span className="al-sr">{words.clock(next, seconds)}</span>
                </span>
              ) : line.current === 'paged' ? (
                <span key="paged" className="al-rise">
                  <BellRingIcon className="al-bell" aria-hidden />
                  {words.paged(next, pagedAt)}
                </span>
              ) : (
                // The status line says it to a screen reader.
                <span key="mine" className="al-rise" aria-hidden>
                  {words.stopped}
                </span>
              )}
            </span>
            <span className="al-line" aria-hidden>
              <i className="al-line-fill" style={{ transform: `scaleX(${left / full})` }} />
            </span>
          </div>
        </Fold>
      )}

      <Fold open={state === 'taken' && Boolean(owner)}>
        <p className="al-owner">{took.current.owner ? words.took(took.current.owner, took.current.ownerAt) : ''}</p>
      </Fold>

      {/* Said once when it is raised, and once each time it changes hands or ends. */}
      <span className="al-sr" role="alert">
        {open ? [title, detail, ...reasons].filter(Boolean).join('. ') : ''}
      </span>
      <span ref={status} className="al-sr" role="status" tabIndex={-1}>
        {said}
      </span>

      {/* One key until someone has it. Then the two ways out, and the one that cannot be taken back is held. */}
      <Fold open={open || mine} wide>
        <div className="al-keys">
          <div className="al-set" data-on={keys.current === 'ask'} inert={!open}>
            <button type="button" className="al-key al-key-lit" onClick={(event) => press(event, () => onTake?.())}>
              {words.take}
            </button>
          </div>
          <div className="al-set" data-on={keys.current === 'decide'} inert={!mine}>
            <button type="button" className="al-key al-key-lit" onClick={(event) => press(event, () => onSafe?.())}>
              {safe}
            </button>
            <HoldKey
              key={round.n}
              label={risky}
              more={words.pressAndHold}
              again={words.pressAgain}
              ms={holdMs}
              onDone={onRisky}
              heldAt={heldAt}
            />
          </div>
        </div>
      </Fold>
    </section>
  );
}
