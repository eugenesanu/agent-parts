'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { SafeStop, type Phase } from './safe-stop';

const PEOPLE = [
  'Anna Keller',
  'Tomás Rivera',
  'Mei Tanaka',
  'Lena Fischer',
  'Omar Haddad',
  'Priya Nair',
  'Jonas Berg',
  'Sofia Rossi',
  'Kwame Mensah',
  'Elif Demir',
  'Lucas Martin',
  'Hana Novak',
];
const TOTAL = PEOPLE.length;
const WORDS = { finished: (count: number) => `${count} moved` };

/** One item takes TICKS reports of progress, TICK ms apart. */
const TICKS = 6;
const TICK = 120;
/** Putting one item back, in ms. */
const BACK = 220;
/** When a recording presses Stop, and how long it rests on the stopped card before the next press. */
const STOP_AT = 3180;
const REST = 2400;
/** When a film that starts already stopped presses Resume, or Undo for that recording. */
const PRESS_STOPPED_AT = 1300;

interface Frame {
  phase: Phase;
  done: number;
  /** How far the item in hand is, 0 to 1. */
  progress: number;
  /** How many an undo puts back. */
  back?: number;
}

const START: Frame = { phase: 'running', done: 0, progress: 0 };

const STATES: Record<string, Frame> = {
  running: { phase: 'running', done: 6, progress: 0.5 },
  stopping: { phase: 'stopping', done: 7, progress: 0.67 },
  stopped: { phase: 'stopped', done: 8, progress: 0 },
  undone: { phase: 'undone', done: 0, progress: 0, back: 8 },
  done: { phase: 'done', done: TOTAL, progress: 0 },
};

export function SafeStopDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "stopping", "stopped", "undone", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "stop", "resume" or "undo" presses the buttons by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const stopped = from === 'stopped';
  const first = state ?? (stopped ? STATES.stopped : START);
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
  const working = useRef(false);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    working.current = false;
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** The agent's own loop: one report of progress, then the next. A stop only takes hold between two items. */
  const tick = useCallback(() => {
    const at = now.current;
    if (at.phase !== 'running' && at.phase !== 'stopping') {
      working.current = false;
      return;
    }
    const progress = at.progress + 1 / TICKS;
    if (progress < 0.999) {
      put({ ...at, progress });
      later(TICK, tick);
      return;
    }
    const done = at.done + 1;
    if (done === TOTAL || at.phase === 'stopping') {
      working.current = false;
      put({ phase: done === TOTAL ? 'done' : 'stopped', done, progress: 0 });
      return;
    }
    put({ phase: 'running', done, progress: 0 });
    later(TICK, tick);
  }, [later, put]);

  const work = useCallback(() => {
    if (working.current) return;
    working.current = true;
    later(TICK, tick);
  }, [later, tick]);

  const stop = useCallback(() => {
    if (now.current.phase !== 'running') return;
    put({ ...now.current, phase: 'stopping' });
    work();
  }, [put, work]);

  const resume = useCallback(() => {
    if (now.current.phase !== 'stopped') return;
    put({ ...now.current, phase: 'running' });
    work();
  }, [put, work]);

  /** Puts the finished items back, the last one first. */
  const back = useCallback(() => {
    const at = now.current;
    if (at.phase !== 'undoing') return;
    if (at.done > 1) {
      put({ ...at, done: at.done - 1 });
      later(BACK, back);
      return;
    }
    put({ ...at, done: 0 });
    later(420, () => put({ phase: 'undone', done: 0, progress: 0, back: at.back }));
  }, [later, put]);

  const undo = useCallback(() => {
    if (now.current.phase !== 'stopped') return;
    put({ ...now.current, phase: 'undoing', back: now.current.done });
    later(BACK + 200, back);
  }, [later, put, back]);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    // Already stopped, the film goes on with the next press: Resume, or Undo for that recording.
    if (stopped) {
      if (auto) later(PRESS_STOPPED_AT, auto === 'undo' ? undo : resume);
      return clear;
    }
    work();
    if (auto) later(STOP_AT, stop);
    if (auto === 'resume') later(STOP_AT + TICKS * TICK + REST, resume);
    if (auto === 'undo') later(STOP_AT + TICKS * TICK + REST, undo);
    return clear;
  }, [first, state, stopped, nonce, auto, clear, later, put, work, stop, resume, undo]);

  const person = PEOPLE[Math.min(frame.done, TOTAL - 1)];
  const current =
    frame.phase === 'running'
      ? `Moving ${person}`
      : frame.phase === 'stopping'
        ? `Finishing ${person} first`
        : frame.phase === 'undoing'
          ? `Putting back ${PEOPLE[Math.max(0, frame.done - 1)]}`
          : undefined;

  return (
    <SafeStop
      key={shot}
      title="Plan change"
      action="Moving customers to Pro annual"
      phase={frame.phase}
      total={TOTAL}
      done={frame.done}
      progress={frame.progress}
      current={current}
      onStop={stop}
      onResume={resume}
      onUndo={undo}
      putBack={frame.back}
      words={WORDS}
      still={Boolean(state) && frozen}
    />
  );
}
