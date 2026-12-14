'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

import { Button, holdOnce, Loader, Shimmer, usePress, type LoaderProps } from '@/parts/kit/ui';

import './loader.css';

/** Working while the light runs; then it is done, or it failed. */
export type LoaderStatus = 'working' | 'done' | 'failed';

export interface LoaderRowProps extends Pick<LoaderProps, 'tone' | 'lights' | 'size'> {
  /** The icon of the thing being worked on: a tool, a file, a person. */
  icon: ReactNode;
  /** Its name: "CRM". */
  name: string;
  status: LoaderStatus;
  /** What came of it, once it is done: "Read only, 3,410 deals". */
  result?: string;
  /** Why it failed, in one sentence: "The sign-in window was closed." */
  error?: string;
  /** Give it to offer one more try on a failed row. Return the request and the key takes no other press until it has settled. */
  onRetry?: () => unknown;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** The words on the row and for screen readers. */
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  working: 'Connecting',
  done: 'Connected',
  failed: 'Could not connect',
  retry: 'Try again',
};

/**
 * One thing the agent is busy with: its icon on a tile, its name, and where it stands. While it works a light runs round
 * the tile and another crosses the words. Both stop together, and what came of it takes the words' place.
 */
export function LoaderRow({
  icon,
  name,
  status,
  result,
  error,
  onRetry,
  tone = 'colour',
  lights = 1,
  size = 'medium',
  still = false,
  words: ownWords,
}: LoaderRowProps) {
  const words = { ...WORDS, ...ownWords };
  // Words that were there on arrival stand; words that take another's place rise in.
  const [first] = useState(status);
  const [moved, setMoved] = useState(false);
  if (!moved && status !== first) setMoved(true);

  const root = useRef<HTMLDivElement>(null);
  // Try again leaves once it has worked, so the keyboard that pressed it goes on from the row.
  const refocus = useRef(false);
  const press = usePress(status);
  const retry = (event: MouseEvent<HTMLButtonElement>) =>
    press(event, () => {
      if (document.activeElement === event.currentTarget) refocus.current = true;
      return onRetry?.();
    });
  const failed = status === 'failed';
  useEffect(() => {
    if (failed || !refocus.current) return;
    refocus.current = false;
    const at = document.activeElement;
    if (!at || at === document.body) root.current?.focus({ preventScroll: true });
  }, [failed]);

  const line = { working: words.working, done: result ?? words.done, failed: error ?? words.failed }[status];
  const said = { working: words.working, done: words.done, failed: words.failed }[status];

  return (
    <div ref={root} className="ld" data-status={status} data-size={size} data-still={still} tabIndex={-1}>
      <span className="ld-tile" aria-hidden>
        {icon}
        <Loader on={status === 'working'} tone={tone} lights={lights} size={size} />
      </span>
      <div className="ld-words">
        <span className="ld-name">{name}</span>
        <Shimmer key={status} on={status === 'working'} className="ld-line" data-fresh={moved} aria-hidden>
          {line}
        </Shimmer>
        <span className="kit-sr" role="status">
          {`${name}: ${said}${line === said ? '' : `. ${line}`}`}
        </span>
      </div>
      {failed && onRetry && (
        <Button
          size="small"
          className="ld-retry"
          aria-label={`${words.retry}: ${name}`}
          onClick={retry}
          onKeyDown={holdOnce}
        >
          {words.retry}
        </Button>
      )}
    </div>
  );
}
