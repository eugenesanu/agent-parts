'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { MaskedData, type MaskedRun, type MaskedState } from './masked-data';

const TEXT: MaskedRun[][] = [
  [
    'Hello, this is ',
    { id: 'name', kind: 'Name', text: 'Anna Keller' },
    '. I was charged twice for order 20418 on my card ',
    { id: 'card', kind: 'Card number', text: '4929 1183 0061 4421' },
    '.',
  ],
  [
    'Please send the refund note to ',
    { id: 'email', kind: 'Email', text: 'anna.keller@lumenmail.example' },
    ' or call me on ',
    { id: 'phone', kind: 'Phone', text: '+353 85 014 2291' },
    '.',
  ],
];

/** How long the agent looks, and a recording: when it opens one detail, hides it again and sends. */
const LOOK = 1700;
const OPEN_AT = 1900;
const HIDE_AT = 3300;
const SEND_AT = 4500;

interface Frame {
  state: MaskedState;
  open: string[];
}

const START: Frame = { state: 'scanning', open: [] };
const READY: Frame = { state: 'ready', open: [] };

const STATES: Record<string, Frame> = {
  scanning: START,
  hidden: READY,
  open: { state: 'ready', open: ['name'] },
  sent: { state: 'sent', open: [] },
};

export function MaskedDataDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "scanning", "hidden", "open", "sent". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "send" sends by itself; "peek" first opens one detail and hides it again, for a recording. */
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

  const toggle = useCallback(
    (id: string) => {
      const { open } = now.current;
      if (now.current.state !== 'ready') return;
      put({ ...now.current, open: open.includes(id) ? open.filter((other) => other !== id) : [...open, id] });
    },
    [put],
  );

  useEffect(() => {
    clear();
    put(state ?? START);
    if (state) return clear;
    later(LOOK, () => put(READY));
    if (!auto) return clear;
    if (auto === 'peek') {
      later(LOOK + OPEN_AT, () => toggle('name'));
      later(LOOK + HIDE_AT, () => toggle('name'));
    }
    later(LOOK + (auto === 'peek' ? SEND_AT : OPEN_AT + 400), () => put({ ...now.current, state: 'sent' }));
    return clear;
  }, [state, nonce, auto, clear, later, put, toggle]);

  return (
    <MaskedData
      key={shot}
      title="Going to the translation service"
      sentTitle="Sent to the translation service"
      detail="Personal details stay here"
      paragraphs={TEXT}
      open={frame.open}
      onToggle={toggle}
      state={frame.state}
      onSend={() => put({ ...now.current, state: 'sent' })}
      still={Boolean(state) && frozen}
    />
  );
}
