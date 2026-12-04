'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { LongRun, type Phase, type Status } from './long-run';

const TITLE = 'Translating the help centre into German';
const ARTICLES = 86;
const RESULT = '86 articles translated and saved as drafts';

/** Each phase: when it starts and ends on the demo's own clock, in seconds, and its share of the bar. */
const PLAN = [
  {
    id: 'read',
    from: 0,
    to: 2,
    says: { waiting: 'Read the articles', running: 'Reading the articles', done: 'Read 86 articles' },
  },
  {
    id: 'translate',
    from: 2,
    to: 9.5,
    says: { waiting: 'Translate them', running: 'Translating the articles', done: 'Translated 86 articles' },
  },
  {
    id: 'links',
    from: 9.5,
    to: 11.5,
    says: { waiting: 'Check the links', running: 'Checking the links', done: 'Checked 412 links' },
  },
  {
    id: 'save',
    from: 11.5,
    to: 13,
    says: { waiting: 'Save as drafts', running: 'Saving the drafts', done: 'Saved 86 drafts' },
  },
];
const END = PLAN[PLAN.length - 1].to;
/** The demo runs a seven minute job in thirteen seconds: one of its seconds counts for this many. */
const SCALE = 32;
const TICK = 100;
/** A recording picked up from a still presses its key this soon. */
const PRESS_PICKED_UP = 1000;

interface Frame {
  /** Where the demo's clock stands, in seconds. */
  at: number;
  slow: boolean;
  open?: boolean;
}

const START: Frame = { at: 0, slow: false };

const STATES: Record<string, Frame> = {
  running: { at: 5.2, slow: false },
  open: { at: 5.2, slow: false, open: true },
  slow: { at: 6.4, slow: true },
  done: { at: END, slow: false },
};

function phasesAt(at: number): Phase[] {
  return PLAN.map(({ id, from, to, says }) => {
    const progress = Math.min(1, Math.max(0, (at - from) / (to - from)));
    const status = at >= to ? 'done' : at >= from ? 'running' : 'waiting';
    const count = Math.round(progress * ARTICLES);
    return {
      id,
      says,
      status,
      progress,
      weight: to - from,
      detail: id === 'translate' ? `${count} of ${ARTICLES} articles` : undefined,
      took: (to - from) * SCALE,
    };
  });
}

export function LongRunDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "open", "slow", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens the phases by itself, "notify" presses the key to be told. For a recording. */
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
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => {
      window.clearTimeout(timer);
      window.clearInterval(timer);
    });
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    setFrame(first);
    if (state) return clear;
    // Picked up from a still, the clock goes on from where that still stands.
    const began = performance.now() - first.at * 1000;
    const clock = window.setInterval(() => {
      const at = Math.min(END, (performance.now() - began) / 1000);
      setFrame((current) => ({ ...current, at }));
      if (at >= END) window.clearInterval(clock);
    }, TICK);
    timers.current.push(clock);
    const press = (selector: string) => stage.current?.querySelector<HTMLElement>(selector)?.click();
    if (auto === 'open' && !first.open)
      timers.current.push(window.setTimeout(() => press('.lr-now'), start ? PRESS_PICKED_UP : 3000));
    if (auto === 'notify')
      timers.current.push(window.setTimeout(() => press('.lr-key'), start ? PRESS_PICKED_UP : 2600));
    return clear;
  }, [first, start, state, nonce, auto, clear]);

  const status: Status = frame.at >= END ? 'done' : frame.slow ? 'slow' : 'running';

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      <LongRun
        key={shot}
        title={TITLE}
        status={status}
        phases={phasesAt(frame.at)}
        elapsed={frame.at * SCALE}
        left={(END - frame.at) * SCALE}
        result={RESULT}
        onOpenResult={() => undefined}
        defaultOpen={Boolean(first.open)}
        words={{ result: 'Open the drafts' }}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
