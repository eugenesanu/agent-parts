'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { RotateCw } from 'lucide-react';

import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './run-steps.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type StepStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped';
/** "failed": the run gave up for good. "stopped": a person stopped it. Neither offers Retry or Skip. */
export type RunStatus = 'running' | 'needs-you' | 'done' | 'failed' | 'stopped';

export interface RunStep {
  id: string;
  label: string;
  /** One quiet line under the label: the plan while queued, live progress while running, the result once done. */
  detail?: string;
  status: StepStatus;
  /** Shown at the right once the step ends, for example "2 s". */
  time?: string;
  /** Why the step failed, in plain words. Typed out when it fails. */
  reason?: string;
  /** What is safe, under the reason. */
  note?: string;
  /** False for a step that must not run twice, such as a refund already sent. Default true. */
  canRetry?: boolean;
  /** False for a step the run cannot do without, such as a payment. Default true. */
  canSkip?: boolean;
}

export interface RunStepsProps {
  title: string;
  steps: RunStep[];
  status: RunStatus;
  /** Words in the corner pill, for example "Step 2 of 4". */
  summary: string;
  /** Leave it out and the Retry key is not drawn. It may return a promise: the keys wait until it settles. */
  onRetry?: (stepId: string) => void | Promise<unknown>;
  /** Leave it out and the Skip key is not drawn. It may return a promise: the keys wait until it settles. */
  onSkip?: (stepId: string) => void | Promise<unknown>;
  words?: Partial<Omit<typeof WORDS, 'state'>> & { state?: Partial<typeof WORDS.state> };
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Shows a reason at once instead of typing it. */
  instant?: boolean;
}

const WORDS = {
  retry: 'Retry from here',
  skip: 'Skip step',
  /** Said by a screen reader after each step's label. */
  state: {
    queued: 'Not started',
    running: 'Running',
    done: 'Done',
    failed: 'Failed',
    skipped: 'Skipped',
  } satisfies Record<StepStatus, string>,
  /** Said by a screen reader when a step fails, before its reason. */
  failed: (step: string) => `${step} failed.`,
};

const FOLD_MS = 320;
const TYPE_MS = 15;

function StepIcon({ status }: { status: StepStatus }) {
  return (
    <svg key={status} className="rs-icon" data-status={status} viewBox="0 0 18 18" aria-hidden>
      {status === 'queued' && <circle className="rs-i-ring" cx="9" cy="9" r="7.25" />}
      {status === 'running' && (
        <>
          <circle className="rs-i-track" cx="9" cy="9" r="7.25" />
          <circle className="rs-i-arc" cx="9" cy="9" r="7.25" />
        </>
      )}
      {status === 'done' && (
        <>
          <circle className="rs-i-disc" cx="9" cy="9" r="8" />
          <circle className="rs-i-close" cx="9" cy="9" r="7.25" />
          <path className="rs-i-mark" d="M5.7 9.3l2.3 2.3 4.4-4.8" />
        </>
      )}
      {status === 'failed' && (
        <>
          <circle className="rs-i-disc" cx="9" cy="9" r="8" />
          <path className="rs-i-mark" d="M9 4.9v4.7" />
          <path className="rs-i-mark" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
        </>
      )}
      {status === 'skipped' && (
        <>
          <circle className="rs-i-ring" cx="9" cy="9" r="7.25" />
          <path className="rs-i-dash" d="M6 9h6" />
        </>
      )}
    </svg>
  );
}

function Typed({ text, instant, onDone }: { text: string; instant: boolean; onDone: () => void }) {
  const [count, setCount] = useState(instant ? text.length : 0);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const reduced = reducedMotion();
    if (instant || reduced) {
      setCount(text.length);
      done.current();
      return;
    }
    let shown = 0;
    setCount(0);
    const timer = window.setInterval(() => {
      shown += 1;
      setCount(shown);
      if (shown >= text.length) {
        window.clearInterval(timer);
        done.current();
      }
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [text, instant]);

  // The untyped rest stays in the layout, unseen, so the box has its full height from the first letter.
  return (
    <>
      <span className="rs-sr">{text}</span>
      <span aria-hidden>
        {text.slice(0, count)}
        {count < text.length && <span className="rs-caret" />}
        <span className="rs-untyped">{text.slice(count)}</span>
      </span>
    </>
  );
}

type Press = (event: MouseEvent<HTMLButtonElement>) => void;
type Act = (stepId: string) => void | Promise<unknown>;
type Take = (event: MouseEvent<HTMLButtonElement>, act: () => void | Promise<unknown>) => void;

function Issue({
  step,
  still,
  instant,
  words,
  onRetry,
  onSkip,
  onKeysFocus,
}: {
  step: RunStep;
  still: boolean;
  instant: boolean;
  words: typeof WORDS;
  onRetry?: Press | undefined;
  onSkip?: Press | undefined;
  onKeysFocus: () => void;
}) {
  const [ready, setReady] = useState(still || instant || !step.reason);
  const failed = step.status === 'failed';

  // While it folds shut the box is inert, so its keys cannot be pressed on the way out.
  return (
    <div className="rs-issue" data-ready={ready} inert={!failed}>
      <div className="rs-said" role={failed ? 'alert' : undefined}>
        <span className="rs-sr">{words.failed(step.label)}</span>
        {step.reason && (
          <p className="rs-reason">
            <Typed text={step.reason} instant={still || instant} onDone={() => setReady(true)} />
          </p>
        )}
        {step.note && <p className="rs-note">{step.note}</p>}
      </div>
      {(onRetry || onSkip) && (
        // The keys wait, unseen and out of reach, until the reason is typed. They sit outside the alert, so their arrival does not make it speak again.
        <div className="rs-actions" inert={!ready} onFocus={onKeysFocus}>
          {/* Retrying is the step the agent recommends, so it is the light key. */}
          {onRetry && (
            <button type="button" className="rs-key" data-lit onClick={onRetry} onKeyDown={holdOnce}>
              <RotateCw aria-hidden />
              {words.retry}
            </button>
          )}
          {onSkip && (
            <button type="button" className="rs-key" onClick={onSkip} onKeyDown={holdOnce}>
              {words.skip}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Step({
  step,
  index,
  over,
  still,
  instant,
  words,
  take,
  onRetry,
  onSkip,
}: {
  step: RunStep;
  index: number;
  over: boolean;
  still: boolean;
  instant: boolean;
  words: typeof WORDS;
  take: Take;
  onRetry?: Act | undefined;
  onSkip?: Act | undefined;
}) {
  const failed = step.status === 'failed';
  const row = useRef<HTMLLIElement>(null);
  const keysHadFocus = useRef(false);
  // The issue stays drawn while its fold closes.
  const [issueShown, setIssueShown] = useState(failed);
  // Each new failure builds the box again, so it types and is announced again even if the last one has not folded yet.
  const [failures, setFailures] = useState({ failed, count: failed ? 1 : 0 });
  if (failures.failed !== failed) setFailures({ failed, count: failures.count + (failed ? 1 : 0) });

  useEffect(() => {
    if (failed) {
      setIssueShown(true);
      return;
    }
    const timer = window.setTimeout(() => setIssueShown(false), FOLD_MS);
    return () => window.clearTimeout(timer);
  }, [failed]);

  const retry = !over && step.canRetry !== false ? onRetry : undefined;
  const skip = !over && step.canSkip !== false ? onSkip : undefined;
  const keysLive = failed && Boolean(retry || skip);

  // When the keys fold away, a keyboard user who was on them lands on the step, whose new line says what happened.
  useLayoutEffect(() => {
    if (keysLive || !keysHadFocus.current) return;
    keysHadFocus.current = false;
    const at = document.activeElement;
    if (!at || at === document.body || row.current?.contains(at)) row.current?.focus({ preventScroll: true });
  }, [keysLive]);

  const press = (act?: Act): Press | undefined =>
    act &&
    ((event) => {
      if (step.status === 'failed') take(event, () => act(step.id));
    });

  return (
    <li
      ref={row}
      className="rs-step"
      data-status={step.status}
      aria-current={step.status === 'running' ? 'step' : undefined}
      tabIndex={-1}
      // Focus lands here after a key folds away: the rest of a Space pressed twice must not scroll the page.
      onKeyDown={(event) => {
        if (event.key === ' ' && event.target === event.currentTarget) event.preventDefault();
      }}
      style={{ '--rs-i': index } as CSSProperties}
    >
      <div className="rs-rail">
        <StepIcon status={step.status} />
        <span className="rs-line" />
      </div>
      <div>
        <div className="rs-row">
          <Shimmer on={step.status === 'running'} className="rs-label">
            {step.label}
          </Shimmer>
          <span className="rs-sr">{words.state[step.status]}</span>
          {step.time && <span className="rs-time">{step.time}</span>}
        </div>
        {!failed && (
          <div className="rs-detail">
            <span key={`${step.status}`} className="rs-detail-text">
              {step.detail}
            </span>
          </div>
        )}
        <div className="rs-fold" data-open={failed}>
          <div className="rs-fold-in">
            {(failed || issueShown) && (
              <Issue
                key={failures.count}
                step={step}
                still={still}
                instant={instant}
                words={words}
                onRetry={press(retry)}
                onSkip={press(skip)}
                onKeysFocus={() => {
                  keysHadFocus.current = true;
                }}
              />
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export function RunSteps({
  title,
  steps,
  status,
  summary,
  onRetry,
  onSkip,
  words: ownWords,
  still = false,
  instant = false,
}: RunStepsProps) {
  const words = { ...WORDS, ...ownWords, state: { ...WORDS.state, ...ownWords?.state } };
  const over = status === 'failed' || status === 'stopped';
  // One guard for every key of the card. The keys stand for the steps that failed: when another one fails, or the
  // same one fails again, they are new keys.
  const failing = steps.filter((step) => step.status === 'failed').map((step) => step.id);
  const press = usePress([status, ...failing].join('\n'));
  const releaseHold = useRef<() => void>(undefined);
  useEffect(() => () => releaseHold.current?.(), []);

  const take: Take = (event, act) =>
    press(event, () => {
      // The pressed key folds away and the card gets shorter, so the rest of a double-click can land on the next step or below the card: anywhere on the page it must not select words or take focus. The next single press ends the hold.
      releaseHold.current?.();
      const hold = (down: globalThis.MouseEvent) => {
        if (down.detail > 1) down.preventDefault();
        else releaseHold.current?.();
      };
      document.addEventListener('mousedown', hold, true);
      releaseHold.current = () => {
        document.removeEventListener('mousedown', hold, true);
        releaseHold.current = undefined;
      };
      return act();
    });

  return (
    <section className="rs" data-still={still} aria-label={title}>
      <CornerGlow on={status === 'running'} />
      <header className="rs-head">
        <div className="rs-title">{title}</div>
        <div className="rs-pill" data-status={status} aria-live="polite">
          <span key={summary} className="rs-pill-text">
            {summary}
          </span>
        </div>
      </header>
      <ol className="rs-list">
        {steps.map((step, index) => (
          <Step
            key={step.id}
            step={step}
            index={index}
            over={over}
            still={still}
            instant={instant}
            words={words}
            take={take}
            onRetry={onRetry}
            onSkip={onSkip}
          />
        ))}
      </ol>
    </section>
  );
}
