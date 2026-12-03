'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ConfidenceFader, type ConfidenceDecision } from './confidence-fader';

/** A small seeded random source, so the dots stand in the same place on every visit. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 200 past refunds: most of them sure, a long tail of doubtful ones, and mistakes that thin out as it grows surer. */
const DECISIONS: ConfidenceDecision[] = (() => {
  const random = seeded(7);
  return Array.from({ length: 200 }, (_, id) => {
    const sure = random() < 0.8;
    const bell = (random() + random() + random() + random()) / 4 - 0.5;
    const raw = sure ? 89 + bell * 26 : 50 + random() * 36;
    const confidence = Math.max(50, Math.min(99.9, raw));
    const wrong = random() < 0.42 * ((100 - confidence) / 50) ** 1.6;
    return { id, confidence, wrong };
  });
})();

const START = 85;
const STATES: Record<string, number> = { default: START, strict: 95, loose: 70 };

/** For a recording: the fader slides down to 70, up to 95, and settles on 88. */
const SWEEP = [70, 95, 88];
const SWEEP_AT = 1400;
const STEP = 34;
const REST = 900;

export function ConfidenceFaderDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "default", "strict", "loose". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "sweep" slides the fader by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [value, setValue] = useState(state ?? START);
  const [moving, setMoving] = useState(false);
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setValue(state ?? START);
    setMoving(false);
  }
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    setValue(state ?? START);
    if (state !== null || auto !== 'sweep') return clear;
    // One percent at a time, like a hand on the cap, with a rest at each turn.
    let at = SWEEP_AT;
    let from = START;
    for (const to of SWEEP) {
      const dir = Math.sign(to - from);
      timers.current.push(window.setTimeout(() => setMoving(true), at));
      for (let next = from + dir; dir !== 0 && next !== to + dir; next += dir) {
        const v = next;
        at += STEP;
        timers.current.push(window.setTimeout(() => setValue(v), at));
      }
      timers.current.push(window.setTimeout(() => setMoving(false), at + 40));
      at += REST;
      from = to;
    }
    return clear;
  }, [state, nonce, auto, clear]);

  return (
    <ConfidenceFader
      key={shot}
      title="When it refunds alone"
      note="Last 200 refunds"
      decisions={DECISIONS}
      value={value}
      onChange={setValue}
      moving={moving}
      still={state !== null && frozen}
    />
  );
}
