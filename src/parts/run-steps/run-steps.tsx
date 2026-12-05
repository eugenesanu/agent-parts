'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { RotateCw } from 'lucide-react';

import './run-steps.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type StepStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped';
export type RunStatus = 'running' | 'needs-you' | 'done';

export interface RunStep {
  id: string;
  label: string;
  /** One quiet line under the label: the plan while queued, live progress while running, the result once done. */
  detail?: string;
  status: StepStatus;
  /** Shown at the right once the step ends, for example "1.8s". */
  time?: string;
  /** Why the step failed, in plain words. Typed out when it fails. */
  reason?: string;
  /** What is safe, under the reason. */
  note?: string;
}

export interface RunStepsProps {
  title: string;
  steps: RunStep[];
  status: RunStatus;
  /** Words in the corner pill, for example "Step 2 of 4". */
  summary: string;
  onRetry?: (stepId: string) => void;
  onSkip?: (stepId: string) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Shows a reason at once instead of typing it. */
  instant?: boolean;
}

const WORDS = {
  retry: 'Retry from here',
  skip: 'Skip step',
};

const FOLD_MS = 460;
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

function Issue({
  step,
  still,
  instant,
  words,
  onRetry,
  onSkip,
}: {
  step: RunStep;
  still: boolean;
  instant: boolean;
  words: typeof WORDS;
  onRetry?: (stepId: string) => void;
  onSkip?: (stepId: string) => void;
}) {
  const [ready, setReady] = useState(still || instant);
  const failed = step.status === 'failed';

  return (
    <div className="rs-issue" data-ready={ready} role={failed ? 'alert' : undefined}>
      <p className="rs-reason">
        <Typed text={step.reason ?? ''} instant={still || instant} onDone={() => setReady(true)} />
      </p>
      {step.note && <p className="rs-note">{step.note}</p>}
      <div className="rs-actions">
        {/* Retrying is the step the agent recommends, so it is the light key. */}
        <button type="button" className="rs-key" data-lit tabIndex={failed ? 0 : -1} onClick={() => onRetry?.(step.id)}>
          <RotateCw aria-hidden />
          {words.retry}
        </button>
        <button type="button" className="rs-key" tabIndex={failed ? 0 : -1} onClick={() => onSkip?.(step.id)}>
          {words.skip}
        </button>
      </div>
    </div>
  );
}

function Step({
  step,
  index,
  still,
  instant,
  words,
  onRetry,
  onSkip,
}: {
  step: RunStep;
  index: number;
  still: boolean;
  instant: boolean;
  words: typeof WORDS;
  onRetry?: ((stepId: string) => void) | undefined;
  onSkip?: ((stepId: string) => void) | undefined;
}) {
  const failed = step.status === 'failed';
  const row = useRef<HTMLLIElement>(null);
  const refocus = useRef(false);
  // The issue stays drawn while its fold closes, and is built again on the next failure so it types again.
  const [issueShown, setIssueShown] = useState(failed);

  useEffect(() => {
    if (failed) {
      setIssueShown(true);
      return;
    }
    const timer = window.setTimeout(() => setIssueShown(false), FOLD_MS);
    return () => window.clearTimeout(timer);
  }, [failed]);

  // The keys fold away once pressed, so a keyboard user who pressed one lands on the step itself.
  useEffect(() => {
    if (failed || !refocus.current) return;
    refocus.current = false;
    const at = document.activeElement;
    if (!at || at === document.body || row.current?.contains(at)) row.current?.focus({ preventScroll: true });
  }, [failed]);

  const press = (act?: (stepId: string) => void) => (stepId: string) => {
    refocus.current = Boolean(row.current?.contains(document.activeElement));
    act?.(stepId);
  };

  return (
    <li
      ref={row}
      className="rs-step"
      data-status={step.status}
      tabIndex={-1}
      style={{ '--rs-i': index } as CSSProperties}
    >
      <div className="rs-rail">
        <StepIcon status={step.status} />
        <span className="rs-line" />
      </div>
      <div>
        <div className="rs-row">
          <span className="rs-label">{step.label}</span>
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
            {(failed || issueShown) && step.reason && (
              <Issue
                step={step}
                still={still}
                instant={instant}
                words={words}
                onRetry={press(onRetry)}
                onSkip={press(onSkip)}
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
  const words = { ...WORDS, ...ownWords };

  return (
    <section className="rs" data-still={still} aria-label={title}>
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
            still={still}
            instant={instant}
            words={words}
            onRetry={onRetry}
            onSkip={onSkip}
          />
        ))}
      </ol>
    </section>
  );
}
