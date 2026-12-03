'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { StreamedAnswer } from '../streamed-answer/streamed-answer';
import { ChartAnswer, type Field, type Point, type View } from './chart-answer';

import './demo.css';

const QUESTION = 'Did the new sizing guide change refunds?';
const ANSWER =
  'Yes. Refunds fell by about a third once the sizing guide went live: **41 a week** over the four weeks since, down from 61 before.\n\nThis week is still running, so its bar is striped.';

const POINTS: Point[] = [
  { id: 'w1', name: 'Week of 14 Sep', value: 58, tick: 'Sep' },
  { id: 'w2', name: 'Week of 21 Sep', value: 63 },
  { id: 'w3', name: 'Week of 28 Sep', value: 57 },
  { id: 'w4', name: 'Week of 5 Oct', value: 66, tick: 'Oct' },
  { id: 'w5', name: 'Week of 12 Oct', value: 61 },
  { id: 'w6', name: 'Week of 19 Oct', value: 59 },
  { id: 'w7', name: 'Week of 26 Oct', value: 62 },
  { id: 'w8', name: 'Week of 2 Nov', value: 49, tick: 'Nov' },
  { id: 'w9', name: 'Week of 9 Nov', value: 41 },
  { id: 'w10', name: 'Week of 16 Nov', value: 38 },
  { id: 'w11', name: 'Week of 23 Nov', value: 36 },
  { id: 'w12', name: 'Week of 30 Nov', value: 11, tick: 'Dec', partial: true },
];
/** The weeks since the guide went live: what the answer is about. */
const SINCE = ['w8', 'w9', 'w10', 'w11', 'w12'];

const METHOD: Field[] = [
  { label: 'Counted', value: 'Refunds issued' },
  { label: 'Grouped by', value: 'Week, from Monday' },
  { label: 'Left out', value: 'Test orders and 14 chargebacks' },
  { label: 'Read', value: '601 rows in Refunds' },
];

/** The answer arrives a few characters at a time. */
const PIECE = 5;
const EVERY = 45;

interface Frame {
  /** How much of the answer has arrived. */
  arrived: number;
  view: View;
  active: string | null;
  open: boolean;
}

const START: Frame = { arrived: 0, view: 'chart', active: null, open: false };
const WHOLE: Frame = { ...START, arrived: ANSWER.length };

const STATES: Record<string, Frame> = {
  chart: WHOLE,
  bar: { ...WHOLE, active: 'w10' },
  table: { ...WHOLE, view: 'table' },
  method: { ...WHOLE, open: true },
};

export function ChartAnswerDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "chart", "bar", "table", "method". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "hover" walks along the bars, "table" turns to the table and back, "method" opens how it was counted. For a recording. */
  auto?: string;
  /** "card" draws the chart alone, with no question and no words over it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  // Alone, the chart is there from the start. In the chat it follows the words.
  const first = state ?? (alone ? WHOLE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}`;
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

  useEffect(() => {
    clear();
    put(state ?? (alone ? WHOLE : START));
    if (state) return clear;

    // The words arrive first. The chart follows once they are whole.
    const steps = alone ? 0 : Math.ceil(ANSWER.length / PIECE);
    for (let step = 1; step <= steps; step += 1) {
      later(500 + step * EVERY, () => put({ ...now.current, arrived: Math.min(ANSWER.length, step * PIECE) }));
    }
    const ready = (alone ? 0 : 500 + steps * EVERY) + 1600;
    if (auto === 'hover') {
      SINCE.forEach((id, index) => later(ready + index * 620, () => put({ ...now.current, active: id })));
      later(ready + SINCE.length * 620 + 400, () => put({ ...now.current, active: null }));
    }
    if (auto === 'table') {
      later(ready, () => put({ ...now.current, view: 'table' }));
      later(ready + 2600, () => put({ ...now.current, view: 'chart' }));
    }
    if (auto === 'method') later(ready, () => put({ ...now.current, open: true }));
    return clear;
  }, [state, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const whole = frame.arrived >= ANSWER.length;

  return (
    <div key={shot} className="cad" data-alone={alone} data-still={still}>
      {!alone && <div className="cad-user">{QUESTION}</div>}
      {!alone && (
        <StreamedAnswer text={ANSWER.slice(0, frame.arrived)} status={whole ? 'done' : 'streaming'} still={still} />
      )}
      {whole && (
        <ChartAnswer
          title="Refunds per week"
          range="14 Sep to 2 Dec"
          points={POINTS}
          focus={SINCE}
          total={{ value: '601', label: 'refunds in 12 weeks' }}
          note={{ before: 'w8', text: 'Sizing guide live' }}
          method={METHOD}
          view={frame.view}
          onViewChange={(next) => put({ ...now.current, view: next })}
          active={frame.active}
          onActiveChange={(id) => put({ ...now.current, active: id })}
          open={frame.open}
          onOpenChange={(open) => put({ ...now.current, open })}
          still={still}
        />
      )}
    </div>
  );
}
