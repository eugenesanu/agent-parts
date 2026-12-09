'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { AgentHandoff, type HandoffPhase } from './agent-handoff';

const PERSON = { name: 'Dana Kim', initials: 'DK', role: 'Billing' };
const PACKET = [
  { label: 'Customer', value: 'Anna Keller, Pro annual since 2023' },
  { label: 'Order', value: '#4471, arrived damaged' },
  { label: 'Tried', value: 'Sent a replacement. Anna refused it.' },
  { label: 'Suggests', value: 'Approve. Her first claim in 3 years.' },
];
const LINES = {
  approve: {
    working: "Refunding €840 to Anna's card",
    outcome: { title: 'Refund sent', body: 'Anna was notified by email.' },
  },
  decline: {
    working: 'Writing to Anna',
    outcome: { title: 'Refund declined', body: 'Anna was told why by email.', kind: 'declined' as const },
  },
  failed: {
    working: "Refunding €840 to Anna's card",
    outcome: { title: 'Refund failed', body: 'Her card was closed. Nothing was sent.', kind: 'failed' as const },
  },
};
type Choice = keyof typeof LINES;

/** How long the agent works once it has the job back, and when a recording presses each key. */
const WORK = 2000;
const PICK_AT = 1900;
const DECIDE_AT = PICK_AT + 1700;
/** When a film that starts with the job already picked up presses its key. */
const DECIDE_PICKED_AT = 1300;

interface Frame {
  phase: HandoffPhase;
  choice: Choice;
  dismissed?: boolean;
}

// What stays once the card is dismissed: nothing to see, one word for a screen reader, and a place for the keyboard.
const REST = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  outline: 'none',
} as const;

const START: Frame = { phase: 'waiting', choice: 'approve' };

const STATES: Record<string, Frame> = {
  waiting: START,
  picked: { phase: 'picked', choice: 'approve' },
  back: { phase: 'back', choice: 'approve' },
  done: { phase: 'done', choice: 'approve' },
  failed: { phase: 'done', choice: 'failed' },
};

export function AgentHandoffDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "waiting", "picked", "back", "done", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "pickup" presses Pick it up by itself, "approve" and "decline" go on to press that key too, for a recording; "failed" approves and the refund fails. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const picked = from === 'picked';
  const first = state ?? (picked ? STATES.picked : START);
  const [frame, setFrame] = useState<Frame>(first);
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  const now = useRef(frame);
  const rest = useRef<HTMLSpanElement>(null);
  const handBack = useRef(false);
  const timers = useRef<number[]>([]);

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

  const pickUp = useCallback(() => {
    if (now.current.phase === 'waiting') put({ ...now.current, phase: 'picked' });
  }, [put]);

  const decide = useCallback(
    (choice: Choice) => {
      if (now.current.phase !== 'picked') return;
      put({ phase: 'back', choice });
      later(WORK, () => put({ phase: 'done', choice }));
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    if (auto && !picked) later(PICK_AT, pickUp);
    // "failed" approves, and the agent then cannot finish the refund.
    if (auto === 'approve' || auto === 'decline' || auto === 'failed') {
      later(picked ? DECIDE_PICKED_AT : DECIDE_AT, () => decide(auto));
    }
    return clear;
  }, [first, state, picked, nonce, auto, clear, later, put, pickUp, decide]);

  // The card leaves the page on Dismiss. A keyboard that sat on it goes to the word left in its place, not to the top of the page.
  const dismiss = () => {
    handBack.current = Boolean(document.activeElement?.closest('.ah'));
    put({ ...now.current, dismissed: true });
  };

  useEffect(() => {
    if (!frame.dismissed || !handBack.current) return;
    handBack.current = false;
    rest.current?.focus({ preventScroll: true });
  }, [frame.dismissed]);

  if (frame.dismissed) {
    return (
      <span
        ref={rest}
        role="status"
        tabIndex={-1}
        style={REST}
        onKeyDown={(event) => {
          if (event.key === ' ') event.preventDefault();
        }}
      >
        Dismissed
      </span>
    );
  }

  return (
    <AgentHandoff
      key={shot}
      title="Refund over the limit"
      reason="The refund is €840. The agent may refund up to €500."
      agent="Support agent"
      person={PERSON}
      packet={PACKET}
      phase={frame.phase}
      approve="Approve €840"
      working={LINES[frame.choice].working}
      outcome={LINES[frame.choice].outcome}
      onPickUp={pickUp}
      onApprove={() => decide('approve')}
      onDecline={() => decide('decline')}
      onDismiss={dismiss}
      still={Boolean(state) && frozen}
    />
  );
}
