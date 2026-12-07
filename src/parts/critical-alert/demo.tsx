'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { CriticalAlert, type AlertOutcome, type AlertState } from './critical-alert';

const NEXT = 'Dana Whitlock';
const REASONS = ['Bank details changed today', 'New account name: OK Print Trading', 'First payment to this account'];
const CANCELLED: AlertOutcome = {
  title: 'Payment cancelled',
  lines: ['Decided by you at 15:14'],
};
const RELEASED: AlertOutcome = {
  title: 'Payment released',
  lines: ['Decided by you at 15:14'],
};
const CANCELLED_BY_NEXT: AlertOutcome = {
  title: 'Payment cancelled',
  lines: [`Decided by ${NEXT} at 15:16`],
};

/** The clock, in seconds, and where it stands in a picture. A recording of the page runs a short one out. */
const SECONDS = 30;
const SHORT = 4;
const STILL_AT = 24;
const HOLD_MS = 1200;
/** When a recording presses the first key, and how long it rests before the next press. */
const FIRST_AT = 2600;
const REST = 2200;
/** When a film that starts on the raised card presses the first key. */
const TAKE_AFTER = 1200;
/** How long the next person takes to answer a page, and then to decide. */
const ANSWER = 2600;
const DECIDE = 2600;

interface Frame {
  state: AlertState;
  pagedAt?: string;
  owner?: string;
  ownerAt?: string;
  outcome?: AlertOutcome;
  /** How far the held key stands, 0 to 1. */
  held?: number;
}

const START: Frame = { state: 'raised' };
const THEIRS: Frame = { state: 'taken', pagedAt: '15:13', owner: NEXT, ownerAt: '15:14' };

const STATES: Record<string, Frame> = {
  raised: START,
  paged: { state: 'paged', pagedAt: '15:13' },
  taken: { state: 'taken' },
  holding: { state: 'taken', held: 0.62 },
  theirs: THEIRS,
  cancelled: { state: 'resolved', outcome: CANCELLED },
  released: { state: 'resolved', outcome: RELEASED },
};

export function CriticalAlertDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "raised", "paged", "taken", "holding", "theirs", "cancelled", "released". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "cancel", "release" or "page" presses the keys by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const start = state ? undefined : from ? STATES[from] : undefined;
  const first = state ?? start ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  // Stands after the card, so a recording can find this card's own held key.
  const probe = useRef<HTMLSpanElement>(null);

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

  /** The next person is paged. They answer after a while, and then decide. */
  const page = useCallback(() => {
    if (now.current.state !== 'raised') return;
    put({ state: 'paged', pagedAt: '15:13' });
    later(ANSWER, () => {
      if (now.current.state !== 'paged') return;
      put(THEIRS);
      later(DECIDE, () => {
        if (now.current.owner) put({ state: 'resolved', outcome: CANCELLED_BY_NEXT });
      });
    });
  }, [later, put]);

  /** "I'm on it": whatever was on its way to someone else stops. */
  const take = useCallback(() => {
    if (now.current.state !== 'raised' && now.current.state !== 'paged') return;
    clear();
    put({ state: 'taken' });
  }, [clear, put]);

  const decide = useCallback(
    (outcome: AlertOutcome) => {
      if (now.current.state !== 'taken' || now.current.owner) return;
      put({ state: 'resolved', outcome });
    },
    [put],
  );

  /** A recording holds the key the way a finger does, then lets go once it has fired. */
  const hold = useCallback(() => {
    const key = probe.current?.previousElementSibling?.querySelector('.al-hold');
    if (!key) return;
    key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    later(HOLD_MS + 300, () => key.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 })));
  }, [later]);

  useEffect(() => {
    clear();
    put(first);
    // The page plays by itself: its clock runs out and the card pages the next person.
    if (state || !auto || auto === 'page') return clear;
    later(start ? TAKE_AFTER : FIRST_AT, () => {
      take();
      later(REST, auto === 'release' ? hold : () => decide(CANCELLED));
    });
    return clear;
  }, [first, start, state, nonce, auto, clear, later, put, take, decide, hold]);

  return (
    <>
      <CriticalAlert
        key={shot}
        title="Payment held"
        detail="€18,460.00 to Okapi Print"
        reasons={REASONS}
        state={frame.state}
        next={NEXT}
        seconds={auto === 'page' ? SHORT : SECONDS}
        pagedAt={frame.pagedAt}
        owner={frame.owner}
        ownerAt={frame.ownerAt}
        safe="Cancel the payment"
        risky="Hold to release"
        holdMs={HOLD_MS}
        outcome={frame.outcome}
        onTake={take}
        onPage={page}
        onSafe={() => decide(CANCELLED)}
        onRisky={() => decide(RELEASED)}
        still={Boolean(state) && frozen}
        stillAt={STILL_AT}
        startAt={start?.state === 'raised' ? STILL_AT : undefined}
        heldAt={frame.held}
      />
      <span ref={probe} hidden />
    </>
  );
}
