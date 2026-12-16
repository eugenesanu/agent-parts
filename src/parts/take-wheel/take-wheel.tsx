'use client';

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';

import { GlobeIcon } from '@/parts/kit/icons';
import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './take-wheel.css';

export type WheelState = 'agent' | 'asking' | 'yours' | 'done';

export interface TakeTheWheelProps {
  /** What the agent is doing on that screen, for example "Booking a courier". */
  title: string;
  /** The address of the page it is on, shown over the screen. */
  site: string;
  /** The screen itself: a picture, a video or the live page. It takes clicks and typing only while the person drives. */
  children: ReactNode;
  state: WheelState;
  /** The step in hand while the agent drives, for example "Typing the delivery address". */
  doing?: string;
  /** Why the agent stopped and needs the person, for example "Stopped at the sign-in. It never types your password." */
  reason?: string;
  /** What came of it once done, for example "Pickup booked for Friday". */
  outcome?: string;
  /** Where the agent's pointer is, as shares of the screen's width and height, from 0 to 1. */
  pointer?: { x: number; y: number };
  /** Count the agent's clicks here: each new number draws one ring at the pointer. */
  clicks?: number;
  /** Width of the screen divided by its height. */
  ratio?: number;
  /** Return a promise, here and from onHandBack, and the key waits until it settles. */
  onTake?: () => void | Promise<unknown>;
  onHandBack?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  agent: 'Agent driving',
  asking: 'Needs you',
  yours: 'You’re driving',
  done: 'Done',
  /** The name on the agent's pointer. */
  tag: 'Agent',
  take: 'Take over',
  back: 'Hand back',
  waits: 'The agent waits. Nothing moves until you hand back.',
  screen: 'The screen the agent works on',
  /** Read once by screen readers on each change. */
  said: (state: WheelState, line: string) =>
    state === 'agent'
      ? `The agent is driving. ${line}`
      : state === 'asking'
        ? `The agent stopped and needs you. ${line}`
        : state === 'yours'
          ? 'You are driving. The agent waits until you hand back.'
          : `Done. ${line}`,
};

const MIDDLE = { x: 0.5, y: 0.5 };

/**
 * A screen an agent works on, with its pointer on it, and one key to take the wheel. While the agent drives the
 * screen takes no clicks; taken over, it is the person's until they hand it back, and the agent picks up from there.
 */
export function TakeTheWheel({
  title,
  site,
  children,
  state,
  doing = '',
  reason = '',
  outcome = '',
  pointer = MIDDLE,
  clicks = 0,
  ratio = 1.6,
  onTake,
  onHandBack,
  still = false,
  words: ownWords,
}: TakeTheWheelProps) {
  const words = { ...WORDS, ...ownWords };
  const yours = state === 'yours';
  const done = state === 'done';
  const line = state === 'agent' ? doing : state === 'asking' ? reason : yours ? words.waits : outcome;
  // The key turns under the pointer: the tail of the press that took the wheel must not hand it straight back.
  const press = usePress(yours);
  const keys = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  // The key folds away once the work is done. A keyboard user who held it lands on the pill, not on the page.
  useLayoutEffect(() => {
    if (done && keys.current?.contains(document.activeElement)) pill.current?.focus({ preventScroll: true });
  }, [done]);

  return (
    <div className="tw" data-state={state} data-still={still}>
      {/* On while the agent drives, out the moment the wheel is yours. */}
      <CornerGlow on={state === 'agent'} />
      <div className="tw-head">
        <div className="tw-title">{title}</div>
        <span ref={pill} className="tw-pill" data-tone={done ? 'done' : undefined} tabIndex={-1}>
          <span key={state} className="tw-swap">
            {words[state]}
          </span>
        </span>
      </div>

      <div className="tw-frame">
        <div className="tw-bar">
          <GlobeIcon />
          <span className="tw-site">{site}</span>
        </div>
        <div
          className="tw-screen"
          role="group"
          aria-label={words.screen}
          inert={!yours}
          style={{ '--tw-ratio': ratio } as CSSProperties}
        >
          {children}
          <span
            className="tw-pointer"
            data-shown={state === 'agent' || state === 'asking'}
            data-flip={pointer.x > 0.7}
            style={{ '--tw-x': pointer.x, '--tw-y': pointer.y } as CSSProperties}
            aria-hidden
          >
            <svg viewBox="0 0 16 16">
              <path d="M2.5 1.5 13.2 6.7 8.5 8.2 6.9 13z" />
            </svg>
            <span className="tw-tag">{words.tag}</span>
            {clicks > 0 && !still && <span key={clicks} className="tw-click" />}
          </span>
        </div>
      </div>

      {/* One line under the screen says where things stand; only a stop that needs the person is tinted. The longest
          thing it may say holds its room, unseen, so the key under it stays put when the agent stops and asks. */}
      <div className="tw-line" data-tone={state === 'asking' ? 'ask' : done ? 'done' : undefined}>
        {[reason, words.waits].map((hold, index) => (
          <span key={index} className="tw-hold" aria-hidden>
            {hold}
          </span>
        ))}
        <span key={`${state}-${line}`} className="tw-swap tw-line-in">
          {done && (
            <svg viewBox="0 0 18 18" aria-hidden>
              <path className="tw-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
            </svg>
          )}
          <Shimmer on={state === 'agent'}>{line}</Shimmer>
        </span>
      </div>

      <div className="tw-fold" data-open={!done} inert={done}>
        <div className="tw-fold-in">
          {/* One key in one place: it turns from Take over into Hand back, so the hand never has to look for it. */}
          <div ref={keys} className="tw-actions">
            <button
              type="button"
              className="tw-key"
              data-main={state !== 'agent'}
              onClick={(event) => press(event, () => (yours ? onHandBack : onTake)?.())}
              onKeyDown={holdOnce}
            >
              <span key={yours ? 'back' : 'take'} className="tw-swap">
                {yours ? words.back : words.take}
              </span>
            </button>
          </div>
        </div>
      </div>

      <span className="tw-sr" role="status">
        {words.said(state, line)}
      </span>
    </div>
  );
}
