'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { SampleFirst, type SampleItem, type SampleState } from './sample-first';

const TOTAL = 1200;

const FIRST = [
  { id: 'anna', name: 'Anna Keller', detail: 'Renews 12 Jan · €49.00' },
  { id: 'okapi', name: 'Okapi Print Studio', detail: 'Renews 3 Feb · €490.00' },
  { id: 'calder', name: 'Calder Yard Properties', detail: 'Renews 19 Jan · €1,180.00' },
  { id: 'dana', name: 'Dana Whitlock', detail: 'Renews 27 Jan · €49.00' },
  // The one a person catches: this customer has renewed already, and still got a reminder.
  { id: 'tomas', name: 'Tomas Brandt', detail: 'Renewed 2 Dec · €49.00' },
];
const SECOND = [
  { id: 'lumen', name: 'Café Lumen', detail: 'Renews 8 Jan · €120.00' },
  { id: 'sofia', name: 'Sofia Rossi', detail: 'Renews 14 Jan · €49.00' },
  { id: 'harbour', name: 'Harbour Dental', detail: 'Renews 22 Jan · €490.00' },
  { id: 'maya', name: 'Maya Lindqvist', detail: 'Renews 30 Jan · €49.00' },
  { id: 'pine', name: 'Pine Street Bikes', detail: 'Renews 2 Feb · €120.00' },
];

/** How long one of the sample takes, and how fast the rest runs. */
const ONE = 520;
const TICK = 60;
const PER_TICK = 23;
/** A recording: when it marks one wrong, and when it presses the main key. */
const FLAG_AT = 1500;
const ANSWER_AT = 2000;
/** When a film that starts on the finished sample answers. */
const PICK_UP = 1200;

interface Frame {
  state: SampleState;
  set: typeof FIRST;
  /** How many of the sample are done. */
  made: number;
  count: number;
  wrong: string[];
}

const START: Frame = { state: 'sampling', set: FIRST, made: 0, count: 0, wrong: [] };
const REVIEW: Frame = { state: 'review', set: FIRST, made: 5, count: 5, wrong: [] };

const STATES: Record<string, Frame> = {
  sampling: { ...START, made: 3, count: 3 },
  review: REVIEW,
  flagged: { ...REVIEW, wrong: ['tomas'] },
  running: { ...REVIEW, state: 'running', count: 412 },
  done: { ...REVIEW, state: 'done', count: TOTAL },
  stopped: { ...REVIEW, state: 'stopped' },
};

export function SampleFirstDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "sampling", "review", "flagged", "running", "done", "stopped". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "run" runs the rest, "flag" marks one wrong and takes a new sample, by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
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

  /** Does the sample one at a time, then stops and waits. */
  const sample = useCallback(
    (then?: () => void) => {
      const one = () => {
        const frame = now.current;
        if (frame.state !== 'sampling') return;
        const made = frame.made + 1;
        if (made < frame.set.length) {
          put({ ...frame, made, count: made });
          later(ONE, one);
        } else {
          put({ ...frame, made, count: made, state: 'review' });
          then?.();
        }
      };
      later(ONE + 200, one);
    },
    [later, put],
  );

  const run = useCallback(() => {
    if (now.current.state !== 'review') return;
    put({ ...now.current, state: 'running' });
    const tick = () => {
      const frame = now.current;
      if (frame.state !== 'running') return;
      const count = Math.min(TOTAL, frame.count + PER_TICK);
      put({ ...frame, count, state: count === TOTAL ? 'done' : 'running' });
      if (count < TOTAL) later(TICK, tick);
    };
    later(400, tick);
  }, [later, put]);

  const again = useCallback(() => {
    if (now.current.state !== 'review') return;
    put({ state: 'sampling', set: SECOND, made: 0, count: 0, wrong: [] });
    sample();
  }, [put, sample]);

  const toggle = useCallback(
    (id: string) => {
      const { wrong } = now.current;
      if (now.current.state !== 'review') return;
      put({ ...now.current, wrong: wrong.includes(id) ? wrong.filter((other) => other !== id) : [...wrong, id] });
    },
    [put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    const answer = (sampled: boolean) => {
      if (auto === 'flag') {
        const flag = sampled ? PICK_UP : FLAG_AT;
        later(flag, () => toggle('tomas'));
        later(flag + ANSWER_AT, again);
      } else if (auto === 'run') {
        later(sampled ? PICK_UP : ANSWER_AT, run);
      }
    };
    if (first.state === 'review') answer(true);
    else if (first.state === 'sampling') sample(() => answer(false));
    return clear;
  }, [first, state, nonce, auto, clear, later, put, sample, run, again, toggle]);

  const items: SampleItem[] = frame.set.map((item, index) => ({ ...item, done: index < frame.made }));
  const rest = (TOTAL - frame.set.length).toLocaleString('en-US');

  return (
    <SampleFirst
      key={shot}
      title="Renewal reminders"
      detail="To customers who renew in the next 60 days"
      total={TOTAL}
      count={frame.count}
      items={items}
      wrong={frame.wrong}
      onToggle={toggle}
      state={frame.state}
      doing={frame.state === 'running' ? `Sending the other ${rest}` : `Sending the first ${frame.set.length}`}
      onRun={run}
      onAgain={again}
      onStop={() => put({ ...now.current, state: 'stopped' })}
      still={Boolean(state) && frozen}
    />
  );
}
