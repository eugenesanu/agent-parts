'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';

import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './sample-first.css';

export type SampleState = 'sampling' | 'review' | 'running' | 'done' | 'stopped';

export interface SampleItem {
  id: string;
  /** Who or what it was done to, for example "Anna Keller". */
  name: string;
  /** What exactly was done, so it can be judged: "Renews 12 Jan · €49.00". */
  detail?: string;
  done: boolean;
}

export interface SampleFirstProps {
  /** The job, for example "Renewal reminders". */
  title: string;
  detail?: string;
  /** How many there are in all, and how many are done so far, the sample included. */
  total: number;
  count: number;
  /** The sample: the few done first, for a person to check. */
  items: SampleItem[];
  /** The ids of the ones the person marked wrong. */
  wrong: string[];
  onToggle?: (id: string) => void;
  state: SampleState;
  /** The step in hand, for example "Sending the first 5" or "Sending the other 1,195". */
  doing?: string;
  /**
   * Carries on with everything that is left. Return the request, here or from the two below, and the keys take no
   * second press until it has settled.
   */
  onRun?: () => void | Promise<unknown>;
  /** Asked for when something in the sample was wrong: fix it and take a new sample. */
  onAgain?: () => void | Promise<unknown>;
  onStop?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  /** The app knows the locale: hand in its own way of writing a count. */
  number: (count: number) => count.toLocaleString('en-US'),
  /** The word for one that is done: "sent", "archived", "moved". */
  verb: 'sent',
  sampling: 'Sampling',
  review: 'Waiting for you',
  running: 'Running',
  done: 'Done',
  stopped: 'Stopped',
  of: (total: string, verb: string) => `of ${total} ${verb}`,
  hint: 'Press any that looks wrong',
  wrong: (count: number, sample: number) => `${count} of ${sample} marked wrong`,
  stop: 'Stop here',
  run: (rest: string) => `Run the other ${rest}`,
  again: (sample: number) => `Sample ${sample} more`,
  allDone: (total: string, verb: string) => `All ${total} ${verb}`,
  stoppedLine: (rest: string, verb: string) => `Stopped after the sample. ${rest} were not ${verb}.`,
  /** What a press on a row does, shown over it. */
  markWrong: 'Mark as wrong',
  markRight: 'Back to right',
};

/**
 * Before an agent does something a thousand times, it does it a few times for real and stops. The few stand in a
 * list to check, any of them can be marked wrong, and only then does the rest run, or a new sample is taken.
 */
export function SampleFirst({
  title,
  detail,
  total,
  count,
  items,
  wrong,
  onToggle,
  state,
  doing = '',
  onRun,
  onAgain,
  onStop,
  still = false,
  words: ownWords,
}: SampleFirstProps) {
  const words = { ...WORDS, ...ownWords };
  const review = state === 'review';
  const sample = items.length;
  const rest = Math.max(0, total - sample);
  const flagged = items.filter((item) => wrong.includes(item.id)).length;
  const over = state === 'done' || state === 'stopped';
  const listed = state === 'sampling' || review;
  // Stop here and the main key answer the same question, so they share one guard. Marking a row changes what the main
  // key does.
  const press = usePress(`${state}|${flagged > 0}`);
  const keys = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  // The list and the keys fold away once answered. A keyboard user who was in them lands on the pill, not on the page.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (!review && (keys.current?.contains(focused) || list.current?.contains(focused))) {
      pill.current?.focus({ preventScroll: true });
    }
  }, [review]);

  const line =
    state === 'sampling' || state === 'running'
      ? doing
      : review
        ? flagged > 0
          ? words.wrong(flagged, sample)
          : words.hint
        : state === 'done'
          ? words.allDone(words.number(total), words.verb)
          : words.stoppedLine(words.number(total - count), words.verb);

  return (
    <div className="sb" data-state={state} data-still={still} onKeyDown={holdOnce}>
      <CornerGlow on={state === 'sampling' || state === 'running'} />
      <div className="sb-head">
        <div>
          <div className="sb-title">{title}</div>
          {detail && <div className="sb-detail">{detail}</div>}
        </div>
        <span ref={pill} className="sb-pill" data-tone={state === 'done' ? 'done' : undefined} tabIndex={-1}>
          <span key={state} className="sb-swap">
            {words[state]}
          </span>
        </span>
      </div>

      <div className="sb-figure">
        <span className="sb-count">{words.number(count)}</span>
        <span className="sb-of">{words.of(words.number(total), words.verb)}</span>
      </div>

      {/* The sample as a few cells, then everything else as one long bar: the picture of "a few first". A bar belongs
          to a run that is still going, so it folds away once the run is over. */}
      <div className="sb-fold" data-open={!over}>
        <div className="sb-fold-in" aria-hidden>
          <div className="sb-meter">
            {items.map((item) => (
              <span key={item.id} className="sb-cell" data-done={item.done} data-wrong={wrong.includes(item.id)} />
            ))}
            <span className="sb-rest">
              <span style={{ '--sb-share': rest ? Math.max(0, count - sample) / rest : 0 } as CSSProperties} />
            </span>
          </div>
        </div>
      </div>

      <div className="sb-fold" data-open={listed} inert={!listed}>
        <div ref={list} className="sb-fold-in sb-fold-rows">
          <div className="sb-list">
            {items.map((item, index) => (
              <Row
                key={item.id}
                item={item}
                index={index}
                wrong={wrong.includes(item.id)}
                open={review}
                words={words}
                onToggle={() => onToggle?.(item.id)}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        className="sb-line"
        data-tone={review && flagged > 0 ? 'ask' : state === 'done' ? 'done' : undefined}
        role="status"
      >
        <span key={`${state}-${line}`} className="sb-swap sb-line-in">
          {state === 'done' && (
            <svg viewBox="0 0 18 18" aria-hidden>
              <path className="sb-check sb-check-done" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
            </svg>
          )}
          <Shimmer on={state === 'sampling' || state === 'running'}>{line}</Shimmer>
        </span>
      </div>

      <div className="sb-fold" data-open={review} inert={!review}>
        <div ref={keys} className="sb-fold-in">
          <div className="sb-actions">
            <button type="button" className="sb-key" onClick={(event) => press(event, () => onStop?.())}>
              {words.stop}
            </button>
            {/* With something marked wrong, the rest must not run: the main key takes a new sample instead. */}
            <button
              type="button"
              className="sb-key"
              data-main="true"
              onClick={(event) => press(event, () => (flagged > 0 ? onAgain?.() : onRun?.()))}
            >
              <span key={flagged > 0 ? 'again' : 'run'} className="sb-swap">
                {flagged > 0 ? words.again(sample) : words.run(words.number(rest))}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** One of the sample. A press marks it wrong and the next takes that back, so each row has its own guard. */
function Row({
  item,
  index,
  wrong,
  open,
  words,
  onToggle,
}: {
  item: SampleItem;
  index: number;
  wrong: boolean;
  /** True while the sample waits for the person. */
  open: boolean;
  words: typeof WORDS;
  onToggle: () => void;
}) {
  const press = usePress(wrong);
  return (
    <button
      type="button"
      className="sb-row"
      data-wrong={wrong}
      data-tip={wrong ? words.markRight : words.markWrong}
      aria-pressed={wrong}
      disabled={!open}
      style={{ '--sb-i': index } as CSSProperties}
      onClick={(event) => press(event, onToggle)}
    >
      <span className="sb-name">{item.name}</span>
      {item.detail && <span className="sb-what">{item.detail}</span>}
      <span className="sb-mark" aria-hidden>
        {!item.done ? (
          <svg className="sb-spin" viewBox="0 0 18 18">
            <circle cx="9" cy="9" r="6" />
          </svg>
        ) : wrong ? (
          <svg className="sb-flag" viewBox="0 0 18 18">
            <circle cx="9" cy="9" r="6" />
            <circle className="sb-point" cx="9" cy="9" r="2" />
          </svg>
        ) : (
          <svg viewBox="0 0 18 18">
            <path className="sb-check" d="M4.6 9.4l2.9 2.9 5.9-6.3" />
          </svg>
        )}
      </span>
    </button>
  );
}
