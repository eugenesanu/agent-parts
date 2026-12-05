'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  AfterCall,
  type CallAction,
  type CallAsk,
  type CallDecision,
  type CallQuote,
  type CallTurn,
} from './after-call';

const DURATION = 372;

/** Who spoke when: the agent answers, Maya speaks, and so on, with short pauses between. */
const TURNS: CallTurn[] = (
  [
    ['agent', 0, 6],
    ['caller', 7, 22],
    ['agent', 23, 41],
    ['caller', 42, 63],
    ['agent', 64, 82],
    ['caller', 84, 97],
    ['agent', 99, 118],
    ['caller', 120, 141],
    ['agent', 142, 170],
    ['caller', 172, 199],
    ['agent', 200, 214],
    ['caller', 216, 232],
    ['agent', 233, 262],
    ['caller', 264, 290],
    ['agent', 291, 300],
    ['caller', 302, 318],
    ['agent', 319, 345],
    ['caller', 347, 356],
    ['agent', 357, 372],
  ] as const
).map(([from, start, end]) => ({ from, start, end }));

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (t: number) => {
  const whole = Math.floor(t);
  const part = t - whole;
  const ease = part * part * (3 - 2 * part);
  return hash(whole) * (1 - ease) + hash(whole + 1) * ease;
};

/**
 * A made-up recording's loudness, one sample a second: louder and softer words, and each turn eases in and out.
 * Squared, because a bar shows the loudest second under it and quiet words should still look quiet.
 */
const LEVELS = Array.from({ length: DURATION }, (_, second) => {
  const t = second + 0.5;
  const turn = TURNS.find((each) => each.start <= t && t < each.end);
  if (!turn) return 0;
  const edge = Math.min(1, (t - turn.start) / 3, (turn.end - t) / 3);
  return ((0.3 + 0.7 * noise(t * 0.55 + 4)) * (0.45 + 0.55 * edge)) ** 2;
});

const ASK: CallAsk = {
  what: 'Refund €340.00 to Maya',
  why: 'Over the agent’s €200.00 limit',
  at: 86,
  until: 94,
  approve: 'Refund €340.00',
  decline: 'Decline',
  approved: 'Refunded €340.00 to Maya',
  declined: 'Refund declined',
};

const ACTIONS: CallAction[] = [
  {
    id: 'address',
    what: 'Updated Maya’s billing address',
    detail: 'Was 14 Harbour Street',
    at: 210,
    until: 218,
    undoable: true,
  },
  { id: 'receipt', what: 'Sent a receipt for invoice 1042', at: 322, until: 330 },
];

const QUOTES: CallQuote[] = [
  { id: 'charged', from: 'caller', text: 'I was charged twice for the annual plan.', at: 14, until: 20 },
  {
    id: 'colleague',
    from: 'agent',
    text: 'I see both charges. A colleague will approve the refund today.',
    at: 100,
    until: 107,
  },
  { id: 'receipt', from: 'caller', text: 'Can you send the receipt to my new address?', at: 303, until: 309 },
];

/** The recording moves on every tick, at the call's own pace. */
const TICK = 250;
/** Once a stretch has played, the playhead rests on its end for a moment before the call rests whole again. */
const HOLD = 900;

interface Frame {
  position: number | null;
  from: number;
  until?: number;
  playing: boolean;
  decision?: CallDecision;
  undone: string[];
}

const READY: Frame = { position: null, from: 0, playing: false, undone: [] };

const STATES: Record<string, Frame> = {
  ready: READY,
  playing: { position: 16.5, from: 14, until: 20, playing: true, undone: [] },
  decided: { ...READY, decision: 'approved' },
  undone: { ...READY, undone: ['address'] },
};

export function AfterCallDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "ready", "playing", "decided", "undone". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "decide", "play" or "undo" presses by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const still = Boolean(state) && frozen;
  const [frame, setFrame] = useState<Frame>(state ?? READY);
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(state ?? READY);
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

  const play = useCallback(
    (at: number, until?: number) => {
      const current = now.current;
      // Play after a pause goes on from where it stopped, with the stretch it was playing.
      if (
        !current.playing &&
        current.position !== null &&
        Math.abs(at - current.position) < 0.01 &&
        until === undefined
      ) {
        put({ ...current, playing: true });
        return;
      }
      put({ ...current, position: at, from: at, until, playing: true });
    },
    [put],
  );

  const pause = useCallback(() => put({ ...now.current, playing: false }), [put]);

  const seek = useCallback((at: number) => put({ ...now.current, position: at, from: at, until: undefined }), [put]);

  const decide = useCallback(
    (decision: CallDecision) => {
      if (!now.current.decision) put({ ...now.current, decision });
    },
    [put],
  );

  const undo = useCallback(
    (id: string) => {
      if (!now.current.undone.includes(id)) put({ ...now.current, undone: [...now.current.undone, id] });
    },
    [put],
  );

  const tick = useCallback(() => {
    const current = now.current;
    if (!current.playing || current.position === null) return;
    const end = current.until ?? DURATION;
    const next = current.position + TICK / 1000;
    if (next < end) {
      put({ ...current, position: next });
      return;
    }
    put({ ...current, position: end, playing: false });
    later(HOLD, () => {
      const after = now.current;
      if (!after.playing && after.position === end) put({ ...after, position: null, until: undefined });
    });
  }, [later, put]);

  useEffect(() => {
    if (!frame.playing || still) return;
    const timer = window.setInterval(tick, TICK);
    return () => window.clearInterval(timer);
  }, [frame.playing, still, tick]);

  useEffect(() => {
    clear();
    put(state ?? READY);
    if (state || !auto) return clear;
    if (auto === 'decide') {
      later(700, () => play(ASK.at, ASK.until));
      later(3300, () => decide('approved'));
    } else if (auto === 'play') {
      later(700, () => play(QUOTES[1].at, QUOTES[1].until));
    } else if (auto === 'undo') {
      later(700, () => play(ACTIONS[0].at, ACTIONS[0].until));
      later(3000, () => undo('address'));
    }
    return clear;
  }, [state, nonce, auto, clear, later, put, play, decide, undo]);

  return (
    <AfterCall
      key={shot}
      title="Call with Maya Lindqvist"
      detail="Today 14:02"
      caller="Maya"
      duration={DURATION}
      turns={TURNS}
      levels={LEVELS}
      ask={ASK}
      decision={frame.decision}
      decidedAt="14:20"
      onDecide={decide}
      actions={ACTIONS.map((action) => ({ ...action, undone: frame.undone.includes(action.id) }))}
      onUndo={undo}
      quotes={QUOTES}
      position={frame.position}
      from={frame.from}
      playing={frame.playing}
      onPlay={play}
      onPause={pause}
      onSeek={seek}
      still={still}
    />
  );
}
