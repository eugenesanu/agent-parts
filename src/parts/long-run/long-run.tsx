'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown } from 'lucide-react';

import { BellIcon, BellRingIcon } from '@/parts/kit/icons';
import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './long-run.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Status = 'running' | 'slow' | 'done';

export interface Phase {
  id: string;
  /** The sentence for each state, each in its own tense: "Check the links", "Checking the links", "Checked 412 links". */
  says: { waiting: string; running: string; done: string };
  status: 'waiting' | 'running' | 'done';
  /** How far this phase is, from 0 to 1. */
  progress?: number;
  /** Its share of the whole run. It sets the width of its piece of the bar. */
  weight?: number;
  /** Where it stands while it runs, in numbers: "31 of 86 articles". */
  detail?: string;
  /** Seconds it took, once it is done. */
  took?: number;
}

export interface LongRunProps {
  /** What the run is for: "Translating the help centre into German". */
  title: string;
  /** "slow" is still running, but with no progress for a while. */
  status: Status;
  phases: Phase[];
  /** Seconds since it started. */
  elapsed: number;
  /** Seconds it will still take, as far as that can be told. Leave out when it cannot. */
  left?: number;
  /** What there is now, once it is done: "86 articles translated and saved as drafts". */
  result?: string;
  /** Give it to offer a way to the result once it is done. It may return a promise: the key waits until it settles. */
  onOpenResult?: () => void | Promise<unknown>;
  /** Whether the person asked to be told at the end. Leave out to let the part keep it. */
  notify?: boolean;
  defaultNotify?: boolean;
  onNotify?: (on: boolean) => void;
  /** Whether the phases are open. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  running: 'Running',
  done: 'Done',
  in: (time: string) => `${time} in`,
  left: (time: string) => `About ${time} left`,
  soon: 'Under a minute left',
  slow: 'Slower than usual',
  /** How long it took, under the pill once it is done. The pill already says "Done", so the time stands alone. */
  took: (time: string) => time,
  leave: 'It keeps going if you close this.',
  notify: 'Tell me when it is done',
  notified: 'I will tell you',
  result: 'Open the result',
  /** Every time on the card, the ones in `in`, `left` and `took` too. 130 is "2 min". */
  time: span,
};

/** 40 is "40 s", 130 is "2 min", 4000 is "1 h 7 min". Rounded: an estimate does not need seconds. */
function span(seconds: number) {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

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
    <span className="lr-swap" data-fit={fit} style={fit && wide !== undefined ? { width: wide } : undefined}>
      {gone && !typing && (
        <Shimmer key={`gone-${now.turn}`} on={gone.shine} className="lr-swap-gone" aria-hidden>
          {gone.value}
        </Shimmer>
      )}
      <Shimmer
        key={now.turn}
        ref={node}
        on={now.shine}
        className="lr-swap-now"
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
      <span className="lr-sr">{text}</span>
      <span aria-hidden style={{ '--lr-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="lr-letter" style={{ '--lr-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

export function LongRun({
  title,
  status,
  phases,
  elapsed,
  left,
  result,
  onOpenResult,
  notify,
  defaultNotify = false,
  onNotify,
  open,
  defaultOpen = false,
  onOpenChange,
  words: ownWords,
  still = false,
}: LongRunProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const [ownNotify, setOwnNotify] = useState(defaultNotify);
  const listId = useId();

  const done = status === 'done';
  const isOpen = open ?? ownOpen;
  const told = notify ?? ownNotify;
  const live = phases.find((phase) => phase.status === 'running');

  // The whole run as one number, for a screen reader: each phase counts by its share.
  const all = phases.reduce((sum, phase) => sum + (phase.weight ?? 1), 0);
  const made = phases.reduce((sum, phase) => {
    const part = phase.status === 'done' ? 1 : phase.status === 'running' ? (phase.progress ?? 0) : 0;
    return sum + part * (phase.weight ?? 1);
  }, 0);

  // The bar is drawn from one number that eases toward the real one. Every piece takes its share of that number,
  // so a piece is always whole before the next one starts, however far apart the readings come.
  const goal = all > 0 ? made / all : 0;
  const [filled, setFilled] = useState(goal);
  const aim = useRef(goal);
  useEffect(() => {
    aim.current = goal;
  });
  const moving = !still && filled !== goal;
  useEffect(() => {
    if (!moving) return;
    if (reducedMotion()) {
      setFilled(aim.current);
      return;
    }
    const timer = window.setInterval(() => {
      setFilled((now) => {
        const gap = aim.current - now;
        return Math.abs(gap) < 0.0005 ? aim.current : now + gap * 0.2;
      });
    }, 40);
    return () => window.clearInterval(timer);
  }, [moving]);
  const drawn = (still ? goal : filled) * all;
  let before = 0;
  const pieces = phases.map((phase) => {
    const weight = phase.weight ?? 1;
    const part = Math.min(1, Math.max(0, (drawn - before) / weight));
    before += weight;
    return { id: phase.id, weight, part };
  });

  // The line under the title: the phase in hand while it runs, what there is now once it is done.
  const now = done ? (result ?? phases.at(-1)?.says.done ?? '') : (live?.says.running ?? '');
  // Under the bar, at the left: where the phase in hand stands. At the right: how long still.
  const stands = live?.detail ?? words.in(words.time(elapsed));
  const ahead = done
    ? ''
    : status === 'slow'
      ? words.slow
      : left === undefined
        ? ''
        : left < 60
          ? words.soon
          : words.left(words.time(left));

  // The key stays for as long as it has something to do: asking to be told, then opening the result.
  const keyOn = !done || Boolean(onOpenResult);
  const root = useRef<HTMLDivElement>(null);
  // With nothing to open at the end, the key folds away. If it held focus, the line takes it.
  useLayoutEffect(() => {
    const node = root.current;
    if (keyOn || !node || document.activeElement !== node.querySelector('.lr-key')) return;
    node.querySelector<HTMLElement>('.lr-now')?.focus({ preventScroll: true });
  }, [keyOn]);

  const toggle = () => {
    const next = !isOpen;
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  const tell = () => {
    const next = !told;
    if (notify === undefined) setOwnNotify(next);
    onNotify?.(next);
  };

  // The same key asks to be told while the run goes and opens the result once it is done. A press that comes just as
  // the run ends was meant for the bell, so it must not open the result.
  const press = usePress(done);

  return (
    <div ref={root} className="lr" data-status={status} data-still={still}>
      <div className="lr-card">
        <CornerGlow on={!done} />
        <div className="lr-head">
          <div className="lr-title">{title}</div>
          <span className="lr-pill">
            <Swap value={done ? words.done : words.running} />
          </span>
        </div>

        {/* The line is one button: a press opens the phases, right under it. Once done, how long it took stands
            at its far end, under the pill. */}
        <div className="lr-now-row">
          <button type="button" className="lr-now" aria-expanded={isOpen} aria-controls={listId} onClick={toggle}>
            <span className="lr-now-text">
              {/* Done, the line may take two lines on a narrow card, so its box no longer eases to the width of one. */}
              <Swap value={now} shine={!done} fit={!done} typed />
            </span>
            <ChevronDown className="lr-chev" data-open={isOpen} />
          </button>
          <span className="lr-total" data-on={done} aria-hidden={!done || undefined}>
            {words.took(words.time(elapsed))}
          </span>
        </div>

        <div className="lr-fold" data-open={isOpen}>
          <div className="lr-fold-in" inert={!isOpen}>
            <ol id={listId} className="lr-phases">
              {phases.map((phase) => (
                <li key={phase.id} className="lr-phase" data-status={phase.status}>
                  <span className="lr-mark" aria-hidden>
                    <span className="lr-mark-wait" />
                    <span className="lr-mark-live">
                      <i />
                    </span>
                    <svg className="lr-mark-check" viewBox="0 0 12 12">
                      <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
                    </svg>
                  </span>
                  <span className="lr-phase-text">{phase.says[phase.status]}</span>
                  {phase.status === 'done' && phase.took !== undefined && (
                    <span className="lr-took">{words.time(phase.took)}</span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* The bar, and what stands under it, are for a run that is still going. Once it is done they fold away. */}
        <div className="lr-fold" data-open={!done}>
          <div className="lr-fold-in" inert={done}>
            <div className="lr-progress">
              <div
                className="lr-bar"
                role="progressbar"
                aria-label={title}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(goal * 100)}
              >
                {pieces.map((piece) => (
                  <span
                    key={piece.id}
                    className="lr-seg"
                    data-full={piece.part >= 0.999}
                    data-live={piece.part > 0 && piece.part < 0.999}
                    style={{ flexGrow: piece.weight }}
                  >
                    <i style={{ width: `${piece.part * 100}%` }} />
                  </span>
                ))}
              </div>
              <div className="lr-legend">
                <span className="lr-stands">{stands}</span>
                <span className="lr-ahead">
                  <Swap value={ahead} />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* One key, in one place. While the run goes it asks to be told. Once it is done the same key turns
            into the way to the result: its words change and it lights up slowly, and nothing jumps. */}
        <div className="lr-fold" data-open={keyOn}>
          <div className="lr-fold-in" inert={!keyOn}>
            <div className="lr-foot">
              <button
                type="button"
                className="lr-key"
                data-lit={done}
                data-held={!done && told}
                aria-pressed={done ? undefined : told}
                onClick={(event) => press(event, done ? () => onOpenResult?.() : tell)}
                onKeyDown={holdOnce}
              >
                <span className="lr-key-icon" data-on={!done} aria-hidden>
                  {told ? <BellRingIcon /> : <BellIcon />}
                </span>
                <Swap value={done ? words.result : told ? words.notified : words.notify} fit />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* It is safe to leave: said on a strip that hangs under the card and belongs to it. Gone once the run is done. */}
      <div className="lr-fold" data-open={!done}>
        <div className="lr-fold-in" inert={done}>
          <p className="lr-leave">{words.leave}</p>
        </div>
      </div>
    </div>
  );
}
