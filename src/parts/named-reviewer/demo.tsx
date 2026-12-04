'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { NamedReviewer, type Reviewer, type ReviewState } from './named-reviewer';

const INGRID: Reviewer = { id: 'ingrid', name: 'Ingrid Solheim', role: 'Finance lead' };
const SAM: Reviewer = { id: 'sam', name: 'Sam Okafor', role: 'Finance controller' };
const PEOPLE: Reviewer[] = [
  SAM,
  { id: 'priya', name: 'Priya Nair', role: 'Head of finance' },
  { id: 'leo', name: 'Leo Brandt', role: 'Accounts payable', away: 'Away until Monday' },
];

/** A recording: when the list opens, when one is picked, when it is signed. */
const OPEN_AT = 1500;
const PICK_AT = 1500;
const SIGN_AT = 1900;

interface Frame {
  owner: Reviewer;
  since: string;
  /** The demo is seen through Ingrid's eyes. */
  mine: boolean;
  picking: boolean;
  state: ReviewState;
}

const START: Frame = { owner: INGRID, since: '14:02', mine: true, picking: false, state: 'open' };

const STATES: Record<string, Frame> = {
  yours: START,
  passing: { ...START, picking: true },
  passed: { owner: SAM, since: '14:09', mine: false, picking: false, state: 'open' },
  signed: { ...START, state: 'signed' },
};

export function NamedReviewerDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "yours", "passing", "passed", "signed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "sign" signs, "pass" passes it on, by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(state ?? START);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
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

  const pass = useCallback(
    (id: string) => {
      const to = PEOPLE.find((person) => person.id === id);
      if (!to || !now.current.mine || now.current.state !== 'open') return;
      put({ owner: to, since: '14:09', mine: false, picking: false, state: 'open' });
    },
    [put],
  );

  useEffect(() => {
    clear();
    put(state ?? START);
    if (state || !auto) return clear;
    if (auto === 'pass') {
      later(OPEN_AT, () => put({ ...now.current, picking: true }));
      later(OPEN_AT + PICK_AT, () => pass('sam'));
    } else {
      later(SIGN_AT, () => put({ ...now.current, picking: false, state: 'signed' }));
    }
    return clear;
  }, [state, nonce, auto, clear, later, put, pass]);

  return (
    <NamedReviewer
      key={shot}
      title="Q4 supplier payments"
      detail="28 invoices · €64,210.00"
      owner={frame.owner}
      since={frame.since}
      mine={frame.mine}
      people={PEOPLE}
      picking={frame.picking}
      onPicking={(open) => put({ ...now.current, picking: open })}
      state={frame.state}
      stake="Payments go out at 18:00 once you sign."
      note="You passed this on at 14:09."
      outcome="Payments go out at 18:00."
      signedAt="14:16"
      onSign={() => put({ ...now.current, picking: false, state: 'signed' })}
      onPass={pass}
      onTakeBack={() => put({ ...START, since: '14:11' })}
      still={Boolean(state) && frozen}
    />
  );
}
