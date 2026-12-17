'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { holdOnce, Shimmer, usePress } from '@/parts/kit/ui';
import './failed-answer.css';

/** Reduced motion: the words that arrived are drawn at once instead of typed. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type FailedAnswerStatus = 'streaming' | 'done' | 'cut' | 'reconnecting';
export type FailReason = 'lost' | 'limit' | 'stopped';

export interface FailedAnswerProps {
  /** Every character of the answer that has arrived, as plain text. A blank line starts a new paragraph. */
  text: string;
  /** "cut" once the answer stops before its end; "reconnecting" while a retry is on its way. */
  status: FailedAnswerStatus;
  /** Why it was cut. Read while the status is "cut". */
  reason?: FailReason;
  /** Lost: whole seconds until it tries again by itself. The app counts down. */
  retryIn?: number;
  /** Lost: there is no connection at all. It waits instead of counting; try again the moment it is back. */
  offline?: boolean;
  /** Limit: when the limit resets, as the app formats it, for example "18:00". */
  resetsAt?: string;
  /** Give it to offer "Retry now" under a lost connection. It may return a promise: the key waits until it settles. */
  onRetry?: () => void | Promise<unknown>;
  /** Give it to offer "Continue" under a stopped answer. Carry on after the last character of `text`. */
  onContinue?: () => void | Promise<unknown>;
  /** Give it to offer "Try again" under a stopped answer. Start a new version and keep this one. */
  onTryAgain?: () => void | Promise<unknown>;
  /** Give it to offer "Copy what arrived" under an answer that hit the limit. Called with the text. */
  onCopy?: (text: string) => void;
  /** Which version is shown, from 1. The switch shows once there are two. */
  version?: number;
  versions?: number;
  onVersion?: (version: number) => void;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  lost: 'Lost the connection.',
  offline: 'You’re offline.',
  retryIn: 'Trying again in',
  waiting: 'Waiting for the connection',
  retry: 'Retry now',
  reconnecting: 'Reconnecting',
  limit: 'You’ve reached today’s limit.',
  resets: (at: string) => `It resets at ${at}.`,
  copy: 'Copy what arrived',
  copied: 'Copied',
  stopped: 'Stopped',
  continue: 'Continue',
  tryAgain: 'Try again',
  of: 'of',
  /** The counter between the chevrons: "2 of 3". */
  counter: (version: ReactNode, versions: ReactNode, of: string): ReactNode => (
    <>
      {version} {of} {versions}
    </>
  ),
  earlier: 'Earlier version',
  later: 'Later version',
  first: 'No earlier version',
  last: 'No later version',
  /** The time left, as a clock. */
  clock: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  /** Read once by screen readers when the line opens. The countdown is never read out. */
  saidLost: 'Lost the connection. The answer carries on once it is back.',
  saidLimit: (at: string) => `You’ve reached today’s limit. It resets at ${at}.`,
  saidStopped: 'Answer stopped. The words so far are kept.',
  saidCopied: 'Copied what arrived.',
  saidVersion: (version: number, versions: number) => `Version ${version} of ${versions}`,
};

type Phase = 'lost' | 'reconnecting' | 'limit' | 'stopped';

/** How often the next characters are typed, in ms. */
const TICK = 22;
/** Characters a tick at the least. */
const LEAST = 2;
/** Whatever is waiting is typed out over about this many ticks, so a burst never piles up. */
const CATCH_UP = 24;
const COPIED_MS = 2000;

/** A short run of characters in which only the ones that change roll, the way a counter turns. */
function Roll({ text }: { text: string }) {
  const [turn, setTurn] = useState({ now: text, was: text, count: 0 });
  if (turn.now !== text) setTurn({ now: text, was: turn.now, count: turn.count + 1 });
  const way = turn.now.localeCompare(turn.was, undefined, { numeric: true }) >= 0 ? 1 : -1;
  return (
    <span className="fa-rolls" style={{ '--fa-way': way } as CSSProperties}>
      {[...text].map((char, at) => {
        const old = turn.was[at];
        const changed = turn.count > 0 && old !== undefined && old !== char;
        return (
          <span key={at} className="fa-roll">
            <span key={changed ? turn.count : 'kept'} className={changed ? 'fa-roll-now' : undefined}>
              {char}
            </span>
            {changed && (
              <span key={`gone-${turn.count}`} className="fa-roll-gone" aria-hidden>
                {old}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

function LostMark() {
  return (
    <svg className="fa-mark" data-tone="failed" viewBox="0 0 18 18" aria-hidden>
      <circle className="fa-disc" cx="9" cy="9" r="8" />
      <path className="fa-ink" d="M9 4.9v4.7" />
      <path className="fa-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
    </svg>
  );
}

/** Not a fault: a grey clock face, because it starts again at a set time. */
function LimitMark() {
  return (
    <svg className="fa-mark" viewBox="0 0 18 18" aria-hidden>
      <circle className="fa-disc" cx="9" cy="9" r="8" />
      <path className="fa-ink" d="M9 4.6V9l3 1.9" />
    </svg>
  );
}

/** The square of the Stop button that was pressed. */
function StopMark() {
  return (
    <svg className="fa-mark" viewBox="0 0 18 18" aria-hidden>
      <circle className="fa-disc" cx="9" cy="9" r="8" />
      <rect className="fa-fill" x="6.4" y="6.4" width="5.2" height="5.2" rx="1.3" />
    </svg>
  );
}

export function FailedAnswer({
  text,
  status,
  reason = 'lost',
  retryIn = 0,
  offline = false,
  resetsAt = '',
  onRetry,
  onContinue,
  onTryAgain,
  onCopy,
  version = 1,
  versions = 1,
  onVersion,
  still = false,
  words: ownWords,
}: FailedAnswerProps) {
  const words = { ...WORDS, ...ownWords };
  const length = text.length;

  // What is there when the answer is first drawn, or when another version is shown, is drawn at once: the same
  // words are never typed twice. Only what arrives after that is typed.
  const [shown, setShown] = useState(length);
  const [drawnVersion, setDrawnVersion] = useState(version);
  const [arrival, setArrival] = useState(false);
  if (drawnVersion !== version) {
    setDrawnVersion(version);
    setShown(length);
    setArrival(true);
  }

  // A stop holds the words where they stand. Anything else types on until every character that arrived is out.
  const held = status === 'cut' && reason === 'stopped';
  const visible = still ? length : Math.min(shown, length);
  const caught = visible >= length;
  const typing = !still && !held && !caught;

  const goal = useRef(length);
  useEffect(() => {
    goal.current = length;
  });
  useEffect(() => {
    if (!typing) return;
    const timer = window.setInterval(() => {
      setShown((count) => {
        const all = goal.current;
        if (count >= all) return count;
        if (document.hidden || reducedMotion()) return all;
        return Math.min(all, count + Math.max(LEAST, Math.ceil((all - count) / CATCH_UP)));
      });
    }, TICK);
    return () => window.clearInterval(timer);
  }, [typing]);

  // The line opens once the last character that arrived is on screen, so it always sits under the real end.
  const phase: Phase | null =
    status === 'reconnecting'
      ? 'reconnecting'
      : status === 'cut' && reason === 'stopped'
        ? 'stopped'
        : status === 'cut' && caught
          ? reason === 'limit'
            ? 'limit'
            : 'lost'
          : null;
  // The line keeps its words while it folds away.
  const [lastPhase, setLastPhase] = useState(phase);
  if (phase && phase !== lastPhase) setLastPhase(phase);
  const foot = phase ?? lastPhase;

  const caret = !still && visible > 0 && (status === 'streaming' || typing);

  // One line for screen readers: the failure once when it opens, never the countdown.
  const footSaid =
    phase === 'stopped'
      ? words.saidStopped
      : phase === 'limit'
        ? words.saidLimit(resetsAt)
        : phase
          ? words.saidLost
          : '';
  const [said, setSaid] = useState(footSaid);
  const [lastFootSaid, setLastFootSaid] = useState(footSaid);
  if (footSaid !== lastFootSaid) {
    setLastFootSaid(footSaid);
    setSaid(footSaid);
  }
  const [lastVersion, setLastVersion] = useState(version);
  if (version !== lastVersion) {
    setLastVersion(version);
    setSaid(words.saidVersion(version, versions));
  }

  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  const copy = () => {
    onCopy?.(text);
    setCopied(true);
    setSaid(words.saidCopied);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };

  const body = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  // A key that goes hands focus on: Retry now to the line that takes its place, Continue and Try again to the answer.
  const landing = useRef<'line' | 'body' | null>(null);
  // The keys stand for the line that is open and the version under it: a press is one answer, and a line that opens
  // again under the pointer takes no press left over from the last one.
  const press = usePress(`${phase} ${version}`);
  const act = (run: (() => unknown) | undefined, land: 'line' | 'body') => (event: MouseEvent<HTMLButtonElement>) =>
    press(event, () => {
      if (document.activeElement === event.currentTarget) landing.current = land;
      return run?.();
    });
  // A layout effect, so focus moves before the browser drops it from a key that is gone.
  useLayoutEffect(() => {
    const land = landing.current;
    landing.current = null;
    if (land) (land === 'line' ? line.current : body.current)?.focus({ preventScroll: true });
    // The line folds away with focus on it, once the answer runs again: the answer takes it.
    else if (!phase && line.current?.contains(document.activeElement)) body.current?.focus({ preventScroll: true });
  }, [foot, phase, version]);

  const count = Math.max(versions, 1);
  const at = Math.min(Math.max(version, 1), count);
  const go = (to: number) => {
    if (to >= 1 && to <= count && to !== at) onVersion?.(to);
  };
  const onSwitchKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(at + (event.key === 'ArrowLeft' ? -1 : 1));
  };

  const paragraphs = text.slice(0, visible).split(/\n\s*\n/);

  return (
    <div className="fa" data-state={phase ?? (status === 'done' ? 'done' : 'streaming')} data-still={still}>
      <div ref={body} key={at} className="fa-body" data-arrival={arrival} tabIndex={-1}>
        {visible > 0 &&
          paragraphs.map((paragraph, index) => (
            <p key={index}>
              {paragraph}
              {caret && index === paragraphs.length - 1 && <span className="fa-caret" aria-hidden />}
            </p>
          ))}
      </div>

      <div className="fa-fold" data-open={Boolean(phase)}>
        <div className="fa-fold-in" inert={!phase}>
          {foot && (
            <div ref={line} key={foot} className="fa-line" data-phase={foot} tabIndex={-1}>
              {foot === 'reconnecting' ? (
                <span className="fa-words">
                  <Shimmer>{words.reconnecting}</Shimmer>
                </span>
              ) : (
                <>
                  {foot === 'lost' ? <LostMark /> : foot === 'limit' ? <LimitMark /> : <StopMark />}
                  {foot === 'lost' ? (
                    <span key={String(offline)} className="fa-words">
                      <span className="fa-what">{offline ? words.offline : words.lost}</span>{' '}
                      <span className="fa-next">
                        {offline ? (
                          words.waiting
                        ) : (
                          <>
                            {words.retryIn} <span aria-hidden>{words.clock(Math.max(0, retryIn))}</span>
                          </>
                        )}
                      </span>
                    </span>
                  ) : foot === 'limit' ? (
                    <span className="fa-words">
                      <span className="fa-what">{words.limit}</span>{' '}
                      <span className="fa-next">{words.resets(resetsAt)}</span>
                    </span>
                  ) : (
                    <span className="fa-words">
                      <span className="fa-what">{words.stopped}</span>
                    </span>
                  )}

                  <span className="fa-keys" onKeyDown={holdOnce}>
                    {foot === 'lost' && onRetry && (
                      <button type="button" className="fa-key" onClick={act(onRetry, 'line')}>
                        {words.retry}
                      </button>
                    )}
                    {foot === 'limit' && onCopy && (
                      <button type="button" className="fa-key" onClick={copy}>
                        {/* Both labels share one cell, so the key keeps its width when it says Copied. */}
                        <span className="fa-stack">
                          <span data-on={!copied} aria-hidden={copied}>
                            {words.copy}
                          </span>
                          <span data-on={copied} aria-hidden={!copied}>
                            <svg className="fa-check" viewBox="0 0 16 16" aria-hidden>
                              <path d="M3.5 8.5l3 3 6-7" />
                            </svg>
                            {words.copied}
                          </span>
                        </span>
                      </button>
                    )}
                    {foot === 'stopped' && onContinue && (
                      <button type="button" className="fa-key" onClick={act(onContinue, 'body')}>
                        {words.continue}
                      </button>
                    )}
                    {foot === 'stopped' && onTryAgain && (
                      <button type="button" className="fa-key" onClick={act(onTryAgain, 'body')}>
                        {words.tryAgain}
                      </button>
                    )}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {count > 1 && (
        <div className="fa-versions" role="group" aria-label={words.saidVersion(at, count)} onKeyDown={onSwitchKey}>
          {/* A chevron with nowhere to go stays in its place, dimmed on purpose, and its name says why. */}
          <button
            type="button"
            className="fa-icon"
            aria-label={at === 1 ? words.first : words.earlier}
            data-tip={at === 1 ? words.first : words.earlier}
            aria-disabled={at === 1 || undefined}
            onClick={() => go(at - 1)}
          >
            <ChevronLeft />
          </button>
          <span className="fa-count" aria-hidden>
            {words.counter(<Roll text={String(at)} />, <Roll text={String(count)} />, words.of)}
          </span>
          <button
            type="button"
            className="fa-icon"
            aria-label={at === count ? words.last : words.later}
            data-tip={at === count ? words.last : words.later}
            aria-disabled={at === count || undefined}
            onClick={() => go(at + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}

      <span className="fa-sr" role="status">
        {said}
      </span>
    </div>
  );
}
