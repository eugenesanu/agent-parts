'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Redo2, Undo2 } from 'lucide-react';

import { Button, holdOnce, usePress } from '@/parts/kit/ui';

import './undo-window.css';

export type UndoState = 'counting' | 'undone' | 'kept';

export interface UndoWindowProps {
  /** What the agent did, for example "Refund sent to Anna Keller". */
  title: string;
  detail?: string;
  /** Shown after an undo, for example "Refund undone". Leave out for the words' `undone`. */
  undoneTitle?: string;
  undoneDetail?: string;
  /** Shown once the window has run out. Leave out for the words' `keptDetail`. */
  keptDetail?: string;
  /** Short words at the right once the action is kept, for example "2 min ago". */
  keptNote?: string;
  /** Length of the window. */
  seconds?: number;
  state: UndoState;
  /** Return a promise and the key waits until it settles. The window does not run out while it is open. */
  onUndo?: () => void | Promise<unknown>;
  /** Leave out for no Redo button after an undo. Return a promise and the key waits until it settles. */
  onRedo?: () => void | Promise<unknown>;
  /** The window ran out: the action stays. */
  onKeep?: () => void;
  /** An older action in a stack under the live one: flatter, dimmer, no button. */
  quiet?: boolean;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** Seconds left in a still picture. */
  stillAt?: number | undefined;
  /** Seconds left when the first window opens, for a demo that picks up part way through. A Redo still opens it full. */
  startAt?: number | undefined;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  undo: 'Undo',
  redo: 'Redo',
  undone: 'Undone',
  keptDetail: 'Can no longer be undone',
  /** Read once by screen readers when a window opens, in place of the ticking number. */
  window: (seconds: number) => `Undo available for ${seconds} seconds`,
};

const RADIUS = 17;
const ROUND = 2 * Math.PI * RADIUS;
const TICK_MS = 50;

export function UndoWindow({
  title,
  detail,
  undoneTitle,
  undoneDetail,
  keptDetail: ownKeptDetail,
  keptNote,
  seconds = 10,
  state,
  onUndo,
  onRedo,
  onKeep,
  quiet = false,
  still = false,
  stillAt,
  startAt,
  words: ownWords,
}: UndoWindowProps) {
  const words = { ...WORDS, ...ownWords };
  const keptDetail = ownKeptDetail ?? words.keptDetail;
  const full = seconds * 1000;
  const [left, setLeft] = useState(
    still && stillAt !== undefined ? stillAt * 1000 : !still && startAt !== undefined ? startAt * 1000 : full,
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // An undo the app is still carrying out: the window must not run out under it and keep what is being undone.
  const [undoing, setUndoing] = useState(false);
  const keep = useRef(onKeep);
  useLayoutEffect(() => {
    keep.current = onKeep;
  });
  // Undo turns into Redo under the pointer: the tail of the press that undid it must not do it again.
  const press = usePress(state);
  const key = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);

  const counting = state === 'counting';
  const paused = hovered || focused || undoing;
  const redo = state === 'undone' && Boolean(onRedo);
  const gone = state === 'kept' || (state === 'undone' && !onRedo);

  // The key's column closes and turns inert, so a keyboard user who held it lands on the status line, not the page.
  // A layout effect, so focus moves before the browser drops it from the inert key.
  useLayoutEffect(() => {
    if (gone && key.current === document.activeElement) status.current?.focus({ preventScroll: true });
  }, [gone]);

  // A window that opens later starts full: each one a Redo opens, one a picture comes back to life in, a new length.
  // Set during render, not in an effect: the run-out check below must never see the last window's 0.
  const live = counting && !still;
  const [opened, setOpened] = useState({ live, full });
  if (opened.live !== live || opened.full !== full) {
    setOpened({ live, full });
    if (live) setLeft(full);
  }

  // The clock stops while the pointer or the keyboard is on the bar, so nobody loses the window while reading.
  useEffect(() => {
    if (!counting || paused || still) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const step = now - last;
      last = now;
      setLeft((value) => Math.max(0, value - step));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [counting, paused, still]);

  useEffect(() => {
    if (counting && !still && !undoing && left <= 0) keep.current?.();
  }, [counting, still, undoing, left]);

  const answer = () => {
    if (redo) return onRedo?.();
    const asked = onUndo?.();
    if (asked instanceof Promise) {
      setUndoing(true);
      const free = () => setUndoing(false);
      asked.then(free, free);
    }
    return asked;
  };

  const number = Math.max(1, Math.ceil(left / 1000));
  const shownTitle = state === 'undone' ? (undoneTitle ?? words.undone) : title;
  const shownDetail = state === 'undone' ? undoneDetail : state === 'kept' ? keptDetail : detail;

  return (
    <div
      className="uw"
      data-state={state}
      data-quiet={quiet}
      data-still={still}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      // A mouse click also focuses the key, and that must not hold the clock once the pointer has left.
      onFocus={(event) => setFocused(event.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
    >
      <div className="uw-dial">
        <svg className="uw-ring" viewBox="0 0 40 40" aria-hidden>
          <circle className="uw-track" cx="20" cy="20" r={RADIUS} />
          <circle
            className="uw-arc"
            cx="20"
            cy="20"
            r={RADIUS}
            strokeDasharray={ROUND}
            strokeDashoffset={ROUND * (1 - left / full)}
          />
        </svg>
        <div className="uw-center">
          {counting && (
            <span key={number} className="uw-num" aria-hidden>
              {number}
            </span>
          )}
          {state === 'undone' && (
            <span className="uw-disc">
              <Undo2 />
            </span>
          )}
          {state === 'kept' && (
            <span className="uw-disc uw-disc-kept">
              <svg viewBox="0 0 18 18" aria-hidden>
                <path className="uw-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
              </svg>
            </span>
          )}
        </div>
      </div>

      {/* The status line says these words, so a screen reader hears them once. */}
      <div className="uw-words" aria-hidden={!quiet}>
        <div className="uw-title">
          <span key={state === 'undone' ? 'undone' : 'done'} className="uw-swap">
            {shownTitle}
          </span>
        </div>
        <div className="uw-detail">
          <span key={state} className="uw-swap">
            {shownDetail}
          </span>
        </div>
      </div>

      {!quiet && (
        <div className="uw-act" data-gone={gone} inert={gone}>
          <div className="uw-act-in">
            <Button
              ref={key}
              size="small"
              data-redo={redo}
              tabIndex={counting || redo ? 0 : -1}
              onClick={(event) => {
                if (!gone) press(event, answer);
              }}
              onKeyDown={(event) => {
                setFocused(true);
                holdOnce(event);
              }}
            >
              {redo ? <Redo2 aria-hidden /> : <Undo2 aria-hidden />}
              {redo ? words.redo : words.undo}
            </Button>
          </div>
        </div>
      )}

      {!quiet && (
        <span ref={status} className="uw-sr" role="status" tabIndex={-1}>
          {[shownTitle, shownDetail, counting ? words.window(seconds) : undefined].filter(Boolean).join('. ')}
        </span>
      )}

      {state === 'kept' && keptNote && <span className="uw-note">{keptNote}</span>}
    </div>
  );
}
