'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

import { CornerGlow, holdOnce, PRESS_AGAIN, Shimmer, usePress } from '@/parts/kit/ui';

import './parallel-agents.css';

export type WorkerState = 'queued' | 'running' | 'asking' | 'done' | 'failed' | 'skipped';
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
  /** The step in hand while it runs, what came of it once done, or why it failed. */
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
  /**
   * Return a promise from any of the four handlers and the keys it came from answer no press until it settles or the
   * keys change. Each agent's keys wait on their own, so a second one can be answered meanwhile.
   */
  onAnswer?: (workerId: string, choiceId: string) => void | Promise<unknown>;
  /** An agent that failed: with either one set, Skip and Retry open under its row while the job runs. */
  onRetry?: (workerId: string) => void | Promise<unknown>;
  onSkip?: (workerId: string) => void | Promise<unknown>;
  /** What an answer left out of the job. It waits in a strip under the card, where it can be brought back. */
  leftOut?: LeftOut[];
  onBringBack?: (id: string) => void | Promise<unknown>;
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
  /** The pill, when an agent failed and the card offers no Skip or Retry. */
  someFailed: (count: number) => `${count} failed`,
  merging: 'Merging',
  done: 'Done',
  /** What each mark means, for a screen reader. Not started and skipped are also said where the step would be. */
  hasQuestion: 'Has a question',
  /** In the row of an agent whose question stays closed while another one is open. A press opens it. */
  question: '1 question',
  queued: 'Not started',
  isRunning: 'Running',
  failed: 'Failed',
  skipped: 'Skipped',
  /** The join, while agents are still out. */
  waitingFor: (left: number, total: number) => `Waiting for ${left} of ${total}`,
  /** The join, once an agent has failed. */
  withFailed: (left: number, failed: number, total: number) =>
    left > 0
      ? `Waiting for ${left} of ${total}, ${failed} failed`
      : `${total - failed} of ${total} back, ${failed} failed`,
  /** The keys under an agent that failed. */
  skip: 'Skip',
  retry: 'Retry',
  /** Opens what each agent brought back, once the list has folded away. */
  summary: 'Summary',
  /** The strip under the card. */
  leftOut: (count: number) => (count === 1 ? '1 left out' : `${count} left out`),
  bringBack: 'Bring back',
  /** Read once by screen readers when an agent asks, and at the end. */
  asks: (name: string, question: string) => `${name} asks: ${question}`,
  /** Read once by screen readers when an agent fails. */
  fails: (name: string, reason: string) => (reason ? `${name} failed: ${reason}` : `${name} failed.`),
};

/** What an agent needs from the person: the box under its row, with a question or with Skip and Retry. */
interface Need {
  key: string;
  open: boolean;
  /** It came while another one was open, so it came closed, and its row keeps the key that opens it. */
  waited: boolean;
}

/**
 * The boxes after the agents changed. One opens by itself at a time: the first to come, then, once that one is
 * answered, the one that has waited longest. A box that opened by itself above another would push down the keys a
 * person is about to press.
 */
function nextNeeds(needs: Need[], keys: string[]) {
  let next = needs.filter((need) => keys.includes(need.key));
  const answered = needs.some((need) => need.open && !keys.includes(need.key));
  if (answered && !next.some((need) => need.open))
    next = next.map((need, at) => (at === 0 ? { ...need, open: true } : need));
  for (const key of keys) {
    if (needs.some((need) => need.key === key)) continue;
    const busy = next.some((need) => need.open);
    next = [...next, { key, open: !busy, waited: busy }];
  }
  return next;
}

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
      {state === 'failed' && (
        <svg className="pa-fail" viewBox="0 0 18 18">
          <path d="M9 4.4v5.8" />
          <circle cx="9" cy="13.4" r="1.1" />
        </svg>
      )}
      {state === 'skipped' && (
        <svg viewBox="0 0 18 18">
          <circle className="pa-ring" cx="9" cy="9" r="6" />
          <path className="pa-ring" d="M6.6 9h4.8" />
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

interface BranchProps {
  worker: Worker;
  index: number;
  /** The box under the row, while the agent needs the person. */
  box: Need | undefined;
  /** What the card's keys stand for now. When it changes, every key in the row is a new one. */
  meaning: string;
  rowsId: string;
  words: typeof WORDS;
  /** What the agent's mark means, for a screen reader. */
  said: string;
  onAnswer: ParallelAgentsProps['onAnswer'];
  onRetry: ParallelAgentsProps['onRetry'];
  onSkip: ParallelAgentsProps['onSkip'];
  onToggle: () => void;
}

/**
 * One agent: its row, and under it the box where it asks, or waits for Skip or Retry. Each row has its own guard, so
 * one agent's keys still answer while the app is busy with another's.
 */
function Branch({
  worker,
  index,
  box,
  meaning,
  rowsId,
  words,
  said,
  onAnswer,
  onRetry,
  onSkip,
  onToggle,
}: BranchProps) {
  const press = usePress(meaning);
  const isAsking = worker.state === 'asking' && Boolean(box?.open);
  const isStuck = worker.state === 'failed' && Boolean(box?.open);
  const nameId = `${rowsId}-${index}-name`;
  const lineId = `${rowsId}-${index}-line`;
  const boxId = `${rowsId}-${index}-${worker.state === 'failed' ? 'fix' : 'ask'}`;
  const choices = worker.choices ?? [];
  // An open question says itself in the box under the row, so the row keeps no words of its own. A box that waits
  // keeps words in the row, as the key that opens it.
  const line =
    worker.state === 'asking'
      ? box?.waited
        ? words.question
        : ''
      : worker.state === 'queued'
        ? words.queued
        : worker.state === 'skipped'
          ? (worker.line ?? words.skipped)
          : worker.state === 'failed' && box?.waited
            ? worker.line || words.failed
            : worker.line;
  return (
    <li className="pa-worker" data-open={isAsking || isStuck} style={{ '--pa-i': index } as CSSProperties}>
      <div className="pa-row">
        <Mark key={worker.state} state={worker.state} />
        <span id={nameId} className="pa-name" title={worker.name}>
          {worker.name}
        </span>
        {line !== said && <span className="pa-sr">{said}</span>}
        {line && box?.waited && (
          <button
            id={lineId}
            type="button"
            className="pa-line pa-call"
            aria-expanded={box.open}
            aria-controls={boxId}
            aria-describedby={nameId}
            onClick={(event) => press(event, onToggle)}
          >
            <span key={`${worker.state}-${line}`} className="pa-swap">
              {line}
            </span>
            <Chevron />
          </button>
        )}
        {line && !box?.waited && (
          <span id={lineId} className="pa-line" title={line}>
            <Shimmer key={`${worker.state}-${line}`} on={worker.state === 'running'} className="pa-swap">
              {line}
            </Shimmer>
          </span>
        )}
      </div>
      {/* A stuck agent asks here, in its own branch. Nothing else stops for it. */}
      <div id={`${rowsId}-${index}-ask`} className="pa-fold" data-open={isAsking} inert={!isAsking}>
        <div className="pa-fold-in">
          <div className="pa-ask">
            <div className="pa-question">{worker.question}</div>
            {choices.length > 0 && (
              <div className="pa-actions">
                {choices.map((choice, at) => (
                  <button
                    key={choice.id}
                    type="button"
                    className="pa-key"
                    data-main={at === choices.length - 1 ? 'true' : undefined}
                    onClick={(event) => press(event, () => onAnswer?.(worker.id, choice.id))}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* An agent that failed waits here for the person: go on without it, or send it again. */}
      <div id={`${rowsId}-${index}-fix`} className="pa-fold" data-open={isStuck} inert={!isStuck}>
        <div className="pa-fold-in">
          <div className="pa-ask">
            <div className="pa-actions">
              {(
                [
                  ['skip', words.skip, onSkip],
                  ['retry', words.retry, onRetry],
                ] as const
              )
                .filter(([, , run]) => run)
                .map(([id, label, run], at, keys) => (
                  <button
                    key={id}
                    type="button"
                    className="pa-key"
                    data-main={at === keys.length - 1 ? 'true' : undefined}
                    aria-describedby={line ? `${nameId} ${lineId}` : nameId}
                    onClick={(event) => press(event, () => run?.(worker.id))}
                  >
                    {label}
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

/**
 * One job split across several agents that run at the same time, drawn as a fork and a join: the lead at the top,
 * one branch per agent, one merged result at the foot. An agent that gets stuck asks in its own row, one that fails
 * waits there for Skip or Retry, and the others keep going. One question is open at a time: another one that comes
 * meanwhile stays closed in its row until it is pressed or the first is answered. Once all are back the branches fold
 * away behind the result, and what an answer left out waits in a strip under the card.
 */
export function ParallelAgents({
  title,
  lead,
  workers,
  state,
  merging = '',
  outcome = '',
  onAnswer,
  onRetry,
  onSkip,
  leftOut,
  onBringBack,
  defaultSummaryOpen = false,
  defaultLeftOutOpen = false,
  still = false,
  words: ownWords,
}: ParallelAgentsProps) {
  const words = { ...WORDS, ...ownWords };
  const asking = workers.filter((worker) => worker.state === 'asking');
  const failed = workers.filter((worker) => worker.state === 'failed');
  const out = workers.filter((worker) => ['queued', 'running', 'asking'].includes(worker.state)).length;
  const running = workers.filter((worker) => worker.state === 'running').length;
  const recover = state === 'running' && Boolean(onRetry || onSkip);
  // An agent that failed holds the job up as a question does, but only while Skip or Retry is there to press.
  const needs = asking.length + (recover ? failed.length : 0);
  const keyOf = (worker: Worker) => `${worker.id}-${worker.state}`;
  const needKeys = [...asking, ...(recover ? failed : [])].map(keyOf);
  const [boxes, setBoxes] = useState(() => nextNeeds([], needKeys));
  if (boxes.length !== needKeys.length || boxes.some((need) => !needKeys.includes(need.key)))
    setBoxes(nextNeeds(boxes, needKeys));
  const showFailed = state === 'running' && needs === 0 && running === 0 && failed.length > 0;
  const pillWord =
    state === 'done'
      ? words.done
      : state === 'merging'
        ? words.merging
        : needs > 0
          ? words.asking(needs)
          : showFailed
            ? words.someFailed(failed.length)
            : words.running(running);
  const joinLine =
    state === 'done'
      ? outcome
      : state === 'merging'
        ? merging
        : failed.length > 0
          ? words.withFailed(out, failed.length, workers.length)
          : words.waitingFor(out, workers.length);
  const said: Record<WorkerState, string> = {
    queued: words.queued,
    running: words.isRunning,
    asking: words.hasQuestion,
    done: words.done,
    failed: words.failed,
    skipped: words.skipped,
  };

  // While agents are out the branches show. All back, they fold away behind the result, and a press opens them.
  const settled = state !== 'running';
  const [summaryOpen, setSummaryOpen] = useState(defaultSummaryOpen);
  // The fold that follows the last agent waits a beat, so its check is seen. One the person asked for does not.
  const [touched, setTouched] = useState(false);
  const [wasSettled, setWasSettled] = useState(settled);
  if (wasSettled !== settled) {
    setWasSettled(settled);
    if (!settled) setTouched(false);
  }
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

  const pill = useRef<HTMLSpanElement>(null);
  // What holds the keyboard in the card. Once it folds away or goes, the keyboard goes to the pill, unless the person
  // has moved on: a late answer must not pull the keyboard out of where they are now.
  const held = useRef<HTMLElement | null>(null);
  const sentAt = useRef(-Infinity);

  useLayoutEffect(() => {
    const key = held.current;
    if (!key || (key.isConnected && !key.closest('[inert]'))) return;
    held.current = null;
    const at = document.activeElement;
    if (at !== key && at !== document.body && at) return;
    sentAt.current = performance.now();
    pill.current?.focus({ preventScroll: true });
  });

  // What the screen reader has been told: a question or failure is said once, not again when another one comes or goes.
  const heard = useRef({ all: [] as string[], fresh: '' });
  const sentences =
    state === 'done'
      ? [outcome]
      : [
          ...asking.map((worker) => words.asks(worker.name, worker.question ?? '')),
          ...failed.map((worker) => words.fails(worker.name, worker.line ?? '')),
        ];
  if (sentences.join('\n') !== heard.current.all.join('\n')) {
    const before = heard.current.all;
    heard.current = { all: sentences, fresh: sentences.filter((one) => !before.includes(one)).join(' ') };
  }
  const rowsId = useId();

  // As a box opens or goes, every key under it has moved: the keys are new ones. The keys that open and shut have a
  // guard of their own, so they still answer while the app is busy bringing something back.
  const meaning = [state, ...boxes.filter((need) => need.open).map((need) => need.key)].join('\n');
  const flip = usePress(meaning);
  const bring = usePress(meaning);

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
      <Shimmer key={`${state}-${joinLine}`} on={state === 'merging'} className="pa-swap">
        {joinLine}
      </Shimmer>
    </>
  );

  return (
    <div
      className="pa"
      data-state={state}
      data-still={still}
      data-under={hasLeft}
      onKeyDown={holdOnce}
      onFocus={(event) => {
        held.current = event.target;
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && !event.currentTarget.contains(next)) held.current = null;
      }}
    >
      <div className="pa-card">
        <CornerGlow on={running > 0 || state === 'merging'} />
        <div className="pa-head">
          <div className="pa-title">{title}</div>
          <span
            ref={pill}
            className="pa-pill"
            data-tone={state === 'done' ? 'done' : showFailed ? 'failed' : undefined}
            tabIndex={-1}
            onKeyDown={(event) => {
              // A second Space on the key that just went would scroll the page.
              if (event.key === ' ' && performance.now() - sentAt.current < PRESS_AGAIN) event.preventDefault();
            }}
          >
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
                const box = boxes.find((need) => need.key === keyOf(worker));
                return (
                  <Branch
                    key={worker.id}
                    worker={worker}
                    index={index}
                    box={box}
                    meaning={meaning}
                    rowsId={rowsId}
                    words={words}
                    said={said[worker.state]}
                    onAnswer={onAnswer}
                    onRetry={onRetry}
                    onSkip={onSkip}
                    onToggle={() =>
                      setBoxes((now) =>
                        now.map((need) => (need.key === box?.key ? { ...need, open: !need.open } : need)),
                      )
                    }
                  />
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
            onClick={(event) =>
              flip(event, () => {
                setTouched(true);
                setSummaryOpen((open) => !open);
              })
            }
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
          {heard.current.fresh}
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
                onClick={(event) => flip(event, () => setLeftOpen((open) => !open))}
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
                        onClick={(event) => bring(event, () => onBringBack?.(one.id))}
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
