'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './spend-limit.css';

export type SpendState = 'running' | 'asking' | 'stopped' | 'done';

export interface SpendLimitProps {
  /** Whose budget it is, for example "Research agent". */
  title: string;
  /** The job it is spent on, for example "Comparing 42 suppliers". */
  detail?: string;
  /** Spent so far and the limit in force, as numbers: the part draws the meter from them. */
  spent: number;
  limit: number;
  /** What the step that waits would cost. */
  next?: number;
  /** Higher limits the person may pick instead of the one in force. */
  raises?: number[];
  /** The limit picked while it asks: the one in force, or one of `raises`. */
  pick?: number;
  onPick?: (limit: number) => void;
  state: SpendState;
  /** The step in hand while it runs, for example "Reading price lists". */
  doing?: string;
  /** What came of it once done, for example "42 suppliers compared". */
  outcome?: string;
  /**
   * Called with the picked limit. The limit in force means: this one step, and the limit stays. Called once: more
   * presses, on either key, are ignored until `state` changes or the promise it returns settles. Return the request's
   * promise, so a failed one can be pressed again. So does onStop.
   */
  onAllow?: (limit: number) => void | Promise<unknown>;
  onStop?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  /** The app knows the currency and the locale: hand in its own way of writing money. */
  money: (amount: number) => `€${amount.toFixed(2)}`,
  of: (limit: string) => `of ${limit}`,
  running: 'Running',
  asking: 'Waiting for you',
  stopped: 'Stopped',
  done: 'Done',
  over: (next: string, over: string) => `The next step costs about ${next}, ${over} over the limit.`,
  fits: (next: string, limit: string) => `The next step costs about ${next}. It fits under ${limit}.`,
  limit: 'Limit',
  stop: 'Stop here',
  once: 'Allow this step',
  raise: (limit: string) => `Raise to ${limit}`,
  stoppedLine: (spent: string) => `Stopped at ${spent}. Nothing more was spent.`,
  /** Read once by screen readers on each change. */
  said: (state: SpendState, line: string) => (state === 'asking' ? `The agent waits for you. ${line}` : line),
};

const NONE: number[] = [];

/**
 * What an agent has spent against its limit, as one figure and one meter. When the next step would go over, the
 * agent stops before it and asks: the meter shows how far over, and the person stops, allows the step or raises the limit.
 */
export function SpendLimit({
  title,
  detail,
  spent,
  limit,
  next = 0,
  raises = NONE,
  pick,
  onPick,
  state,
  doing = '',
  outcome = '',
  onAllow,
  onStop,
  still = false,
  words: ownWords,
}: SpendLimitProps) {
  const words = { ...WORDS, ...ownWords };
  const asking = state === 'asking';
  // Only limits above the one in force are on offer: after a raise the lower ones are gone.
  const options = [limit, ...raises.filter((raise) => raise > limit)];
  const picked = asking && pick !== undefined && options.includes(pick) ? pick : limit;
  // While it asks, the meter also draws the step that waits, and makes room for it past the limit.
  const reach = spent + (asking ? next : 0);
  const scale = Math.max(picked, reach, 0.01);
  const isOver = reach - picked > 0.004;

  /** What the line says while it asks, with this limit to carry on under. */
  const asks = (at: number) => {
    const by = reach - at;
    return by > 0.004 ? words.over(words.money(next), words.money(by)) : words.fits(words.money(next), words.money(at));
  };

  const line =
    state === 'running'
      ? doing
      : asking
        ? asks(picked)
        : state === 'stopped'
          ? words.stoppedLine(words.money(spent))
          : outcome;

  const keys = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  // The keys fold away once answered. A keyboard user who held one lands on the pill, not on the page.
  useLayoutEffect(() => {
    if (!asking && keys.current?.contains(document.activeElement)) pill.current?.focus({ preventScroll: true });
  }, [asking]);

  // Money goes out on one press. Another step, another limit in force or another one picked makes the keys new ones.
  const press = usePress([state, next, limit, picked].join('\n'));

  return (
    <div className="sl" data-state={state} data-still={still} onKeyDown={holdOnce}>
      <div className="sl-head">
        <div>
          <div className="sl-title">{title}</div>
          {detail && <div className="sl-detail">{detail}</div>}
        </div>
        <span ref={pill} className="sl-pill" data-tone={state === 'done' ? 'done' : undefined} tabIndex={-1}>
          <span key={state} className="sl-swap">
            {words[state]}
          </span>
        </span>
      </div>

      {/* One figure and one drawing of it. */}
      <div className="sl-figure">
        <span className="sl-spent">{words.money(spent)}</span>
        <span className="sl-of">
          <span key={limit} className="sl-swap">
            {words.of(words.money(limit))}
          </span>
        </span>
      </div>
      <div
        className="sl-meter"
        data-over={isOver}
        style={{ '--sl-cap': picked / scale, '--sl-fill': spent / scale, '--sl-to': reach / scale } as CSSProperties}
        aria-hidden
      >
        <span className="sl-track">
          <span className="sl-next" data-shown={asking} />
          <span className="sl-fill" />
        </span>
        <span className="sl-cap" />
      </div>

      {/* One line says where things stand. A step that would go over the limit is the only thing tinted. */}
      <div className="sl-line" data-tone={asking ? (isOver ? 'ask' : 'quiet') : state === 'done' ? 'done' : undefined}>
        {/* While it asks, the line holds the room of the longest thing it can say, so a pick never moves the keys. */}
        {asking &&
          options.map((option) => (
            <span key={option} className="sl-line-room" aria-hidden>
              {asks(option)}
            </span>
          ))}
        <span key={`${state}-${line}`} className="sl-swap sl-line-in">
          {state === 'done' && (
            <svg viewBox="0 0 18 18" aria-hidden>
              <path className="sl-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
            </svg>
          )}
          <span className={state === 'running' ? 'sl-working' : undefined}>{line}</span>
        </span>
      </div>

      <div className="sl-fold" data-open={asking} inert={!asking}>
        <div ref={keys} className="sl-fold-in">
          {/* The limit to carry on with is picked before the key is pressed, so it sits with the keys. */}
          {options.length > 1 && (
            <div className="sl-pick">
              <span className="sl-pick-label" aria-hidden>
                {words.limit}
              </span>
              <div
                className="sl-switch"
                role="group"
                aria-label={words.limit}
                style={{ '--sl-count': options.length, '--sl-at': options.indexOf(picked) } as CSSProperties}
              >
                {options.map((option) => (
                  <button key={option} type="button" aria-pressed={option === picked} onClick={() => onPick?.(option)}>
                    {words.money(option)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="sl-actions">
            <button type="button" className="sl-key" onClick={(event) => press(event, () => onStop?.())}>
              {words.stop}
            </button>
            <button
              type="button"
              className="sl-key"
              data-main="true"
              onClick={(event) => press(event, () => onAllow?.(picked))}
            >
              <span key={picked} className="sl-swap">
                {picked === limit ? words.once : words.raise(words.money(picked))}
              </span>
            </button>
          </div>
        </div>
      </div>

      <span className="sl-sr" role="status">
        {state === 'running' ? '' : words.said(state, line)}
      </span>
    </div>
  );
}
