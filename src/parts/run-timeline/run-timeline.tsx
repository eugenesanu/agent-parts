'use client';

import { useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ChevronDown } from 'lucide-react';

import './run-timeline.css';

export type Status = 'running' | 'waiting' | 'done';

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
  /** Seconds since the run started. Once it is done: how long it took. */
  elapsed: number;
  /** How long a run like this takes, in seconds. The axis is at least this long, so it does not stretch every few seconds. */
  expected?: number;
  /** The id of the open row, or null. Leave out to let the part keep it. */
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
  /** Under the title while it runs. Once done the time stands alone: the pill already says "Done". */
  soFar: (time: string) => `${time} so far`,
  /** How much of the run was spent waiting for a person. */
  waited: (time: string) => `${time} waiting for a person`,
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
  return { end, size, marks: Array.from({ length: Math.round(end / size) + 1 }, (_, index) => index * size) };
}

/** A mark on the axis is short: "30 s", "1:30", "2 min", "1 h". */
function mark(seconds: number, size: number) {
  if (seconds === 0) return '0';
  if (size >= 3600) return `${seconds / 3600} h`;
  if (size >= 60) return `${seconds / 60} min`;
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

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
  const axis = useRef<HTMLDivElement>(null);
  const id = useId();

  const done = status === 'done';
  const openId = open === undefined ? ownOpen : open;
  const { end, size, marks } = axisFor(Math.max(elapsed, expected));
  const share = (seconds: number) => `${((seconds / end) * 100).toFixed(3)}%`;
  // A stretch that is still going reaches to now.
  const lengthOf = (stretch: Stretch) => Math.max(0, (stretch.to ?? elapsed) - stretch.from);
  const waited = steps
    .flatMap((step) => step.stretches)
    .reduce((sum, stretch) => sum + (stretch.kind === 'wait' ? lengthOf(stretch) : 0), 0);

  const toggle = (stepId: string) => {
    const next = openId === stepId ? null : stepId;
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  // A tick follows the pointer on every lane, and the axis says the moment it stands on.
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = axis.current?.getBoundingClientRect();
    if (event.pointerType !== 'mouse' || !box) return;
    const along = (event.clientX - box.left) / box.width;
    setAt(along >= 0 && along <= 1 ? along : null);
  };

  return (
    <div className="rt" data-status={status} data-still={still}>
      <div className="rt-head">
        <div className="rt-title">{title}</div>
        <span className="rt-pill">
          <span key={status} className="rt-pill-text">
            {words[status]}
          </span>
        </span>
      </div>

      {/* Where the time went, in one line: all of it, and the part that was spent waiting for a person. */}
      <div className="rt-sum">
        <span>{done ? span(elapsed) : words.soFar(span(elapsed))}</span>
        {waited > 0 && (
          <span className="rt-sum-wait">
            <i className="rt-swatch" aria-hidden />
            {words.waited(span(waited))}
          </span>
        )}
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
          {marks.map((seconds, index) => (
            <span
              key={seconds}
              className="rt-mark"
              data-edge={index === 0 ? 'start' : index === marks.length - 1 ? 'end' : undefined}
              style={{ left: share(seconds) }}
            >
              {mark(seconds, size)}
            </span>
          ))}
          {/* The moment under the pointer. It leans to stay inside the card at both ends. */}
          <span className="rt-at" style={{ '--rt-lean': at ?? 0 } as CSSProperties}>
            {span((at ?? 0) * end)}
          </span>
        </div>

        <ol className="rt-steps">
          {steps.map((step, index) => {
            const began = step.stretches.length > 0;
            const took = step.stretches.reduce((sum, stretch) => sum + lengthOf(stretch), 0);
            const opens = Boolean(step.detail);
            const isOpen = opens && openId === step.id;
            const row = (
              <>
                <span className="rt-name">{step.name}</span>
                <span className="rt-took">{began ? span(took) : ''}</span>
                <ChevronDown className="rt-chev" data-open={isOpen} aria-hidden />
                {/* The lane is the whole run. The step is the part of it that is lit. */}
                <span className="rt-lane" aria-hidden>
                  {step.stretches.map((stretch) => (
                    <i
                      key={stretch.from}
                      className="rt-bar"
                      data-kind={stretch.kind ?? 'work'}
                      data-live={stretch.to === undefined}
                      style={{ left: share(stretch.from), width: share(lengthOf(stretch)) }}
                    />
                  ))}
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
                    onClick={() => toggle(step.id)}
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
