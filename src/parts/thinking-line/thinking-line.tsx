'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { ChevronDown } from 'lucide-react';

import { holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './thinking-line.css';

export type Status = 'thinking' | 'done' | 'stopped';

export interface Step {
  id: string;
  /** What the agent is doing, in a few words: "Reading the payment log". */
  text: string;
  /** Seconds it took. Set it once the step has ended. */
  took?: number;
}

export interface ThinkingLineProps {
  status: Status;
  /** The steps so far, oldest first. While it thinks, the last one without a time is the live one. */
  steps: Step[];
  /** Seconds since it started. */
  seconds: number;
  /** The words while no step has a name yet, and while the trail is open. Without it, `words.label`. */
  label?: string;
  /** Whether the trail is open. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Give it to show a stop button while the agent thinks. Return the request and Stop takes no other press until it has
   * settled.
   */
  onStop?: () => void | Promise<unknown>;
  /** How many finished steps stay in view while it thinks. The older ones tuck away behind one row. */
  keep?: number;
  /** The line once it has ended, for each way it can end, and the words on the buttons. */
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  done: (time: string) => `Thought for ${time}`,
  stopped: (time: string) => `Stopped after ${time}`,
  stop: 'Stop',
  earlier: (count: number) => `${count} earlier ${count === 1 ? 'step' : 'steps'}`,
  label: 'Thinking',
  /** 7 is "7s", 64 is "1m 4s". The ticking clock pads the seconds so its digits keep their place. */
  clock: (seconds: number, pad = false) => {
    if (seconds < 60) return `${seconds}s`;
    const rest = seconds % 60;
    return `${Math.floor(seconds / 60)}m ${pad ? String(rest).padStart(2, '0') : rest}s`;
  },
};

/**
 * The mark while it thinks: a brain seen from the side, drawn in dotted lines.
 * The outline with its lobes and stem first, then two folds inside. The dots stand well apart, so it stays light.
 */
const BRAIN = [
  // One unbroken line for the outline, from the front of the stem round to its back, so the dots keep an even step.
  'M10.8 18.6L11.2 14.6C9.4 15.4 6.2 15 5 13C2.4 12.8 1.2 10.4 2.4 8.4C1.6 6 3.4 3.8 5.8 4.2C6.6 2 9.6 1.2 11.4 2.8C13.2 1 16.6 1.6 17.2 4C19.8 3.8 22 6.2 20.8 8.6C22.6 10.2 21.8 13 19.4 13.2C19.6 15.2 17.4 16.4 15.8 15.2C15.2 16 14.2 16.2 13.4 15.8L13 18.6',
  'M6.4 8.2C8 7 9.8 7.6 10.4 9.2C11 10.8 12.8 11.2 14.2 10.2',
  'M15.4 6.4C16.8 6.8 17.8 8.2 17.4 9.8',
];

/**
 * Swaps one piece of text for the next: the old one leaves upward as the new one rises in.
 * With `fit` the box also eases to the new width, so what stands after it glides instead of jumping.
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
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone(now.value);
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
    <span className="tl-swap" data-fit={fit} style={fit && wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && !typing && (
        <span key={`gone-${now.turn}`} className="tl-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <Shimmer
        key={now.turn}
        ref={node}
        on={now.shine}
        className="tl-swap-now"
        data-fresh={now.turn > 0}
        data-typed={typing}
      >
        {typing ? <Keys text={now.value} /> : now.value}
      </Shimmer>
    </span>
  );
}

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Keys({ text }: { text: string }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <>
      <span className="tl-sr">{text}</span>
      <span aria-hidden style={{ '--tl-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="tl-letter" style={{ '--tl-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

/** The seconds, where only the digit that changed moves. */
function Clock({ seconds, clock }: { seconds: number; clock: (seconds: number, pad?: boolean) => string }) {
  const chars = [...clock(seconds, true)];
  return (
    <>
      {chars.map((char, index) => {
        // Counted from the right, so the last digit stays the same piece while the number grows.
        const place = chars.length - index;
        return /\d/.test(char) ? <Swap key={place} value={char} /> : <span key={place}>{char}</span>;
      })}
    </>
  );
}

export function ThinkingLine({
  status,
  steps,
  seconds,
  label: ownLabel,
  open,
  defaultOpen = false,
  onOpenChange,
  onStop,
  keep = 1,
  words: ownWords,
  still = false,
}: ThinkingLineProps) {
  const words = { ...WORDS, ...ownWords };
  const label = ownLabel ?? words.label;
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  // Whether the person asked to see the earlier steps too.
  const [all, setAll] = useState(false);
  const trailId = useId();
  // Steps that are there from the start are drawn in place. Only a step that arrives later grows in.
  const first = useRef<Set<string> | null>(null);
  if (first.current === null) first.current = new Set(steps.map((step) => step.id));

  const thinking = status === 'thinking';
  const isOpen = (open ?? ownOpen) && steps.length > 0;
  const last = steps.at(-1);
  const live = thinking && last && last.took === undefined ? last : undefined;
  const time = words.clock(seconds);
  // Closed, the line names the step in progress. Open, the trail does that, so the line steps back to its label.
  const text = thinking
    ? isOpen || !live
      ? label
      : live.text
    : status === 'done'
      ? words.done(time)
      : words.stopped(time);

  // While it thinks, the trail is about now: the step in progress and the last one or two before it.
  // Once it is done, the trail is the record, and shows everything.
  const finished = steps.filter((step) => step.took !== undefined).length;
  const older = thinking ? Math.max(0, finished - keep) : 0;
  // The count stays drawn while its row folds away.
  const olderShown = useRef(1);
  if (older > 0) olderShown.current = older;

  const toggle = () => {
    const next = !isOpen;
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  const root = useRef<HTMLDivElement>(null);
  // Stop leaves once it has worked, and so does the earlier steps row once it ends: focus on either goes to the line.
  const refocus = useRef(false);
  // Stop takes one press. The focus then goes to the line, where the rest of a held Enter must not open and shut the
  // trail: the card holds it.
  const press = usePress(status);
  const stop = (event: MouseEvent<HTMLButtonElement>) =>
    press(event, () => {
      if (event.currentTarget === document.activeElement) refocus.current = true;
      return onStop?.();
    });

  useLayoutEffect(() => {
    const node = root.current;
    const leaving = refocus.current || node?.querySelector('.tl-earlier-btn') === document.activeElement;
    if (thinking || !leaving) return;
    refocus.current = false;
    const at = document.activeElement;
    if (at && at !== document.body && !node?.contains(at)) return;
    const line = node?.querySelector<HTMLButtonElement>('.tl-line');
    (line && !line.disabled ? line : node?.querySelector<HTMLElement>('.tl-sr[role="status"]'))?.focus({
      preventScroll: true,
    });
  }, [thinking]);

  return (
    <div ref={root} className="tl" data-status={status} data-still={still} onKeyDown={holdOnce}>
      <div className="tl-row">
        <button
          type="button"
          className="tl-line"
          aria-expanded={isOpen}
          aria-controls={trailId}
          disabled={steps.length === 0}
          onClick={toggle}
        >
          <span className="tl-glyph" aria-hidden>
            <svg className="tl-brain" viewBox="0 0 24 20">
              {BRAIN.map((line, index) => (
                // The light passes through the lines one after the other.
                <path key={line} d={line} style={{ '--tl-d': index } as CSSProperties} />
              ))}
            </svg>
            <svg className="tl-check" viewBox="0 0 16 16">
              <path d="M3.5 8.5l3 3 6-6.5" pathLength={1} />
            </svg>
            <span className="tl-halt" />
          </span>
          <span className="tl-text">
            <Swap value={text} shine={thinking} fit typed />
          </span>
          <span className="tl-time" data-on={thinking} aria-hidden>
            <span className="tl-time-in">
              <Clock seconds={seconds} clock={words.clock} />
            </span>
          </span>
          <ChevronDown className="tl-chev" data-on={steps.length > 0} data-open={isOpen} />
        </button>

        {onStop && (
          <button type="button" className="tl-stop" data-on={thinking} inert={!thinking} onClick={stop}>
            <i />
            {words.stop}
          </button>
        )}
      </div>

      {/* Said once when it starts and once when it ends. The steps in between are not read out. */}
      <span className="tl-sr" role="status" tabIndex={-1}>
        {thinking ? label : text}
      </span>

      <div className="tl-fold" data-open={isOpen}>
        <div className="tl-fold-in" inert={!isOpen}>
          <ol id={trailId} className="tl-trail">
            <li className="tl-earlier" data-on={older > 0}>
              <div className="tl-earlier-in" inert={older === 0}>
                <button type="button" className="tl-earlier-btn" aria-expanded={all} onClick={() => setAll(!all)}>
                  <ChevronDown className="tl-earlier-chev" data-open={all} />
                  {words.earlier(olderShown.current)}
                </button>
              </div>
            </li>
            {steps.map((step, index) => {
              const state =
                step === live ? 'live' : step.took === undefined && status === 'stopped' ? 'halted' : 'done';
              const tucked = !all && index < older;
              return (
                <li
                  key={step.id}
                  className="tl-step"
                  data-state={state}
                  data-tucked={tucked}
                  inert={tucked}
                  data-new={!first.current?.has(step.id)}
                  style={{ '--tl-i': index } as CSSProperties}
                >
                  <div className="tl-step-in">
                    <div className="tl-step-row">
                      <span className="tl-mark" aria-hidden>
                        <span className="tl-mark-live">
                          <i />
                        </span>
                        <svg className="tl-mark-check" viewBox="0 0 12 12">
                          <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
                        </svg>
                        <span className="tl-mark-halt" />
                      </span>
                      <Shimmer className="tl-step-text">{step.text}</Shimmer>
                      {step.took !== undefined && <span className="tl-took">{words.clock(step.took)}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
