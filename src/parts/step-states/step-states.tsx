'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

import './step-states.css';

export type StepState = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'skipped';

export interface RunStep {
  name: string;
  state: StepState;
  /** Replaces the state's word in the step's name tag, for example "Not needed, under €1,000". */
  note?: string;
}

export interface Run {
  id: string;
  name: string;
  steps: RunStep[];
  /** One line on where the run stands: "Paying 14 invoices", "Waits for your approval". */
  line: string;
}

export interface StepStatesProps {
  title: string;
  /** The grey line under the title. */
  subtitle?: string;
  runs: Run[];
  /** Give it to put an Approve key on every run that waits for a person. */
  onApprove?: (runId: string) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  /** The corner, while runs wait for a person, while they run, and once all are through. */
  waiting: (count: number) => (count === 1 ? '1 waits for you' : `${count} wait for you`),
  running: (count: number) => `${count} running`,
  done: 'All done',
  approve: 'Approve',
  steps: 'Steps',
  state: {
    queued: 'Not started',
    running: 'Running',
    waiting: 'Waits for you',
    done: 'Done',
    failed: 'Failed',
    skipped: 'Skipped',
  } satisfies Record<StepState, string>,
};

/** One mark for each state a step can be in. A step that changes draws its new mark in; the old one goes at once. */
function Mark({ state }: { state: StepState }) {
  const [first] = useState(state);
  return (
    <svg
      key={state}
      className="sp-mark"
      data-state={state}
      data-fresh={state !== first}
      viewBox="0 0 20 20"
      aria-hidden
    >
      {state === 'queued' && <circle className="sp-ring" cx="10" cy="10" r="8.25" />}
      {state === 'running' && (
        <>
          <circle className="sp-track" cx="10" cy="10" r="8.25" />
          <circle className="sp-arc" cx="10" cy="10" r="8.25" />
        </>
      )}
      {state === 'waiting' && (
        <>
          <circle className="sp-disc" cx="10" cy="10" r="9.25" />
          <path className="sp-bars" d="M8 7.25v5.5M12 7.25v5.5" />
        </>
      )}
      {state === 'done' && (
        <>
          <circle className="sp-disc" cx="10" cy="10" r="9.25" />
          <path className="sp-draw" d="M6.6 10.3l2.3 2.3 4.5-4.9" pathLength={1} />
        </>
      )}
      {state === 'failed' && (
        <>
          <circle className="sp-disc" cx="10" cy="10" r="9.25" />
          <path className="sp-draw" d="M10 5.5v5" pathLength={1} />
          <path className="sp-draw" d="M9.7 13.7a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" pathLength={1} />
        </>
      )}
      {state === 'skipped' && (
        <>
          <circle className="sp-ring" cx="10" cy="10" r="8.25" />
          <path className="sp-dash" d="M7 10h6" />
        </>
      )}
    </svg>
  );
}

/** The run's line. New words type in, one letter after the other, in half a second at most; the old ones go at once. Screen readers get them whole. */
function Typed({ text }: { text: string }) {
  const [last, setLast] = useState(text);
  const [typed, setTyped] = useState(false);
  if (text !== last) {
    setLast(text);
    setTyped(true);
  }
  if (!typed) return <span className="sp-words">{text}</span>;
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <span key={text} className="sp-words">
      <span className="sp-sr">{text}</span>
      <span aria-hidden style={{ '--sp-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="sp-letter" style={{ '--sp-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}

const waits = (run: Run) => run.steps.some((step) => step.state === 'waiting');
const busy = (run: Run) => run.steps.some((step) => step.state === 'running' || step.state === 'failed');
const passed = (step?: RunStep) => step?.state === 'done' || step?.state === 'skipped';

/**
 * A list of runs, each run's steps as a row of small marks: not started, running, waits for you, failed, skipped, done.
 * The marks line up in one column, so the list reads at a glance. A run that waits for a person gets an Approve key.
 */
export function StepStates({ title, subtitle, runs, onApprove, words: ownWords, still = false }: StepStatesProps) {
  const words = { ...WORDS, ...ownWords };
  const waiting = runs.filter(waits).length;
  const running = runs.filter(busy).length;
  const pill =
    waiting > 0
      ? { kind: 'waiting', text: words.waiting(waiting) }
      : running > 0
        ? { kind: 'running', text: words.running(running) }
        : { kind: 'done', text: words.done };
  const root = useRef<HTMLDivElement>(null);
  // The run whose Approve key was pressed from the keyboard. Once its key folds away, focus goes on.
  const refocus = useRef<string | null>(null);

  const approve = (id: string) => {
    if (root.current?.contains(document.activeElement)) refocus.current = id;
    onApprove?.(id);
  };

  useEffect(() => {
    const id = refocus.current;
    const node = root.current;
    const run = runs.find((item) => item.id === id);
    if (!id || !node || (run && waits(run))) return;
    refocus.current = null;
    const at = document.activeElement;
    if (at && at !== document.body && !node.contains(at)) return;
    const target =
      node.querySelector<HTMLElement>('.sp-fold[data-open="true"] .sp-key') ??
      node.querySelector<HTMLElement>('.sp-pill');
    target?.focus({ preventScroll: true });
  }, [runs]);

  return (
    <div ref={root} className="sp" data-still={still}>
      <div className="sp-head">
        <div className="sp-title">{title}</div>
        <span className="sp-pill" role="status" data-kind={pill.kind} tabIndex={-1}>
          <span key={pill.text} className="sp-pill-words">
            {pill.text}
          </span>
        </span>
      </div>
      {subtitle && <div className="sp-sub">{subtitle}</div>}

      <ul className="sp-runs">
        {runs.map((run, index) => {
          const asks = waits(run);
          return (
            <li key={run.id} className="sp-run" style={{ '--sp-i': index } as CSSProperties}>
              <span className="sp-name">{run.name}</span>
              <ol className="sp-steps" aria-label={`${words.steps}: ${run.name}`}>
                {run.steps.map((step, at) => {
                  const said = step.note ?? words.state[step.state];
                  return (
                    <li key={step.name} className="sp-step">
                      {at > 0 && <span className="sp-link" data-lit={passed(run.steps[at - 1])} aria-hidden />}
                      <span
                        className="sp-dot"
                        data-tip={`${step.name} · ${said}`}
                        tabIndex={0}
                        role="img"
                        aria-label={`${step.name}: ${said}`}
                      >
                        <Mark state={step.state} />
                      </span>
                    </li>
                  );
                })}
              </ol>
              <span className="sp-line" data-state={asks ? 'waiting' : busy(run) ? 'busy' : 'rest'}>
                <Typed text={run.line} />
              </span>
              {onApprove && (
                <div className="sp-fold" data-open={asks}>
                  <div className="sp-fold-in" inert={!asks}>
                    <button type="button" className="sp-key" onClick={() => approve(run.id)}>
                      {words.approve}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
