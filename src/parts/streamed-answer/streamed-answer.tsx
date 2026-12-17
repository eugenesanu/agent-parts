'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { ArrowDown } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './streamed-answer.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Status = 'streaming' | 'done' | 'stopped' | 'failed';

export interface StreamedAnswerProps {
  /** Everything that has arrived so far, as markdown. Give it again each time more arrives. */
  text: string;
  status: Status;
  /**
   * Give it to offer "Continue" under an answer that was stopped. Return the request and the key takes no other press
   * until it has settled. So does onRetry.
   */
  onContinue?: () => void | Promise<unknown>;
  /** Give it to offer "Try again" under an answer whose connection dropped. */
  onRetry?: () => void | Promise<unknown>;
  /** Called once the last word that arrived is on screen. Keep your Stop button up until then. */
  onSettled?: () => void;
  /** The words under an answer that did not finish, and on the buttons. */
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

export interface FollowScrollProps {
  children: ReactNode;
  className?: string;
  /** What the area is, for a screen reader. Without it, `words.label`. */
  label?: string;
  words?: Partial<typeof WORDS>;
  still?: boolean;
}

const WORDS = {
  stopped: 'Stopped here.',
  continue: 'Continue',
  failed: 'The connection dropped.',
  retry: 'Try again',
  latest: 'Jump to latest',
  /** What a FollowScroll area is, for a screen reader. */
  label: 'Conversation',
};

/** Words a second at the least, so the last words of a burst do not crawl. */
const SLOWEST = 9;
/** And at the most, however much is waiting. */
const FASTEST = 90;
/** What has arrived and is not shown yet is spread over about this long, in seconds. */
const SPREAD = 0.6;
/** How often the next words are let out, in ms. */
const TICK = 40;
/** How close to the end still counts as being at the end, in px. */
const NEAR = 28;

/**
 * The text as whole words, each with the space after it.
 * While more is coming, the last word may still be growing: it waits until a space follows it.
 */
function unitsOf(text: string, open: boolean) {
  const units = text.match(/\S+\s*/g) ?? [];
  if (open && units.length > 0 && !/\s$/.test(text)) units.pop();
  return units;
}

interface Run {
  kind: 'plain' | 'bold' | 'code';
  words: string[];
}

interface Block {
  kind: 'p' | 'ul' | 'ol';
  /** A paragraph has one item. A list has one for each row. */
  items: Run[][];
  /** The text it was read from: a block whose text has not changed is not drawn again. */
  src: string;
}

/**
 * One line as runs of plain, bold and code. The marks are never drawn.
 * A mark that is not closed yet counts from where it opens, so bold is bold from its first word.
 */
function runsOf(text: string) {
  const runs: Run[] = [];
  let kind: Run['kind'] = 'plain';
  let buffer = '';
  const flush = () => {
    if (buffer) runs.push({ kind, words: buffer.match(/\s*\S+\s*/g) ?? [buffer] });
    buffer = '';
  };
  for (let at = 0; at < text.length; at += 1) {
    if (kind !== 'code' && text.startsWith('**', at)) {
      flush();
      kind = kind === 'bold' ? 'plain' : 'bold';
      at += 1;
    } else if (text[at] === '`') {
      flush();
      kind = kind === 'code' ? 'plain' : 'code';
    } else {
      buffer += text[at];
    }
  }
  flush();
  return runs;
}

/** The text as paragraphs and lists. A list row exists from its mark on, before its first word. */
function blocksOf(text: string) {
  const blocks: Block[] = [];
  let lines: string[] = [];
  const flush = () => {
    if (lines.length > 0) {
      const src = lines.join(' ');
      blocks.push({ kind: 'p', items: [runsOf(src)], src });
    }
    lines = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const bullet = /^[-*](?:\s+(.*))?$/.exec(line);
    const numbered = bullet ? null : /^\d+\.(?:\s+(.*))?$/.exec(line);
    const row = bullet ?? numbered;
    if (!row) {
      lines.push(line);
      continue;
    }
    flush();
    const kind = bullet ? 'ul' : 'ol';
    const src = row[1] ?? '';
    const item = runsOf(src);
    const last = blocks.at(-1);
    if (last && last.kind === kind) {
      last.items.push(item);
      last.src += `\n${src}`;
    } else blocks.push({ kind, items: [item], src });
  }
  flush();
  return blocks;
}

/** Each word is its own piece, so a word that arrives fades in and the ones before it stay as they are. */
function Runs({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map((run, index) => {
        const words = run.words.map((word, at) => (
          <span key={at} className="st-word">
            {word}
          </span>
        ));
        if (run.kind === 'bold') return <strong key={index}>{words}</strong>;
        if (run.kind === 'code') {
          return (
            <code key={index} className="st-code">
              {words}
            </code>
          );
        }
        return <span key={index}>{words}</span>;
      })}
    </>
  );
}

/** One paragraph or list. While the answer grows, only the block whose text changed is drawn again. */
const BlockView = memo(
  function BlockView({ block }: { block: Block }) {
    if (block.kind === 'p') {
      return (
        <p>
          <Runs runs={block.items[0]!} />
        </p>
      );
    }
    const List = block.kind;
    return (
      <List>
        {block.items.map((item, at) => (
          <li key={at}>
            <Runs runs={item} />
          </li>
        ))}
      </List>
    );
  },
  (before, after) => before.block.src === after.block.src && before.block.kind === after.block.kind,
);

export function StreamedAnswer({
  text,
  status,
  onContinue,
  onRetry,
  onSettled,
  words: ownWords,
  still = false,
}: StreamedAnswerProps) {
  const words = { ...WORDS, ...ownWords };
  const units = useMemo(() => unitsOf(text, status === 'streaming'), [text, status]);
  const total = units.length;
  // What is there at the start is drawn at once. Only what arrives later is let out at a pace.
  const [shown, setShown] = useState(total);
  const mark = useRef({ shown: total, total });
  // A new answer in the same place, not more of the last one, starts over as if the part were new.
  const [base, setBase] = useState(text);
  if (text !== base) {
    if (!text.startsWith(base)) setShown(total);
    setBase(text);
  }
  // Before paint, so the pace never reads a count from before a new answer.
  useLayoutEffect(() => {
    mark.current.total = total;
    mark.current.shown = shown;
  });

  // A stopped answer stays where it stood. Anything else runs until every word that arrived is out.
  const held = still || status === 'stopped';
  const paced = !held && (status === 'streaming' || shown < total);

  useEffect(() => {
    if (!paced) return;
    let credit = 0;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const passed = Math.min(0.2, (now - last) / 1000);
      last = now;
      const all = mark.current.total;
      const from = Math.min(mark.current.shown, all);
      const waiting = all - from;
      if (waiting <= 0) {
        credit = 0;
        return;
      }
      // Nobody is watching a hidden page: there, everything that arrived goes out at once.
      let step = waiting;
      if (!document.hidden) {
        credit += Math.min(FASTEST, Math.max(SLOWEST, waiting / SPREAD)) * passed;
        step = Math.min(waiting, Math.floor(credit));
        credit -= step;
      }
      if (step <= 0) return;
      mark.current.shown = from + step;
      setShown(from + step);
    }, TICK);
    return () => window.clearInterval(timer);
  }, [paced]);

  const visible = still ? total : Math.min(shown, total);
  const blocks = useMemo(() => blocksOf(units.slice(0, visible).join('')), [units, visible]);
  const live = status === 'streaming' || (status !== 'stopped' && visible < total);

  // The server may be done a moment before the last words are out. The caller hears when they are.
  const settled = useRef(onSettled);
  useEffect(() => {
    settled.current = onSettled;
  });
  useEffect(() => {
    if (!live) settled.current?.();
  }, [live]);

  // How it ended, if it did not finish. The words stay drawn while the line folds away again.
  const end = status === 'stopped' ? 'stopped' : status === 'failed' && visible >= total ? 'failed' : null;
  const [lastEnd, setLastEnd] = useState(end);
  if (end && end !== lastEnd) setLastEnd(end);
  const foot = end ?? lastEnd;
  const act = foot === 'stopped' ? onContinue : onRetry;

  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // The key folds away once the answer runs again, so a keyboard press hands focus to the answer.
  const refocus = useRef(false);
  // A second press, or the tail of a double click, would ask for the rest of the answer twice.
  const press = usePress(end);
  const onPress = (event: MouseEvent<HTMLButtonElement>) =>
    press(event, () => {
      if (document.activeElement === event.currentTarget) refocus.current = true;
      return act?.();
    });

  useEffect(() => {
    if (end || !refocus.current) return;
    refocus.current = false;
    const at = document.activeElement;
    if (!at || at === document.body || root.current?.contains(at)) body.current?.focus({ preventScroll: true });
  }, [end]);

  return (
    <div ref={root} className="st" data-status={status} data-still={still}>
      {/* Read out once, when the answer is complete, not word by word. */}
      <div ref={body} className="st-body" aria-live="polite" aria-busy={live} tabIndex={-1}>
        {blocks.map((block, index) => (
          <BlockView key={index} block={block} />
        ))}
      </div>

      <div className="st-fold" data-open={Boolean(end)}>
        <div className="st-fold-in" inert={!end}>
          <div className="st-foot">
            <span>{foot === 'stopped' ? words.stopped : words.failed}</span>
            {act && (
              <button type="button" className="st-key" onClick={onPress} onKeyDown={holdOnce}>
                {foot === 'stopped' ? words.continue : words.retry}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The scrolling area of a chat. It follows the text while the reader is at the end,
 * lets go the moment they scroll up, and offers one way back.
 */
export function FollowScroll({
  children,
  className,
  label: ownLabel,
  words: ownWords,
  still = false,
}: FollowScrollProps) {
  const words = { ...WORDS, ...ownWords };
  const label = ownLabel ?? words.label;
  const view = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  // Text that is there when the box opens is met at its end, with no scroll to watch.
  const opened = useRef(false);
  // True once the reader has left the end and there is text below.
  const [away, setAway] = useState(false);
  // Whether there is text out of sight above and below, for the soft edges.
  const [edge, setEdge] = useState({ top: false, end: false });

  /** Reads where the view stands, and returns how much is below it. */
  const read = useCallback(() => {
    const element = view.current;
    if (!element) return 0;
    const below = element.scrollHeight - element.clientHeight - element.scrollTop;
    const next = { top: element.scrollTop > 1, end: below > 1 };
    setEdge((old) => (old.top === next.top && old.end === next.end ? old : next));
    return below;
  }, []);

  const toEnd = useCallback(() => {
    const element = view.current;
    if (!element) return;
    const calm = still || reducedMotion() || !opened.current;
    opened.current = true;
    element.scrollTo({ top: element.scrollHeight, behavior: calm ? 'auto' : 'smooth' });
    // Remembered here too, so a move up right after this one is still seen as a move up.
    lastTop.current = element.scrollTop;
  }, [still]);

  // More text, or less room: follow if the reader is at the end, and leave the view alone if not.
  useEffect(() => {
    const watch = new ResizeObserver(() => {
      if (following.current) toEnd();
      const below = read();
      setAway(!following.current && below > NEAR);
    });
    if (inner.current) watch.observe(inner.current);
    if (view.current) watch.observe(view.current);
    return () => watch.disconnect();
  }, [read, toEnd]);

  const onScroll = () => {
    const element = view.current;
    if (!element) return;
    const below = read();
    // Following only ever moves the view down. A move up is the reader's.
    if (below <= NEAR) following.current = true;
    else if (element.scrollTop < lastTop.current - 1) following.current = false;
    lastTop.current = element.scrollTop;
    setAway(!following.current && below > NEAR);
  };

  const jump = (event: MouseEvent<HTMLButtonElement>) => {
    // The key leaves as soon as it has worked, so focus goes to the area it scrolled.
    if (document.activeElement === event.currentTarget) view.current?.focus({ preventScroll: true });
    following.current = true;
    setAway(false);
    toEnd();
  };

  return (
    <div className={className ? `st-follow ${className}` : 'st-follow'} data-still={still}>
      <div
        ref={view}
        className="st-view"
        data-top={edge.top}
        data-end={edge.end}
        role="group"
        aria-label={label}
        tabIndex={0}
        onScroll={onScroll}
      >
        <div ref={inner} className="st-view-in">
          {children}
        </div>
      </div>
      <button type="button" className="st-jump" data-on={away} inert={!away} onClick={jump}>
        <ArrowDown />
        {words.latest}
      </button>
    </div>
  );
}
