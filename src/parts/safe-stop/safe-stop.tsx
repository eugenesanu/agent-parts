'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Undo2 } from 'lucide-react';

import './safe-stop.css';

export type Phase = 'running' | 'stopping' | 'stopped' | 'undoing' | 'undone' | 'done';

export interface SafeStopProps {
  title?: string;
  /** What the run does: "Moving customers to Pro annual". */
  action: string;
  phase: Phase;
  /** How many items the run has. Up to 24, each gets its own cell; past that the cells join into one bar. */
  total: number;
  /** How many are finished. */
  done: number;
  /** How far the item in hand is, from 0 to 1. Leave it out and its cell breathes instead. */
  progress?: number;
  /** The item in hand, in a few words: "Moving Anna Keller", and while it stops "Finishing Anna Keller first". */
  current?: string;
  onStop?: () => void;
  onResume?: () => void;
  /** Give it only if the finished items can be put back. Without it there is no undo button. */
  onUndo?: () => void;
  /** How many were put back, for the undone card. Leave it out and it counts them from where the run stopped; a card that never drew Stopped says "Everything was put back." instead. */
  putBack?: number;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  running: 'Running',
  stopping: 'Stopping',
  stopped: 'Stopped',
  undoing: 'Undoing',
  undone: 'Undone',
  done: 'Done',
  stop: 'Stop',
  resume: 'Resume',
  undo: (count: number) => (count === 1 ? 'Undo it' : `Undo the ${count}`),
  count: (done: number, total: number) => `${done} of ${total}`,
  finished: (count: number) => `${count} done`,
  left: (count: number) => `${count} not started`,
  /** The one promise a stop has to keep. */
  safe: 'Nothing was left half-done.',
  back: 'Everything was put back.',
  putBack: (count: number) => `${count} put back`,
  toPutBack: (count: number) => `${count} left`,
};

/** Past this many items a cell would shrink to a sliver, so the cells join into one bar. */
const CELLS = 24;
/** A press this soon after the key changed its meaning is the end of a double press, not a new one. */
const REPEAT = 400;

/**
 * Swaps one piece of text for the next: the old one leaves upward as the new one rises in.
 * With `fit` the box also eases to the new width, so what stands beside it glides instead of jumping.
 * With `typed` the new words type in, one letter after the other, and the old ones go at once: an agent's status line.
 */
function Swap({
  value,
  shine = false,
  typed = false,
  fit = false,
}: {
  value: string;
  shine?: boolean;
  typed?: boolean;
  fit?: boolean;
}) {
  const [now, setNow] = useState({ value, shine, turn: 0 });
  const [gone, setGone] = useState<{ value: string; shine: boolean } | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone({ value: now.value, shine: now.shine });
    setNow({ value, shine, turn: now.turn + 1 });
  } else if (shine !== now.shine) {
    setNow({ ...now, shine });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!fit || !element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [fit, now.turn]);

  const typing = typed && now.turn > 0;

  return (
    <span className="ss-swap" data-fit={fit} style={fit && wide !== undefined ? { width: wide } : undefined}>
      {gone && !typing && (
        <span key={`gone-${now.turn}`} className="ss-swap-gone" data-shine={gone.shine} aria-hidden>
          {gone.value}
        </span>
      )}
      <span
        key={now.turn}
        ref={node}
        className="ss-swap-now"
        data-shine={now.shine}
        data-fresh={now.turn > 0}
        data-typed={typing}
      >
        {typing ? <Keys text={now.value} /> : now.value}
      </span>
    </span>
  );
}

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Keys({ text }: { text: string }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <>
      <span className="ss-sr">{text}</span>
      <span aria-hidden style={{ '--ss-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="ss-letter" style={{ '--ss-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

/** A count where only the digit that changed moves. */
function Count({ text }: { text: string }) {
  const chars = [...text];
  return (
    <>
      {chars.map((char, index) => {
        // Counted from the right, so a digit keeps its piece while the number in front of it grows.
        const place = chars.length - index;
        return /\d/.test(char) ? <Swap key={place} value={char} /> : <span key={place}>{char}</span>;
      })}
    </>
  );
}

function Fold({ open, wide = false, children }: { open: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <div className="ss-fold" data-open={open} data-wide={wide}>
      <div className="ss-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

export function SafeStop({
  title = 'Run',
  action,
  phase,
  total,
  done,
  progress,
  current,
  onStop,
  onResume,
  onUndo,
  putBack,
  words: ownWords,
  still = false,
}: SafeStopProps) {
  const words = { ...WORDS, ...ownWords };
  // The agent has something in hand while it runs, while it finishes that one, and while it puts things back.
  const busy = phase === 'running' || phase === 'stopping' || phase === 'undoing';
  const paused = phase === 'stopped' || phase === 'undoing' || phase === 'undone';
  const going = phase === 'running' || phase === 'stopping';

  // Where the run stood when it stopped. The numbers stay drawn while their words fold away.
  // `seen` is set once the card has drawn Stopped: only then is there a count of its own to put back.
  const stood = useRef({ done, left: total - done, seen: false });
  if (phase === 'stopped') stood.current = { done, left: total - done, seen: true };
  const backCount = putBack ?? (stood.current.seen ? stood.current.done : undefined);

  const line = busy
    ? (current ?? words[phase])
    : phase === 'undone'
      ? backCount === undefined
        ? words.back
        : words.putBack(backCount)
      : words.finished(done);
  const canUndo = Boolean(onUndo) && stood.current.done > 0;
  // The pill is the status line: what it says aloud past its one word, said once as each state lands.
  // Undoing keeps the words of the stop, so nothing is read again until it has all been put back.
  const said =
    phase === 'stopped' || phase === 'undoing'
      ? `. ${words.finished(stood.current.done)}, ${words.left(stood.current.left)}. ${words.safe}`
      : phase === 'undone'
        ? `. ${words.back}`
        : phase === 'done'
          ? `. ${words.finished(done)}`
          : '';

  // The key says "Stopping" and "Undoing" itself, so the pill keeps the state before them.
  const pill = phase === 'stopping' ? words.running : phase === 'undoing' ? words.stopped : words[phase];

  const merged = total > CELLS;
  const share = Math.min(1, Math.max(0, (done + (going ? (progress ?? 0) : 0)) / Math.max(total, 1)));

  const root = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  // The keys fold away once the run is over or put back, so the keyboard goes to the pill that says how it ended:
  // after a press, and when the run ends by itself on a key that holds focus.
  // A layout effect, so that key still holds focus here, before its fold turns inert.
  const refocus = useRef(false);
  useLayoutEffect(() => {
    if (phase !== 'undone' && phase !== 'done') return;
    const want = refocus.current || Boolean(root.current?.contains(document.activeElement));
    refocus.current = false;
    const at = document.activeElement;
    if (want && (!at || at === document.body || root.current?.contains(at)))
      status.current?.focus({ preventScroll: true });
  }, [phase]);
  // A key that folds away while it holds focus hands it to the pill too, however it came to fold.
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (at instanceof HTMLElement && at.dataset.gone === 'true' && root.current?.contains(at))
      status.current?.focus({ preventScroll: true });
  });
  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  // One key is Stop, then Stopping, then Resume, and the stop lands by itself. The end of a double click, a second
  // Enter or a held key must not undo what the first press asked: ignore any press this soon after the last press
  // or after the keys changed their meaning.
  const changedAt = useRef(-Infinity);
  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [phase]);
  const tooSoon = (event: MouseEvent<HTMLButtonElement>) =>
    event.detail > 1 || performance.now() - changedAt.current < REPEAT;
  const noRepeat = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.repeat) event.preventDefault();
  };

  const press = (event: MouseEvent<HTMLButtonElement>) => {
    if (tooSoon(event)) return;
    if (phase !== 'running' && phase !== 'stopped') return;
    changedAt.current = performance.now();
    refocus.current = holdsFocus();
    if (phase === 'running') onStop?.();
    else onResume?.();
  };

  return (
    <div ref={root} className="ss" data-phase={phase} data-still={still}>
      <div className="ss-head">
        <div className="ss-title">{title}</div>
        <span
          ref={status}
          className="ss-pill"
          role="status"
          aria-atomic="true"
          tabIndex={-1}
          // Holding focus after a key folded away, a second Space must not scroll the page.
          onKeyDown={(event) => {
            if (event.key === ' ') event.preventDefault();
          }}
        >
          <Swap value={pill} fit />
          <span className="ss-sr">{said}</span>
        </span>
      </div>
      <div className="ss-action">{action}</div>

      {/* One cell for each item: finished, in hand, not started. Past 24, one bar filled to the share done. */}
      <div
        className="ss-cells"
        role="progressbar"
        aria-label={action}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        style={{ '--ss-n': merged ? 1 : total } as CSSProperties}
      >
        {merged && (
          <span className="ss-cell" data-state="bar" style={{ '--ss-p': share } as CSSProperties}>
            <i />
          </span>
        )}
        {Array.from({ length: merged ? 0 : total }, (_, index) => {
          const state = index < done ? 'done' : index === done && going ? 'live' : 'todo';
          const measured = state === 'live' && progress !== undefined;
          return (
            <span
              key={index}
              className="ss-cell"
              data-state={state}
              data-breathe={state === 'live' && !measured}
              style={measured ? ({ '--ss-p': Math.min(1, Math.max(0, progress)) } as CSSProperties) : undefined}
            >
              <i />
            </span>
          );
        })}
      </div>

      {/* Under the cells: the item in hand and the count while it works, and where things stand once it has stopped. */}
      <div className="ss-legend">
        <span className="ss-now" title={line}>
          <Swap value={line} shine={busy} typed />
        </span>
        <span className="ss-right" aria-hidden={!busy && phase !== 'stopped'}>
          {/* Putting back, it counts what is left to put back, so a falling number does not read as progress. */}
          <span className="ss-count" data-on={busy && !(phase === 'undoing' && done === 0)}>
            <span>
              <Count text={phase === 'undoing' ? words.toPutBack(done) : words.count(done, total)} />
            </span>
          </span>
          <span className="ss-left" data-on={phase === 'stopped'}>
            <span>{words.left(stood.current.left)}</span>
          </span>
        </span>
      </div>

      <Fold open={going || phase === 'stopped' || phase === 'undoing'} wide>
        <div className="ss-keys">
          {/* One key: Stop while it runs, "Stopping" while it finishes the item in hand, then Resume. */}
          <button
            type="button"
            className="ss-key"
            data-held={phase === 'stopping'}
            data-gone={phase === 'undoing' || phase === 'undone'}
            aria-disabled={phase === 'stopping'}
            aria-hidden={phase === 'undoing' || phase === 'undone'}
            tabIndex={phase === 'undoing' || phase === 'undone' ? -1 : 0}
            onKeyDown={noRepeat}
            onClick={press}
          >
            <span className="ss-icon" data-kind={paused ? 'play' : 'stop'} aria-hidden>
              <i />
              <svg viewBox="0 0 12 12">
                <path d="M3.6 2.4v7.2L9.8 6z" />
              </svg>
            </span>
            <Swap value={phase === 'stopping' ? words.stopping : paused ? words.resume : words.stop} fit />
          </button>
          {onUndo && (
            <button
              type="button"
              className="ss-key"
              data-held={phase === 'undoing' || phase === 'undone'}
              data-gone={!paused || !canUndo}
              aria-disabled={phase !== 'stopped'}
              aria-hidden={!paused || !canUndo}
              tabIndex={phase === 'stopped' && canUndo ? 0 : -1}
              onKeyDown={noRepeat}
              onClick={(event) => {
                if (tooSoon(event) || phase !== 'stopped') return;
                changedAt.current = performance.now();
                refocus.current = holdsFocus();
                onUndo();
              }}
            >
              <Undo2 className="ss-undo" aria-hidden />
              <Swap value={phase === 'stopped' || !paused ? words.undo(stood.current.done) : words.undoing} fit />
            </button>
          )}
        </div>
      </Fold>

      {/* Under the keys, so they stay where the pointer is while the promise comes and goes. */}
      <Fold open={phase === 'stopped'}>
        <div className="ss-safe">{words.safe}</div>
      </Fold>
    </div>
  );
}
