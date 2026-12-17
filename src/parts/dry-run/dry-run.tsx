'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './dry-run.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Phase = 'rehearsing' | 'ready' | 'running' | 'done' | 'cancelled';

export interface Sample {
  id: string;
  name: string;
  before: string;
  after: string;
}

export interface DryRunProps {
  /** Without it, `words.title`. */
  title?: string;
  /** What the agent was asked to do: "Archive tickets older than 90 days". */
  action: string;
  phase: Phase;
  /** How many records would change. */
  count: number;
  /** How many have changed so far, while it runs for real and once it is done. */
  progress?: number;
  /** The words under the number in each phase. */
  lines: { rehearsing: string; ready: string; running: string; done: string };
  /** Two real records, before and after. Two are enough to see what "change" means here. */
  samples: Sample[];
  /** What stands under the samples: "and 1,199 more". */
  more?: string;
  /** What the run would leave alone and why, said before the run. */
  caution?: string;
  /** The same, said after the run. */
  aftermath?: string;
  /** Return the request and the keys take no second press until it has settled. */
  onRun?: () => void | Promise<unknown>;
  onCancel?: () => void | Promise<unknown>;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  title: 'Dry run',
  /** The app knows the locale: hand in its own way of writing a count. */
  number: (count: number) => count.toLocaleString('en-US'),
  rehearsing: 'Rehearsing',
  ready: 'Nothing changed yet',
  running: 'Running for real',
  done: 'Done',
  cancelled: 'Cancelled',
  run: 'Run for real',
  cancel: 'Cancel',
  untouched: 'Nothing was changed.',
};

/**
 * Swaps one piece of text for the next: the old one leaves upward as the new one rises in,
 * and the box eases to the new width so nothing beside it jumps.
 * With `typed` the new words type in, one letter after the other, and the old ones go at once: an agent's status line.
 * Nothing stands beside a status line, so it wraps when it is long instead of easing to a width.
 */
function Swap({ value, shine = false, typed = false }: { value: string; shine?: boolean; typed?: boolean }) {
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
    if (!element || typed) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [now.turn, typed]);

  const typing = typed && now.turn > 0;

  return (
    <span className="dr-swap" data-wraps={typed} style={wide !== undefined && !typed ? { width: wide } : undefined}>
      {gone !== null && !typing && (
        <span key={`gone-${now.turn}`} className="dr-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <Shimmer
        key={now.turn}
        ref={node}
        on={now.shine}
        className="dr-swap-now"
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
      <span className="dr-sr">{text}</span>
      <span aria-hidden style={{ '--dr-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="dr-letter" style={{ '--dr-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

/** A number that counts to its new value instead of jumping there: fast at first, slow at the end. */
function Ticker({
  value,
  from,
  still,
  number,
}: {
  value: number;
  from: number;
  still: boolean;
  number: (count: number) => string;
}) {
  const [shown, setShown] = useState(still ? value : from);
  const at = useRef(shown);

  useEffect(() => {
    const start = at.current;
    const change = value - start;
    if (!change) return;
    const calm = still || reducedMotion();
    if (calm) {
      at.current = value;
      setShown(value);
      return;
    }
    const lasts = Math.min(1400, Math.max(280, Math.abs(change) * 3));
    const began = Date.now();
    const timer = window.setInterval(() => {
      const part = Math.min(1, (Date.now() - began) / lasts);
      const next = Math.round(start + change * (1 - (1 - part) ** 4));
      at.current = next;
      setShown(next);
      if (part === 1) window.clearInterval(timer);
    }, 32);
    return () => window.clearInterval(timer);
  }, [value, still]);

  return <>{number(shown)}</>;
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="dr-fold" data-open={open}>
      <div className="dr-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

export function DryRun({
  title: ownTitle,
  action,
  phase,
  count,
  progress = 0,
  lines,
  samples,
  more,
  caution,
  aftermath,
  onRun,
  onCancel,
  words: ownWords,
  still = false,
}: DryRunProps) {
  const words = { ...WORDS, ...ownWords };
  const title = ownTitle ?? words.title;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);

  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Run and Cancel fold away once pressed, so the keyboard goes to the line that says what happens now.
  const refocus = useRef(false);
  useEffect(() => {
    const want = refocus.current;
    refocus.current = false;
    const at = document.activeElement;
    if (want && phase !== 'ready' && (!at || at === document.body || root.current?.contains(at))) {
      pill.current?.focus({ preventScroll: true });
    }
  }, [phase]);
  // Run and Cancel stand for this phase only: the second click of a double click, or a press while the app answers,
  // never runs or cancels twice.
  const press = usePress(phase);
  const answer = (event: { detail: number }, then?: () => unknown) =>
    press(event, () => {
      refocus.current = Boolean(root.current?.contains(document.activeElement));
      return then?.();
    });

  // While the agent rehearses, the records are a skeleton. It is there from the moment the number starts to count.
  const loading = phase === 'rehearsing';

  // One number does both jobs: first how many would change, then how many have.
  const real = phase === 'running' || phase === 'done';
  const figure = real ? progress : count;
  // It counts up from nothing while the agent rehearses, and again once the run is real.
  const from = mounted.current || phase === 'rehearsing' || phase === 'running' ? 0 : figure;
  const line = phase === 'cancelled' ? lines.ready : lines[phase];
  const note = phase === 'done' ? aftermath : caution;
  const ratio = count ? Math.min(1, progress / count) : 0;

  return (
    <div ref={root} className="dr" data-phase={phase} data-still={still} onKeyDown={holdOnce}>
      <CornerGlow on={loading || phase === 'running'} />
      <div className="dr-head">
        <div className="dr-title">{title}</div>
        <span ref={pill} className="dr-pill" role="status" tabIndex={-1}>
          <Swap value={words[phase]} />
        </span>
      </div>
      <div className="dr-action">{action}</div>

      <Fold open={phase !== 'cancelled'}>
        <div className="dr-figure">
          <div className="dr-number">
            <Ticker key={real ? 'real' : 'dry'} value={figure} from={from} still={still} number={words.number} />
          </div>
          <div className="dr-line">
            <Swap value={line} shine={phase === 'rehearsing'} typed />
          </div>
        </div>
      </Fold>

      <Fold open={phase === 'running'}>
        <div
          className="dr-bar"
          role="progressbar"
          aria-label={action}
          aria-valuemin={0}
          aria-valuemax={count}
          aria-valuenow={progress}
        >
          <span style={{ transform: `scaleX(${ratio})` }} />
        </div>
      </Fold>

      <Fold open={loading || phase === 'ready' || phase === 'running'}>
        {/* The skeleton and the records share one cell, so the box keeps its size when one gives way to the other. */}
        <div className="dr-sample" data-state={loading ? 'loading' : 'ready'}>
          <div className="dr-skel" aria-hidden>
            {samples.map((sample, index) => (
              <div key={sample.id} className="dr-skel-row">
                <span className="dr-bone" style={{ width: index % 2 ? '38%' : '46%' }} />
                <span className="dr-skel-space" />
                <span className="dr-bone" style={{ width: index % 2 ? 50 : 42 }} />
                <span className="dr-bone" style={{ width: 56 }} />
              </div>
            ))}
            {more && (
              <div className="dr-skel-row">
                <span className="dr-bone" style={{ width: 96 }} />
              </div>
            )}
          </div>
          <ul className="dr-list" aria-busy={loading}>
            {samples.map((sample) => (
              <li key={sample.id} className="dr-item">
                <span className="dr-name">{sample.name}</span>
                <span className="dr-before">{sample.before}</span>
                <ArrowRight className="dr-arrow" />
                <span className="dr-after">{sample.after}</span>
              </li>
            ))}
            {more && <li className="dr-item dr-more">{more}</li>}
          </ul>
        </div>
      </Fold>

      <Fold open={Boolean(note) && phase !== 'rehearsing' && phase !== 'cancelled'}>
        <div className="dr-note" data-tone={phase === 'done' ? 'quiet' : 'amber'}>
          <span key={phase === 'done' ? 'after' : 'before'} className="dr-note-text">
            {note ?? caution}
          </span>
        </div>
      </Fold>

      <Fold open={phase === 'ready'}>
        <div className="dr-actions">
          <button type="button" className="dr-btn" onClick={(event) => answer(event, onRun)}>
            {words.run}
          </button>
          <button type="button" className="dr-btn" onClick={(event) => answer(event, onCancel)}>
            {words.cancel}
          </button>
        </div>
      </Fold>

      <Fold open={phase === 'cancelled'}>
        <div className="dr-untouched">{words.untouched}</div>
      </Fold>
    </div>
  );
}
