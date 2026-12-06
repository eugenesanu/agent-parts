'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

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

/** Something an answer took out of the job: a supplier, a file, a source. */
export interface LeftOut {
  id: string;
  /** Who or what it is, for example "Halden Freight". */
  name: string;
  /** Why it is out, in a few words. */
  reason?: string;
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
  /** What an answer left out of the job. It waits in a strip under the card, where it can be brought back. */
  leftOut?: LeftOut[];
  onBringBack?: (id: string) => void;
  /** Starts with each agent's result open, once the job is merging or done. */
  defaultSummaryOpen?: boolean;
  /** Starts with the strip under the card open. */
  defaultLeftOutOpen?: boolean;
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
  /** Opens what each agent brought back, once the list has folded away. */
  summary: 'Summary',
  /** The strip under the card. */
  leftOut: (count: number) => (count === 1 ? '1 left out' : `${count} left out`),
  bringBack: 'Bring back',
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

function Chevron() {
  return (
    <svg className="pa-chevron" viewBox="0 0 16 16" aria-hidden>
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

/**
 * One job split across several agents that run at the same time, drawn as a fork and a join: the lead at the top,
 * one branch per agent, one merged result at the foot. An agent that gets stuck asks in its own row, and the
 * others keep going. Once all are back the branches fold away behind the result, and what an answer left out waits
 * in a strip under the card.
 */
export function ParallelAgents({
  title,
  lead,
  workers,
  state,
  merging = '',
  outcome = '',
  onAnswer,
  leftOut,
  onBringBack,
  defaultSummaryOpen = false,
  defaultLeftOutOpen = false,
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

  // While agents are out the branches show. All back, they fold away behind the result, and a press opens them.
  const settled = state !== 'running';
  const [summaryOpen, setSummaryOpen] = useState(defaultSummaryOpen);
  // The fold that follows the last agent waits a beat, so its check is seen. One the person asked for does not.
  const [touched, setTouched] = useState(false);
  const treeOpen = !settled || summaryOpen;
  const treeId = useId();

  const left = leftOut ?? [];
  const hasLeft = left.length > 0;
  // The strip keeps its last words while it folds away.
  const leftShown = useRef(left);
  if (hasLeft) leftShown.current = left;
  const [leftOpen, setLeftOpen] = useState(defaultLeftOutOpen);
  const [hadLeft, setHadLeft] = useState(hasLeft);
  if (hadLeft !== hasLeft) {
    setHadLeft(hasLeft);
    if (!hasLeft) setLeftOpen(false);
  }
  const leftId = useId();

  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Set by a press on an answer or on Bring back: its keys fold away a moment later, and the keyboard goes to the pill.
  const answered = useRef(false);
  const askingIds = asking.map((worker) => worker.id).join(' ');
  const leftIds = left.map((one) => one.id).join(' ');

  useLayoutEffect(() => {
    // A late answer must not pull the keyboard out of a field the person has moved on to.
    const at = document.activeElement;
    if (answered.current && (at === document.body || root.current?.contains(at)))
      pill.current?.focus({ preventScroll: true });
    answered.current = false;
  }, [askingIds, leftIds]);

  const join = (
    <>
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
    </>
  );

  return (
    <div ref={root} className="pa" data-state={state} data-still={still} data-under={hasLeft}>
      <div className="pa-card">
        <div className="pa-head">
          <div className="pa-title">{title}</div>
          <span ref={pill} className="pa-pill" data-tone={state === 'done' ? 'done' : undefined} tabIndex={-1}>
            <span key={pillWord} className="pa-swap">
              {pillWord}
            </span>
          </span>
        </div>

        <div id={treeId} className="pa-tree" data-open={treeOpen} data-auto={!touched} inert={!treeOpen}>
          <div className="pa-tree-in">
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
                  worker.state === 'asking'
                    ? words.hasQuestion
                    : worker.state === 'queued'
                      ? words.queued
                      : worker.line;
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
          </div>
        </div>

        {/* The join: nothing is merged until every agent is back. Then it is the key that opens what each one brought. */}
        {settled ? (
          <button
            type="button"
            className="pa-node pa-join"
            data-tone={state === 'done' ? 'done' : undefined}
            aria-expanded={treeOpen}
            aria-controls={treeId}
            onClick={() => {
              setTouched(true);
              setSummaryOpen((open) => !open);
            }}
          >
            {join}
            <span className="pa-more">
              <span className="pa-more-word">{words.summary}</span>
              <Chevron />
            </span>
          </button>
        ) : (
          <div className="pa-node pa-join">{join}</div>
        )}

        <span className="pa-sr" role="status">
          {state === 'done'
            ? outcome
            : asking.map((worker) => words.asks(worker.name, worker.question ?? '')).join(' ')}
        </span>
      </div>

      {/* Under the card, on the shell: what an answer left out, and the way to bring it back. */}
      <div className="pa-under" data-open={hasLeft} inert={!hasLeft}>
        <div className="pa-under-in">
          {leftShown.current.length > 0 && (
            <>
              <button
                type="button"
                className="pa-under-head"
                aria-expanded={leftOpen}
                aria-controls={leftId}
                onClick={() => setLeftOpen((open) => !open)}
              >
                <span>{words.leftOut(leftShown.current.length)}</span>
                <Chevron />
              </button>
              <div id={leftId} className="pa-left-fold" data-open={leftOpen} inert={!leftOpen}>
                <ul className="pa-left">
                  {leftShown.current.map((one) => (
                    <li key={one.id} className="pa-left-row">
                      <span className="pa-left-words">
                        <span className="pa-left-name">{one.name}</span>
                        {one.reason && <span className="pa-left-reason">{one.reason}</span>}
                      </span>
                      <button
                        type="button"
                        className="pa-key"
                        data-size="small"
                        onClick={() => {
                          answered.current = true;
                          onBringBack?.(one.id);
                        }}
                      >
                        {words.bringBack}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
