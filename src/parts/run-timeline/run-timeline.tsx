'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ChevronDown } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './run-timeline.css';

/** "failed": the run gave up. "stopped": a person stopped it. Both are over, like "done". */
export type Status = 'running' | 'waiting' | 'done' | 'failed' | 'stopped';

/** "work": the agent at work. "wait": waiting for a person. "fail": a try that failed. */
export type Kind = 'work' | 'wait' | 'fail';

export interface Stretch {
  /** Seconds from the start of the run. */
  from: number;
  /** Leave out while it is still going. */
  to?: number;
  kind?: Kind;
}

export interface Step {
  id: string;
  name: string;
  /** One for most steps. A failed try and the retry after it are two. None for a step that has not started. */
  stretches: Stretch[];
  /** What happened, in a sentence or two. With it, the row opens. */
  detail?: string;
  /** Small print under the detail, for the people who build with it: the tool's name, the number of tries. */
  meta?: string;
}

export interface RunTimelineProps {
  /** What the run was for: "Refunds for 14 late orders". */
  title: string;
  status: Status;
  steps: Step[];
  /** Seconds since the run started. Once it is over: how long it took. */
  elapsed: number;
  /** How long a run like this takes, in seconds. The axis is at least this long, so it does not stretch every few seconds. */
  expected?: number;
  /**
   * The id of the row opened last, or null. A row stays open until it is pressed again, so opening one never moves the
   * row just pressed: a new value opens that one beside the others, and null closes them all. Leave out to let the part
   * keep it.
   */
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  running: 'Running',
  waiting: 'Waiting for approval',
  done: 'Done',
  failed: 'Failed',
  stopped: 'Stopped',
  /** Under the title while it runs. Once it is over the time stands alone: the pill already says how it ended. */
  soFar: (time: string) => `${time} so far`,
  /** The key to the striped bar, when the run waited once: that row already says for how long. */
  waitKey: 'Waiting for a person',
  /** The key with the total, when the run waited more than once. */
  waited: (time: string) => `${time} waiting for a person`,
  /** Every time on the card: durations, the marks on the axis, the moment under the pointer. 130 is "2 min 10 s". */
  time: span,
  /** Each row's state, for a screen reader. The lane shows it in colour. */
  stepNotStarted: 'Not started',
  stepRunning: 'In progress',
  stepWaiting: 'Waiting for a person',
  stepWaited: 'Waited for a person',
  stepDone: 'Done',
  stepStopped: 'Stopped',
  stepFailed: (tries: number) => (tries > 1 ? `Failed ${tries} times` : 'Failed'),
  stepRetrying: (tries: number) => (tries > 1 ? `Failed ${tries} times, trying again` : 'Failed once, trying again'),
  stepRetried: (tries: number) => (tries > 1 ? `Failed ${tries} times, then done` : 'Failed once, then done'),
};

/** 38 is "38 s", 130 is "2 min 10 s", 4000 is "1 h 7 min". */
function span(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  if (whole < 60) return `${whole} s`;
  const minutes = Math.floor(whole / 60);
  if (minutes < 60) return whole % 60 ? `${minutes} min ${whole % 60} s` : `${minutes} min`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${Math.floor(minutes / 60)} h`;
}

const SIZES = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];

/** A round end for the axis and the marks on it, five gaps at most: 252 seconds gives marks at every minute up to 5. */
function axisFor(seconds: number) {
  const most = Math.max(seconds, 1);
  const size = SIZES.find((item) => most / item <= 5) ?? Math.ceil(most / 5 / 3600) * 3600;
  const end = Math.ceil(most / size) * size;
  return { end, marks: Array.from({ length: Math.round(end / size) + 1 }, (_, index) => index * size) };
}

/** Two marks on the axis keep at least this many pixels between them. */
const MARK_GAP = 8;
const ENDED: Status[] = ['done', 'failed', 'stopped'];

export function RunTimeline({
  title,
  status,
  steps,
  elapsed,
  expected = 0,
  open,
  defaultOpen = null,
  onOpenChange,
  words: ownWords,
  still = false,
}: RunTimelineProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  // Where the pointer is along the axis, from 0 to 1. Null while it is elsewhere.
  const [at, setAt] = useState<number | null>(null);
  // Every how many marks one is shown: 1 shows them all, 2 every other one, counted back from the end.
  const [stride, setStride] = useState(1);
  const axis = useRef<HTMLDivElement>(null);
  // One for the whole card: the second press of a double press is ignored, on whichever row it lands.
  const press = usePress();
  const id = useId();

  const over = ENDED.includes(status);
  const openId = open === undefined ? ownOpen : open;
  // Were a row to shut as another opens, the row just pressed would jump up by the height of the one above it.
  const [opened, setOpened] = useState({ at: openId, ids: openId === null ? [] : [openId] });
  if (opened.at !== openId)
    setOpened({ at: openId, ids: openId === null ? [] : [...opened.ids.filter((item) => item !== openId), openId] });
  const { end, marks } = axisFor(Math.max(elapsed, expected));
  const labels = marks.map((seconds) => (seconds === 0 ? '0' : words.time(seconds)));
  const share = (seconds: number) => `${((seconds / end) * 100).toFixed(3)}%`;
  // A stretch that is still going reaches to now.
  const lengthOf = (stretch: Stretch) => Math.max(0, (stretch.to ?? elapsed) - stretch.from);
  const waits = steps.flatMap((step) => step.stretches).filter((stretch) => stretch.kind === 'wait');
  const waited = waits.reduce((sum, stretch) => sum + lengthOf(stretch), 0);

  // On a narrow card the marks would touch: show every other one, or fewer, so each stands apart.
  const labelKey = labels.join('|');
  useLayoutEffect(() => {
    const box = axis.current;
    if (!box) return;
    const fit = () => {
      const width = box.clientWidth;
      const items = Array.from(box.querySelectorAll<HTMLElement>('.rt-mark'));
      const last = items.length - 1;
      const room = (index: number) => {
        const size = items[index]?.offsetWidth ?? 0;
        if (index === 0) return { from: 0, to: size };
        if (index === last) return { from: width - size, to: width };
        const x = ((marks[index] ?? 0) / end) * width;
        return { from: x - size / 2, to: x + size / 2 };
      };
      for (let every = 1; every < last; every += 1) {
        const shown = items.map((_, index) => index).filter((index) => index === 0 || (last - index) % every === 0);
        const clear = shown.every(
          (index, place) => place === 0 || room(shown[place - 1] ?? 0).to + MARK_GAP <= room(index).from,
        );
        if (clear) return setStride(every);
      }
      setStride(Math.max(last, 1));
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => watch.disconnect();
    // The marks change only with their words and the axis end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labelKey, end]);

  const toggle = (event: { detail: number }, stepId: string) =>
    press(event, () => {
      const rest = opened.ids.filter(
        (item) => item !== stepId && steps.some((step) => step.id === item && step.detail),
      );
      const opens = !opened.ids.includes(stepId);
      // Shut, the row opened last gives way to the one opened before it that is still open.
      const next = opens ? stepId : stepId === openId ? (rest.at(-1) ?? null) : openId;
      setOpened({ at: next, ids: opens ? [...rest, stepId] : rest });
      if (next === openId) return;
      if (open === undefined) setOwnOpen(next);
      onOpenChange?.(next);
    });

  // A tick follows the pointer on every lane, and the axis says the moment it stands on.
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = axis.current?.getBoundingClientRect();
    if (event.pointerType !== 'mouse' || !box) return;
    const along = (event.clientX - box.left) / box.width;
    setAt(along >= 0 && along <= 1 ? along : null);
  };

  // What the lane shows in colour, in words.
  const stateOf = (step: Step) => {
    const last = step.stretches[step.stretches.length - 1];
    if (!last) return words.stepNotStarted;
    // A try counts as failed once it has ended.
    const tries = step.stretches.filter((stretch) => stretch.kind === 'fail' && stretch.to !== undefined).length;
    if (last.to === undefined) {
      if (!over) {
        if (last.kind === 'wait') return words.stepWaiting;
        return tries ? words.stepRetrying(tries) : words.stepRunning;
      }
      // The run ended while this step was still going.
      if (status === 'stopped') return words.stepStopped;
      if (status === 'failed') return words.stepFailed(tries + 1);
    }
    if (last.kind === 'fail') return words.stepFailed(tries);
    // A stretch that ends where a stopped run ends was cut short by the stop.
    if (status === 'stopped' && (last.to ?? elapsed) >= elapsed) return words.stepStopped;
    if (last.kind === 'wait') return words.stepWaited;
    return tries ? words.stepRetried(tries) : words.stepDone;
  };

  // Every word the pill can say, the one in force last, so the pill box is as wide as the longest.
  const ghosts = (['running', 'waiting', ...ENDED] as Status[]).filter((item) => item !== status);

  return (
    <div className="rt" data-status={status} data-over={over} data-still={still}>
      <div className="rt-head">
        <div className="rt-title">{title}</div>
        {/* The pill keeps the room of its longest word, so the title never rewraps when the word changes. */}
        <span className="rt-pill-box">
          {ghosts.map((item) => (
            <span key={item} className="rt-pill rt-pill-ghost" aria-hidden>
              {words[item]}
            </span>
          ))}
          <span className="rt-pill" role="status">
            <span key={status} className="rt-pill-text" title={words[status]}>
              {words[status]}
            </span>
          </span>
        </span>
      </div>

      {/* Where the time went, in one line: all of it, and the key to the striped bar. */}
      <div className="rt-sum">
        <span>{over ? words.time(elapsed) : words.soFar(words.time(elapsed))}</span>
        {/* Kept in its place before any waiting, so a narrow card does not grow a line mid-run. */}
        <span
          key={waited > 0 ? 'on' : 'off'}
          className="rt-sum-wait"
          data-empty={waited === 0}
          aria-hidden={waited === 0}
        >
          <i className="rt-swatch" aria-hidden />
          {/* An install that translated waited before waitKey existed keeps its own words. */}
          {waits.length > 1 || (ownWords?.waited && !ownWords.waitKey)
            ? words.waited(words.time(waited))
            : words.waitKey}
        </span>
      </div>

      <div
        className="rt-body"
        data-scrub={at !== null}
        style={
          { '--rt-now': share(Math.min(elapsed, end)), '--rt-at': `${((at ?? 0) * 100).toFixed(2)}%` } as CSSProperties
        }
        onPointerMove={onMove}
        onPointerLeave={() => setAt(null)}
      >
        <div ref={axis} className="rt-axis" aria-hidden>
          {marks.map((seconds, index) => {
            const edge = index === 0 ? 'start' : index === marks.length - 1 ? 'end' : undefined;
            return (
              <span
                key={seconds}
                className="rt-mark"
                data-edge={edge}
                data-hidden={!edge && (marks.length - 1 - index) % stride !== 0}
                style={{ left: share(seconds) }}
              >
                {labels[index]}
              </span>
            );
          })}
          {/* The moment under the pointer. It leans to stay inside the card at both ends. */}
          <span className="rt-at" style={{ '--rt-lean': at ?? 0 } as CSSProperties}>
            {words.time((at ?? 0) * end)}
          </span>
        </div>

        <ol className="rt-steps">
          {steps.map((step, index) => {
            const began = step.stretches.length > 0;
            const took = step.stretches.reduce((sum, stretch) => sum + lengthOf(stretch), 0);
            const opens = Boolean(step.detail);
            const isOpen = opens && opened.ids.includes(step.id);
            const row = (
              <>
                <span className="rt-name" title={step.name}>
                  {step.name}
                </span>
                <span className="rt-took">{began ? words.time(took) : ''}</span>
                <span className="rt-sr">{stateOf(step)}</span>
                <ChevronDown className="rt-chev" data-open={isOpen} aria-hidden />
                {/* The lane is the whole run. The step is the part of it that is lit. */}
                <span className="rt-lane" aria-hidden>
                  {step.stretches.map((stretch, place) => {
                    const before = step.stretches[place - 1];
                    // A try right after another stands a hair apart: its start gives way, its end stays on its moment.
                    const after = before?.to !== undefined && (stretch.from - before.to) / end < 0.01;
                    return (
                      <i
                        key={stretch.from}
                        className="rt-bar"
                        data-kind={stretch.kind ?? 'work'}
                        data-live={stretch.to === undefined && !over}
                        style={{
                          left: after ? `calc(${share(stretch.from)} + 2px)` : share(stretch.from),
                          width: after ? `calc(${share(lengthOf(stretch))} - 2px)` : share(lengthOf(stretch)),
                        }}
                      />
                    );
                  })}
                </span>
              </>
            );
            return (
              <li key={step.id} className="rt-step" data-began={began} style={{ '--rt-i': index } as CSSProperties}>
                {/* Only a step with something to show is a button; the rest are plain rows. */}
                {opens ? (
                  <button
                    type="button"
                    className="rt-row"
                    aria-expanded={isOpen}
                    aria-controls={`${id}-${step.id}`}
                    data-opens
                    onClick={(event) => toggle(event, step.id)}
                    onKeyDown={holdOnce}
                  >
                    {row}
                  </button>
                ) : (
                  <div className="rt-row">{row}</div>
                )}

                {opens && (
                  <div className="rt-fold" data-open={isOpen}>
                    <div className="rt-fold-in" inert={!isOpen}>
                      <div id={`${id}-${step.id}`} className="rt-detail">
                        <p>{step.detail}</p>
                        {step.meta && <p className="rt-meta">{step.meta}</p>}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
