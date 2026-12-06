'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ReviewFindings, type Finding, type FindingState, type Phase } from './review-findings';

import './demo.css';

const FINDINGS: Finding[] = [
  {
    id: 'refund',
    title: 'Refund total counts partial refunds in full',
    file: 'refunds/summary.ts',
    severity: 'critical',
    detail: 'Every refund row adds the whole order amount. The fix adds only what was given back.',
    result: '+6 −2',
  },
  {
    id: 'range',
    title: 'Date filter drops the last day of the range',
    file: 'reports/filters.ts',
    severity: 'bug',
    detail: 'The end date is compared at midnight, so that day is left out. The fix compares to the end of the day.',
    result: '+1 −1',
  },
  {
    id: 'retry',
    title: 'Retry loop never gives up',
    file: 'jobs/send-email.ts',
    severity: 'bug',
    detail: 'A message that keeps failing is tried forever. The fix stops after five tries and reports it.',
    result: '+5 −1',
  },
  {
    id: 'rounding',
    title: 'Price is rounded twice',
    file: 'cart/total.ts',
    severity: 'bug',
    detail:
      'The line total is rounded, then the sum is rounded again, which can be a cent off. The fix rounds once, at the end.',
    result: '+2 −4',
  },
  {
    id: 'loading',
    title: 'Empty state flashes while orders load',
    file: 'orders/page.tsx',
    severity: 'nit',
    detail: '“No orders yet” shows for a moment before the list arrives. The fix waits for the first answer.',
    result: '+3 −1',
  },
];
const IDS = FINDINGS.map((finding) => finding.id);

const OPENING = 'I read the 14 files you changed. One finding is critical. Fix it before you merge.';
const CLOSING = 'All in. The tests still pass.';
/** Typing speed: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
/** When the agent starts to type, and when the card follows, once the line is out. */
const SAY_AT = 700;
const CARD_AT = SAY_AT + Math.ceil(OPENING.length / TYPE_CHARS) * TYPE_MS + 260;

/** How long one fix takes, in ms, and the beat between the press and the first fix. */
const FIX_MS = 1250;
const START_MS = 460;
/** When a film that starts on the card presses its key. */
const PRESS_AFTER = 1200;

interface Frame {
  /** How far the chat has come: 0 the request, 1 the agent's line, 2 the card. */
  step: number;
  phase: Phase;
  states: Record<string, FindingState>;
}

const START: Frame = { step: 0, phase: 'choosing', states: {} };

const STATES: Record<string, Frame & { picked?: string[]; open?: string }> = {
  choosing: { step: 2, phase: 'choosing', states: {} },
  picked: { step: 2, phase: 'choosing', states: {}, picked: IDS.filter((id) => id !== 'loading'), open: 'range' },
  fixing: {
    step: 2,
    phase: 'fixing',
    states: { refund: 'fixed', range: 'fixed', retry: 'fixing', rounding: 'waiting', loading: 'waiting' },
  },
  stopped: {
    step: 2,
    phase: 'stopped',
    states: { refund: 'fixed', range: 'fixed', retry: 'fixed', rounding: 'waiting', loading: 'waiting' },
  },
  done: {
    step: 2,
    phase: 'done',
    states: { refund: 'fixed', range: 'fixed', retry: 'fixed', rounding: 'fixed', loading: 'fixed' },
  },
};

/** What the agent says, typed out. The words still to come hold their room, so no line jumps as it fills. */
function Typed({ text, instant, wait = 0 }: { text: string; instant: boolean; wait?: number }) {
  const [shown, setShown] = useState(instant ? text.length : 0);
  const done = shown >= text.length;

  useEffect(() => {
    if (instant || done) return;
    let typing = 0;
    const start = window.setTimeout(() => {
      typing = window.setInterval(() => setShown((count) => Math.min(text.length, count + TYPE_CHARS)), TYPE_MS);
    }, wait);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(typing);
    };
  }, [text, instant, wait, done]);

  return (
    <p className="rfd-say">
      {text.slice(0, shown)}
      {shown > 0 && shown < text.length && <span className="rfd-caret" />}
      <span className="rfd-untyped" aria-hidden>
        {text.slice(shown)}
      </span>
    </p>
  );
}

export function ReviewFindingsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "choosing", "picked", "fixing", "stopped", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "fix" presses the main button by itself, "stop" also stops halfway, for a recording. */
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
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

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

  /** The agent's own loop: the fix in hand is done, the next one starts. A stop takes hold between two fixes. */
  const next = useCallback(() => {
    const at = now.current;
    if (at.phase !== 'fixing' && at.phase !== 'stopping') return;
    const states = { ...at.states };
    const inHand = IDS.find((id) => states[id] === 'fixing');
    if (inHand) states[inHand] = 'fixed';
    const upNext = IDS.find((id) => states[id] === 'waiting');
    if (!upNext) {
      put({ ...at, phase: 'done', states });
      return;
    }
    if (at.phase === 'stopping') {
      put({ ...at, phase: 'stopped', states });
      return;
    }
    states[upNext] = 'fixing';
    put({ ...at, states });
    later(FIX_MS, next);
  }, [later, put]);

  const apply = useCallback(
    (ids: string[]) => {
      const at = now.current;
      if (at.phase !== 'choosing' && at.phase !== 'stopped') return;
      const states = { ...at.states };
      IDS.forEach((id) => {
        if (states[id] !== 'fixed') states[id] = ids.includes(id) ? 'waiting' : 'skipped';
      });
      put({ ...at, phase: 'fixing', states });
      later(START_MS, next);
    },
    [later, put, next],
  );

  const stop = useCallback(() => {
    if (now.current.phase === 'fixing') put({ ...now.current, phase: 'stopping' });
  }, [put]);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    if (!start) {
      later(SAY_AT, () => put({ ...now.current, step: 1 }));
      later(CARD_AT, () => put({ ...now.current, step: 2 }));
    }
    if (auto && first.phase === 'choosing') {
      const press = () => stage.current?.querySelector<HTMLButtonElement>('.rf-key')?.click();
      const pressAt = start ? PRESS_AFTER : CARD_AT + 2400;
      later(pressAt, press);
      if (auto === 'stop') later(pressAt + START_MS + FIX_MS * 2 + 300, press);
    }
    return clear;
  }, [first, start, state, nonce, auto, clear, later, put]);

  const still = Boolean(state) && frozen;
  const shown = state ?? start;
  const findings = FINDINGS.map((finding) => ({ ...finding, state: frame.states[finding.id] }));

  return (
    <div ref={stage} className="rfd" data-still={still}>
      <div className="rfd-user">Review my branch before I merge</div>
      {frame.step >= 1 && <Typed key={`open-${shot}`} text={OPENING} instant={Boolean(shown)} />}
      {frame.step >= 2 && (
        <ReviewFindings
          key={shot}
          findings={findings}
          phase={frame.phase}
          defaultSelected={shown?.picked}
          defaultOpen={shown?.open}
          onApply={apply}
          onStop={stop}
          onReview={() => undefined}
          still={still}
        />
      )}
      {frame.phase === 'done' && <Typed key={`close-${shot}`} text={CLOSING} instant={Boolean(state)} wait={500} />}
    </div>
  );
}
