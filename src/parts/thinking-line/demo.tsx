'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ThinkingLine, type Status, type Step } from './thinking-line';

import './demo.css';

const QUESTION = 'Why was Anna charged twice in March?';
const ANSWER =
  'Anna was charged twice on 2 March. The first payment timed out, so the checkout tried again and both went through. The second €48.00 is a duplicate.';

/** Each step, when it starts in ms after the agent starts to think, and the seconds it takes. */
const PLAN = [
  { id: 'orders', text: 'Looking up Anna Keller’s orders', at: 1000, took: 2 },
  { id: 'log', text: 'Reading the payment log for 2 March', at: 3000, took: 2 },
  { id: 'policy', text: 'Checking the refund policy', at: 5000, took: 2 },
];
const TOTAL = 7;
/** The question stands alone for a moment before the agent starts. */
const LEAD = 600;

interface Frame {
  status: Status;
  /** How many steps have started. */
  reached: number;
  seconds: number;
  open: boolean;
}

const START: Frame = { status: 'thinking', reached: 0, seconds: 0, open: false };

const STATES: Record<string, Frame> = {
  thinking: { status: 'thinking', reached: 2, seconds: 4, open: false },
  open: { status: 'thinking', reached: 3, seconds: 6, open: true },
  done: { status: 'done', reached: 3, seconds: TOTAL, open: false },
  trail: { status: 'done', reached: 3, seconds: TOTAL, open: true },
  stopped: { status: 'stopped', reached: 2, seconds: 4, open: true },
};

function stepsOf({ status, reached }: Frame): Step[] {
  return PLAN.slice(0, reached).map(({ id, text, took }, index) => ({
    id,
    text,
    // The last step that started is still running, unless the whole thing is done.
    took: index < reached - 1 || status === 'done' ? took : undefined,
  }));
}

/** The answer, typed out. The words still to come hold their room, so no line jumps as it fills. */
function Typed({ text, instant }: { text: string; instant: boolean }) {
  const [shown, setShown] = useState(instant ? text.length : 0);
  const done = shown >= text.length;

  useEffect(() => {
    if (instant || done) return;
    const timer = window.setInterval(() => setShown((count) => Math.min(text.length, count + 2)), 22);
    return () => window.clearInterval(timer);
  }, [text, instant, done]);

  return (
    <p className="tld-answer">
      {text.slice(0, shown)}
      {shown < text.length && <span className="tld-caret" />}
      <span className="tld-untyped" aria-hidden>
        {text.slice(shown)}
      </span>
    </p>
  );
}

export function ThinkingLineDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "thinking", "open", "done", "trail", "stopped". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens the trail by itself while the agent thinks, "stop" presses Stop, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // Only a thinking state lies on the film's clock, so only one can be picked up mid-way.
  const start = !state && from && STATES[from]?.status === 'thinking' ? STATES[from] : undefined;
  const first = state ?? start ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  const [agent, setAgent] = useState(first !== START);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const run = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(run);
  if (drawn !== run) {
    setDrawn(run);
    setFrame(first);
    setAgent(first !== START);
  }
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const stop = useCallback(() => {
    clear();
    setFrame((current) => ({ ...current, status: 'stopped' }));
  }, [clear]);

  useEffect(() => {
    clear();
    if (state) {
      setFrame(state);
      setAgent(true);
      return clear;
    }
    // Picked up from a still, the clock starts where that still stands and what came before it is skipped.
    const skip = start ? LEAD + start.seconds * 1000 : 0;
    const later = (ms: number, run: () => void) => {
      if (ms > skip) timers.current.push(window.setTimeout(run, ms - skip));
    };
    setFrame(first);
    setAgent(Boolean(start));
    later(LEAD, () => setAgent(true));
    PLAN.forEach((step, index) => {
      later(LEAD + step.at, () => setFrame((current) => ({ ...current, reached: index + 1 })));
    });
    for (let second = 1; second < TOTAL; second += 1) {
      later(LEAD + second * 1000, () => setFrame((current) => ({ ...current, seconds: second })));
    }
    later(LEAD + TOTAL * 1000, () => setFrame((current) => ({ ...current, status: 'done', seconds: TOTAL })));
    if (auto === 'open') {
      later(LEAD + 1900, () => setFrame((current) => ({ ...current, open: true })));
      later(LEAD + TOTAL * 1000 + 2600, () => setFrame((current) => ({ ...current, open: false })));
    }
    if (auto === 'stop') later(LEAD + 4400, stop);
    return clear;
  }, [first, start, state, nonce, auto, clear, stop]);

  const still = Boolean(state) && frozen;

  return (
    <div key={run} className="tld" data-still={still}>
      <div className="tld-user">{QUESTION}</div>

      {agent && (
        <div className="tld-body">
          <ThinkingLine
            status={frame.status}
            steps={stepsOf(frame)}
            seconds={frame.seconds}
            open={frame.open}
            onOpenChange={(open) => setFrame((current) => ({ ...current, open }))}
            onStop={stop}
            still={still}
          />
          {frame.status === 'done' && <Typed text={ANSWER} instant={Boolean(state)} />}
        </div>
      )}
    </div>
  );
}
