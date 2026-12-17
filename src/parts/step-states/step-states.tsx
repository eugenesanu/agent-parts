'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';

import { holdOnce, usePress } from '@/parts/kit/ui';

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
  /**
   * One line on where the run stands: "Paying 14 invoices", "Waits for your approval". While the run waits it wraps
   * and is never cut. Keep that one under 40 characters: on a phone a longer one needs more room than the run holds.
   */
  line: string;
  /** Its failed step is being tried again: the corner counts the run as running, not as failed. */
  retrying?: boolean;
  /** A person stopped or declined it: the steps it never took stay not started, and the run counts as through. */
  stopped?: boolean;
  /**
   * Whether it may stop for a person. The room for its keys is held from the start, so no run below moves when it asks
   * or is answered. Left out, every run holds it; give false to a run that never asks, and its row stays low.
   */
  asks?: boolean;
}

export interface StepStatesProps {
  title: string;
  /** The grey line under the title. */
  subtitle?: string;
  runs: Run[];
  /**
   * Give it to put an Approve key on every run that waits for a person. It may return the request's promise: until it
   * settles, or until the runs that ask change, the card's keys take no other press, and a failed one can be pressed
   * again.
   */
  onApprove?: (runId: string) => void | Promise<unknown>;
  /** Give it to put a Decline key beside Approve, at the same weight. It may return a promise, as onApprove does. */
  onDecline?: (runId: string) => void | Promise<unknown>;
  /** Any word, or any one state's word, on its own. */
  words?: Partial<Omit<typeof WORDS, 'state'>> & { state?: Partial<typeof WORDS.state> };
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  /** The corner: runs that need a person, then runs that failed, then runs still going, then runs not started. */
  waiting: (count: number) => (count === 1 ? '1 needs you' : `${count} need you`),
  failed: (count: number) => `${count} failed`,
  running: (count: number) => `${count} running`,
  queued: (count: number) => `${count} not started`,
  /** The corner once every run is through and a person stopped some of them. */
  stopped: (count: number) => `${count} stopped`,
  done: 'All done',
  none: 'No runs',
  approve: 'Approve',
  decline: 'Decline',
  /** Said to a screen reader in the corner once a key is pressed. */
  approved: (run: string) => `${run} approved.`,
  declined: (run: string) => `${run} declined.`,
  /** A key's name for a screen reader, with the run it acts on. */
  keyLabel: (key: string, run: string) => `${key}: ${run}`,
  steps: 'Steps',
  /** The label over a mark. */
  tip: (step: string, state: string) => `${step} · ${state}`,
  state: {
    queued: 'Not started',
    running: 'Running',
    waiting: 'Waits for you',
    done: 'Done',
    failed: 'Failed',
    skipped: 'Skipped',
  } satisfies Record<StepState, string>,
};

/** How far a mark's label stays from the card's edge. */
const EDGE = 16;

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

const passed = (step?: RunStep) => step?.state === 'done' || step?.state === 'skipped';
const waits = (run: Run) => !run.stopped && run.steps.some((step) => step.state === 'waiting');
const failed = (run: Run) => !run.stopped && !run.retrying && run.steps.some((step) => step.state === 'failed');
const through = (run: Run) => Boolean(run.stopped) || run.steps.every((step) => passed(step));
const started = (run: Run) => run.steps.some((step) => step.state !== 'queued');
const busy = (run: Run) => !through(run) && !waits(run) && !failed(run) && started(run);
/** The mark the Tab key lands on: the step where the run stands, or its last. */
const current = (run: Run) => {
  const at = run.steps.findIndex((step) => !passed(step) && step.state !== 'queued');
  return at >= 0 ? at : Math.max(0, run.steps.length - 1);
};

function cornerOf(runs: Run[], words: typeof WORDS) {
  const count = (test: (run: Run) => boolean) => runs.filter(test).length;
  const waiting = count(waits);
  if (runs.length === 0) return { kind: 'none', text: words.none };
  if (waiting > 0) return { kind: 'waiting', text: words.waiting(waiting) };
  const lost = count(failed);
  if (lost > 0) return { kind: 'failed', text: words.failed(lost) };
  const running = count(busy);
  if (running > 0) return { kind: 'running', text: words.running(running) };
  const queued = count((run) => !through(run) && !started(run));
  if (queued > 0) return { kind: 'queued', text: words.queued(queued) };
  const stopped = count((run) => Boolean(run.stopped));
  if (stopped > 0) return { kind: 'stopped', text: words.stopped(stopped) };
  return { kind: 'done', text: words.done };
}

/** Lines a mark's label up with the card's edge wherever centring it on the mark would carry it past, and keeps it no wider than the card. */
function placeTip(dot: HTMLElement) {
  const card = dot.closest('.sp')?.getBoundingClientRect();
  if (!card) return;
  const box = dot.getBoundingClientRect();
  const middle = box.left + box.width / 2;
  dot.style.setProperty('--sp-room-l', `${middle - card.left - EDGE}px`);
  dot.style.setProperty('--sp-room-r', `${card.right - EDGE - middle}px`);
  dot.style.setProperty('--sp-tip-max', `${card.width - EDGE * 2}px`);
}

/**
 * A list of runs, each run's steps as a row of small marks: not started, running, waits for you, failed, skipped, done.
 * The marks line up in one column, so the list reads at a glance. A run that waits for a person gets an Approve key, and
 * Decline beside it when given, in room its row holds from the start.
 */
export function StepStates({
  title,
  subtitle,
  runs,
  onApprove,
  onDecline,
  words: ownWords,
  still = false,
}: StepStatesProps) {
  const words = { ...WORDS, ...ownWords, state: { ...WORDS.state, ...ownWords?.state } };
  const corner = cornerOf(runs, words);
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // What last held focus in the card, so focus can go to the pill when that folds away or goes.
  const held = useRef<HTMLElement | null>(null);
  // One guard for every key of the card, so the second press of a double click never answers another run. When a run
  // starts or stops asking, the keys are new ones.
  const press = usePress(
    runs
      .filter(waits)
      .map((run) => run.id)
      .join('\n'),
  );
  // The sentence the pill says to a screen reader after a press.
  const [told, setTold] = useState('');
  // The mark of each run that the Tab key lands on, once a person has moved it with the arrows.
  const [picked, setPicked] = useState<Record<string, number>>({});

  const answer = (
    run: Run,
    event: MouseEvent<HTMLButtonElement>,
    said: string,
    then?: (runId: string) => void | Promise<unknown>,
  ) =>
    press(event, () => {
      const sent = then?.(run.id);
      // Said once the app has carried it out, never before.
      if (sent instanceof Promise) return sent.then(() => setTold(said));
      setTold(said);
    });

  // Each run's chain is one Tab stop; the arrow keys walk its marks.
  const walk = (run: Run, from: number, event: KeyboardEvent<HTMLOListElement>) => {
    const last = run.steps.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? Math.min(last, from + 1)
        : event.key === 'ArrowLeft'
          ? Math.max(0, from - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setPicked((all) => ({ ...all, [run.id]: next }));
    event.currentTarget.querySelectorAll<HTMLElement>('.sp-dot')[next]?.focus();
  };

  // A key that folds away, or a row that goes, hands focus to the pill: never to the page, never to another run's key.
  useEffect(() => {
    const was = held.current;
    if (!was || (was.isConnected && !was.closest('[inert]'))) return;
    held.current = null;
    const at = document.activeElement;
    if (at === was || !at || at === document.body) pill.current?.focus({ preventScroll: true });
  }, [runs]);

  const asking = Boolean(onApprove || onDecline);

  return (
    <div
      ref={root}
      className="sp"
      data-still={still}
      onKeyDown={holdOnce}
      onFocus={(event) => {
        held.current = event.target;
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) held.current = null;
      }}
    >
      <div className="sp-head">
        <div className="sp-title">{title}</div>
        <span
          ref={pill}
          className="sp-pill"
          role="status"
          data-kind={corner.kind}
          tabIndex={-1}
          // Focus lands here after a press; a second Space must not scroll the page.
          onKeyDown={(event) => {
            if (event.key === ' ') event.preventDefault();
          }}
        >
          {told && <span className="sp-sr">{told} </span>}
          <span key={corner.text} className="sp-pill-words">
            {corner.text}
          </span>
        </span>
      </div>
      {subtitle && <div className="sp-sub">{subtitle}</div>}

      <ul className="sp-runs">
        {runs.map((run, index) => {
          const asks = waits(run);
          const holds = asking && run.asks !== false;
          const stop = Math.min(picked[run.id] ?? current(run), run.steps.length - 1);
          return (
            <li
              key={run.id}
              className="sp-run"
              data-asks={asks}
              data-holds={holds}
              style={{ '--sp-i': index } as CSSProperties}
            >
              <div className="sp-what">
                <span className="sp-name" title={run.name}>
                  {run.name}
                </span>
                <span className="sp-line" title={run.line}>
                  <Typed text={run.line} />
                </span>
              </div>
              <div className="sp-side">
                <ol
                  className="sp-steps"
                  aria-label={`${words.steps}: ${run.name}`}
                  onKeyDown={(event) => walk(run, stop, event)}
                >
                  {run.steps.map((step, at) => {
                    const said = step.note ?? words.state[step.state];
                    return (
                      <li key={at} className="sp-step">
                        {at > 0 && <span className="sp-link" data-lit={passed(run.steps[at - 1])} aria-hidden />}
                        <span
                          className="sp-dot"
                          data-tip={words.tip(step.name, said)}
                          tabIndex={at === stop ? 0 : -1}
                          role="img"
                          aria-label={`${step.name}: ${said}`}
                          onPointerEnter={(event) => placeTip(event.currentTarget)}
                          onFocus={(event) => {
                            placeTip(event.currentTarget);
                            if (at !== stop) setPicked((all) => ({ ...all, [run.id]: at }));
                          }}
                        >
                          <Mark state={step.state} />
                        </span>
                      </li>
                    );
                  })}
                </ol>
                {asking && (
                  <div className="sp-fold" data-open={asks}>
                    <div className="sp-fold-in" inert={!asks}>
                      <div className="sp-keys">
                        {onApprove && (
                          <button
                            type="button"
                            className="sp-key"
                            aria-label={words.keyLabel(words.approve, run.name)}
                            onClick={(event) => answer(run, event, words.approved(run.name), onApprove)}
                          >
                            {words.approve}
                          </button>
                        )}
                        {onDecline && (
                          <button
                            type="button"
                            className="sp-key"
                            aria-label={words.keyLabel(words.decline, run.name)}
                            onClick={(event) => answer(run, event, words.declined(run.name), onDecline)}
                          >
                            {words.decline}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
