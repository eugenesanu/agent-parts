'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';

import './parallel-agents.css';

export type WorkerState = 'queued' | 'running' | 'asking' | 'done';
export type ParallelState = 'running' | 'merging' | 'done';

export interface WorkerChoice {
  id: string;
  label: string;
}

export interface Worker {
  id: string;
  /** Its share of the job, for example "Prices". */
  name: string;
  state: WorkerState;
  /** The step in hand while it runs, or what came of it once done. */
  line?: string;
  /** What it cannot decide alone, asked while it is "asking". */
  question?: string;
  /** The ways to answer. The last one is the agent's pick and gets the white key. */
  choices?: WorkerChoice[];
}

export interface ParallelAgentsProps {
  /** The whole job, for example "Supplier shortlist". */
  title: string;
  /** What the lead did to start it, for example "Lead agent split the brief in 4". */
  lead: string;
  workers: Worker[];
  /** "running" while any agent is out, "merging" once all are back, then "done". */
  state: ParallelState;
  /** The step in hand while it merges, for example "Merging 4 results". */
  merging?: string;
  /** What came of it all, for example "Shortlist of 3 suppliers ready". */
  outcome?: string;
  onAnswer?: (workerId: string, choiceId: string) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  running: (count: number) => `${count} running`,
  asking: (count: number) => (count === 1 ? '1 needs you' : `${count} need you`),
  merging: 'Merging',
  done: 'Done',
  /** Said where the step would be, while an agent waits for an answer. */
  hasQuestion: 'Has a question',
  queued: 'Not started',
  /** The join, while agents are still out. */
  waitingFor: (left: number, total: number) => `Waiting for ${left} of ${total}`,
  /** Read once by screen readers when an agent asks, and at the end. */
  asks: (name: string, question: string) => `${name} asks: ${question}`,
};

function Mark({ state }: { state: WorkerState }) {
  return (
    <span className="pa-mark" data-state={state} aria-hidden>
      {state === 'queued' && (
        <svg viewBox="0 0 18 18">
          <circle className="pa-ring" cx="9" cy="9" r="6" />
        </svg>
      )}
      {state === 'running' && (
        <svg className="pa-spin" viewBox="0 0 18 18">
          <circle cx="9" cy="9" r="6" />
        </svg>
      )}
      {state === 'asking' && (
        <svg className="pa-flag" viewBox="0 0 18 18">
          <circle cx="9" cy="9" r="6" />
          <circle className="pa-point" cx="9" cy="9" r="2" />
        </svg>
      )}
      {state === 'done' && (
        <svg viewBox="0 0 18 18">
          <path className="pa-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
        </svg>
      )}
    </span>
  );
}

/**
 * One job split across several agents that run at the same time, drawn as a fork and a join: the lead at the top,
 * one branch per agent, one merged result at the foot. An agent that gets stuck asks in its own row, and the
 * others keep going.
 */
export function ParallelAgents({
  title,
  lead,
  workers,
  state,
  merging = '',
  outcome = '',
  onAnswer,
  still = false,
  words: ownWords,
}: ParallelAgentsProps) {
  const words = { ...WORDS, ...ownWords };
  const asking = workers.filter((worker) => worker.state === 'asking');
  const out = workers.filter((worker) => worker.state !== 'done').length;
  const running = workers.filter((worker) => worker.state === 'running').length;
  const pillWord =
    state === 'done'
      ? words.done
      : state === 'merging'
        ? words.merging
        : asking.length > 0
          ? words.asking(asking.length)
          : words.running(running);
  const joinLine = state === 'done' ? outcome : state === 'merging' ? merging : words.waitingFor(out, workers.length);

  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Set by a press on an answer: its keys fold away a moment later, and the keyboard goes to the pill.
  const answered = useRef(false);
  const askingIds = asking.map((worker) => worker.id).join(' ');

  useLayoutEffect(() => {
    // A late answer must not pull the keyboard out of a field the person has moved on to.
    const at = document.activeElement;
    if (answered.current && (at === document.body || root.current?.contains(at)))
      pill.current?.focus({ preventScroll: true });
    answered.current = false;
  }, [askingIds]);

  return (
    <div ref={root} className="pa" data-state={state} data-still={still}>
      <div className="pa-head">
        <div className="pa-title">{title}</div>
        <span ref={pill} className="pa-pill" data-tone={state === 'done' ? 'done' : undefined} tabIndex={-1}>
          <span key={pillWord} className="pa-swap">
            {pillWord}
          </span>
        </span>
      </div>

      {/* The fork: one point, then one branch per agent off the same trunk. */}
      <div className="pa-node">
        <span className="pa-dot" aria-hidden />
        <span>{lead}</span>
      </div>

      <ul className="pa-branches">
        {workers.map((worker, index) => {
          const isAsking = worker.state === 'asking';
          const choices = worker.choices ?? [];
          const line =
            worker.state === 'asking' ? words.hasQuestion : worker.state === 'queued' ? words.queued : worker.line;
          return (
            <li key={worker.id} className="pa-worker" style={{ '--pa-i': index } as CSSProperties}>
              <div className="pa-row">
                <Mark key={worker.state} state={worker.state} />
                <span className="pa-name">{worker.name}</span>
                <span className="pa-line">
                  <span
                    key={`${worker.state}-${line}`}
                    className={worker.state === 'running' ? 'pa-swap pa-working' : 'pa-swap'}
                  >
                    {line}
                  </span>
                </span>
              </div>
              {/* A stuck agent asks here, in its own branch. Nothing else stops for it. */}
              <div className="pa-fold" data-open={isAsking} inert={!isAsking}>
                <div className="pa-fold-in">
                  <div className="pa-ask">
                    <div className="pa-question">{worker.question}</div>
                    {choices.length > 0 && (
                      <div className="pa-actions" data-single={choices.length === 1}>
                        {choices.map((choice, at) => (
                          <button
                            key={choice.id}
                            type="button"
                            className="pa-key"
                            data-main={at === choices.length - 1 ? 'true' : undefined}
                            onClick={() => {
                              answered.current = true;
                              onAnswer?.(worker.id, choice.id);
                            }}
                          >
                            {choice.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* The join: nothing is merged until every agent is back. */}
      <div className="pa-node pa-join" data-tone={state === 'done' ? 'done' : undefined}>
        <span className="pa-mark" data-state={state} aria-hidden>
          {state === 'running' && <span className="pa-dot" data-hollow="true" />}
          {state === 'merging' && (
            <svg className="pa-spin" viewBox="0 0 18 18">
              <circle cx="9" cy="9" r="6" />
            </svg>
          )}
          {state === 'done' && (
            <svg viewBox="0 0 18 18">
              <path className="pa-check pa-check-done" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
            </svg>
          )}
        </span>
        <span key={`${state}-${joinLine}`} className={state === 'merging' ? 'pa-swap pa-working' : 'pa-swap'}>
          {joinLine}
        </span>
      </div>

      <span className="pa-sr" role="status">
        {state === 'done' ? outcome : asking.map((worker) => words.asks(worker.name, worker.question ?? '')).join(' ')}
      </span>
    </div>
  );
}
