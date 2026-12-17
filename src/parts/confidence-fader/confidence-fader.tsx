'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import './confidence-fader.css';

export interface ConfidenceDecision {
  id: string | number;
  /** How sure the agent was, from 0 to 100. */
  confidence: number;
  /** True when a person later found the agent's call was wrong. */
  wrong?: boolean;
}

export interface ConfidenceFaderProps {
  title: string;
  /** Grey words at the right of the title: "Last 200 refunds". */
  note?: string;
  /** Past decisions, drawn as dots by how sure the agent was. */
  decisions: ConfidenceDecision[];
  /** The agent acts alone when it is at least this sure, in whole percent. */
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** True while something other than the pointer moves the value quickly, so the dots follow at once. */
  moving?: boolean;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  alone: 'On its own',
  you: 'To you',
  wrong: 'Would be wrong',
  slider: 'Act alone when at least this sure',
  valueText: (value: number, alone: number, you: number, wrong: number) =>
    `${value}% sure or more. ${alone} on its own, ${you} to you, ${wrong} would be wrong.`,
  tag: (value: number) => `${value}%`,
  /** The numbers under the fader. */
  mark: (value: number): ReactNode => <>{value}%</>,
};

/** Rows of dots stack this far apart, in px. */
const PITCH = 7;
/** The first moment of a drag eases the cap to the pointer; after that it sits under it. */
const CATCH_MS = 110;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A number that rolls like a counter: each digit turns through the ones between. */
function Count({ value }: { value: number }) {
  const digits = [...String(value)];
  return (
    <span className="cf-count">
      <span className="cf-sr">{value}</span>
      <span className="cf-digits" aria-hidden>
        {digits.map((digit, index) => (
          // Keyed from the right, so a digit keeps its place while the number in front of it grows.
          <span key={digits.length - index} className="cf-digit">
            <span className="cf-strip" style={{ '--cf-d': Number(digit) } as CSSProperties}>
              {'0123456789'.split('').map((n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Sets how sure an agent must be before it acts alone. Past decisions stand above the fader as dots, one column for
 * each percent: white ones it would take on its own, amber ones it would send to a person. A call that turned out
 * wrong is an amber ring where a person would catch it, and red where it would slip through. Drag the cap and every
 * dot answers at once.
 */
export function ConfidenceFader({
  title,
  note,
  decisions,
  value,
  onChange,
  min = 50,
  max = 100,
  moving = false,
  words: ownWords,
  still = false,
}: ConfidenceFaderProps) {
  const words = { ...WORDS, ...ownWords };
  const span = max - min;
  const [dragging, setDragging] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [catching, setCatching] = useState(false);
  const scale = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; touch: boolean; moved: boolean } | null>(null);
  const catchTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(catchTimer.current), []);

  const { dots, rows } = useMemo(() => {
    const height: number[] = Array(span).fill(0);
    const placed = decisions.map((decision) => {
      const col = Math.max(0, Math.min(Math.floor(decision.confidence) - min, span - 1));
      const row = height[col]!++;
      return { ...decision, col, row };
    });
    return { dots: placed, rows: Math.max(...height, 1) };
  }, [decisions, min, span]);

  const alone = decisions.filter((decision) => decision.confidence >= value);
  const wrong = alone.filter((decision) => decision.wrong).length;
  const you = decisions.length - alone.length;
  const at = (value - min) / span;

  const choose = (next: number) => {
    const clamped = Math.max(min, Math.min(Math.round(next), max));
    if (clamped !== value) onChange(clamped);
  };

  const valueAt = (event: PointerEvent) => {
    const box = scale.current?.getBoundingClientRect();
    if (!box) return value;
    return min + Math.max(0, Math.min((event.clientX - box.left) / box.width, 1)) * span;
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const touch = event.pointerType === 'touch';
    grab.current = { x: event.clientX, y: event.clientY, touch, moved: false };
    // A finger may be starting to scroll the page: it sets the value only once it moves along the fader or lifts.
    if (touch) return;
    setPressed(true);
    choose(valueAt(event));
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (!hand) return;
    const across = Math.abs(event.clientX - hand.x);
    const down = Math.abs(event.clientY - hand.y);
    if (!hand.moved && hand.touch && down >= 3 && down > across) {
      grab.current = null;
      return;
    }
    if (!hand.moved && across < 3) return;
    if (!hand.moved && !reducedMotion()) {
      setCatching(true);
      window.clearTimeout(catchTimer.current);
      catchTimer.current = window.setTimeout(() => setCatching(false), CATCH_MS);
    }
    hand.moved = true;
    setPressed(true);
    setDragging(true);
    choose(valueAt(event));
  };

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (!hand) return;
    grab.current = null;
    if (hand.touch && !hand.moved && event.type === 'pointerup') choose(valueAt(event));
    window.clearTimeout(catchTimer.current);
    setCatching(false);
    setPressed(false);
    setDragging(false);
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const by: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 5,
      PageDown: -5,
      Home: min - value,
      End: max - value,
    };
    const move = by[event.key];
    if (move === undefined) return;
    event.preventDefault();
    choose(value + move);
  };

  const ticks = Array.from({ length: span / 2 + 1 }, (_, index) => min + index * 2);
  const marks = ticks.filter((tick) => (tick - min) % 10 === 0);

  return (
    <div
      className="cf"
      data-still={still}
      data-live={dragging || moving}
      data-catching={catching}
      style={{ '--cf-at': at, '--cf-span': span } as CSSProperties}
    >
      <div className="cf-head">
        <div className="cf-title">{title}</div>
        {note && <div className="cf-note">{note}</div>}
      </div>

      <div className="cf-plot" style={{ height: rows * PITCH + 30 }} aria-hidden>
        <div className="cf-scale">
          {dots.map((dot) => (
            <i
              key={dot.id}
              className="cf-dot"
              data-side={dot.confidence >= value ? 'alone' : 'you'}
              data-wrong={dot.wrong ?? false}
              style={{ '--cf-col': dot.col, '--cf-row': dot.row } as CSSProperties}
            />
          ))}
          <div className="cf-carrier">
            <div className="cf-line">
              <span className="cf-tag">{words.tag(value)}</span>
            </div>
          </div>
        </div>
      </div>

      <div
        className="cf-fader"
        role="slider"
        tabIndex={0}
        aria-label={words.slider}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={words.valueText(value, alone.length, you, wrong)}
        data-held={pressed}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        <div ref={scale} className="cf-scale">
          <div className="cf-slot">
            <i className="cf-fill" data-side="you" />
            <i className="cf-fill" data-side="alone" />
          </div>
          <div className="cf-ticks" aria-hidden>
            {ticks.map((tick) => (
              <i key={tick} data-major={(tick - min) % 10 === 0} data-lit={tick >= value} />
            ))}
          </div>
          <div className="cf-carrier">
            <div className="cf-cap">
              <i className="cf-index" />
            </div>
          </div>
        </div>
        <div className="cf-marks" aria-hidden>
          {marks.map((mark) => (
            <span key={mark} style={{ '--cf-m': (mark - min) / span } as CSSProperties}>
              {words.mark(mark)}
            </span>
          ))}
        </div>
      </div>

      <div className="cf-stats">
        <div className="cf-stat" data-kind="alone">
          <span className="cf-label">
            <i aria-hidden />
            {words.alone}
          </span>
          <Count value={alone.length} />
        </div>
        <div className="cf-stat" data-kind="you">
          <span className="cf-label">
            <i aria-hidden />
            {words.you}
          </span>
          <Count value={you} />
        </div>
        <div className="cf-stat" data-kind="wrong" data-none={wrong === 0}>
          <span className="cf-label">
            <i aria-hidden />
            {words.wrong}
          </span>
          <Count value={wrong} />
        </div>
      </div>
    </div>
  );
}
