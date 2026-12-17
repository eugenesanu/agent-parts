'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { ChevronDown } from 'lucide-react';

import { WrenchIcon } from '@/parts/kit/icons';
import { holdOnce, Loader, Shimmer, usePress } from '@/parts/kit/ui';

import './tool-call.css';

export type Status = 'running' | 'done' | 'failed';

export interface Field {
  label: string;
  value: string;
}

export interface ToolCallProps {
  status: Status;
  /** The sentence for each state, each in its own tense: "Checking stock", "Checked stock", "Could not check stock". */
  says: Record<Status, string>;
  /** The tool's own mark, drawn at 14px. */
  icon?: ReactNode;
  /** The one thing that came back, in a few words: "All in stock". */
  detail?: string;
  /** Why it failed, in one plain sentence. */
  reason?: string;
  /** What the agent sent to the tool. */
  sent?: Field[];
  /** What the tool sent back. */
  got?: Field[];
  /** The tool's real name, for the people who build with it: "inventory.check". */
  tool?: string;
  /** Seconds it took. */
  took?: number;
  /** Whether the row is open. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Give it to offer one more try on a failed call. Return the request and the key takes no other press until it has
   * settled.
   */
  onRetry?: () => void | Promise<unknown>;
  /** The words on the open row and on the button. */
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  sent: 'Sent',
  got: 'Got back',
  retry: 'Try again',
  /** How long it took, at the far end of what came back. */
  took: (seconds: number) => `${seconds}s`,
};

export interface ToolCallsProps {
  /** The calls so far, oldest first. Each takes its turn on the one line, and is a row of its own once the line is open. */
  calls: (ToolCallProps & { id: string })[];
  /** The agent needs no more tools: the line sums up what it used. A failed call keeps the line until it has worked. */
  done: boolean;
  /** Whether the rows are open. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * The line's own words, while the rows are open and once the agent is done. `row` gives every call's words, and a
   * call's own words win over it.
   */
  words?: Partial<typeof ALL_WORDS> & { row?: Partial<typeof WORDS> };
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const ALL_WORDS = {
  using: 'Using tools',
  used: (count: number) => (count === 1 ? 'Used 1 tool' : `Used ${count} tools`),
  retry: WORDS.retry,
};

/** Each sentence on the shared line stays this long at least, so a quick tool can still be read. */
const READ_MS = 700;

/**
 * An agent's status line: new words type in, one letter after the other, and the old ones go at once. The box eases to
 * the new width, so what stands after it glides instead of jumping.
 */
function Swap({ value, shine = false }: { value: string; shine?: boolean }) {
  const [now, setNow] = useState({ value, shine, turn: 0 });
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setNow({ value, shine, turn: now.turn + 1 });
  } else if (shine !== now.shine) {
    setNow({ ...now, shine });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [now.turn]);

  const typing = now.turn > 0;

  return (
    <span className="tc-swap" style={wide !== undefined ? { width: wide } : undefined}>
      <Shimmer key={now.turn} ref={node} on={now.shine} className="tc-swap-now" data-typed={typing}>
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
      <span className="tc-sr">{text}</span>
      <span aria-hidden style={{ '--tc-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="tc-letter" style={{ '--tc-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

/** One half of the open row: its name, a small note at the far end, and the values under it. */
function Half({
  name,
  side,
  mono = false,
  fields,
}: {
  name: string;
  side?: string | undefined;
  mono?: boolean;
  fields: Field[];
}) {
  return (
    <div className="tc-half">
      <div className="tc-half-head">
        <span>{name}</span>
        {side && (
          <span className="tc-half-side" data-mono={mono}>
            {side}
          </span>
        )}
      </div>
      <dl className="tc-fields">
        {fields.map((field) => (
          <div key={field.label} className="tc-field">
            <dt>{field.label}</dt>
            <dd>{field.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

interface RowProps {
  status: Status;
  /** The sentence on the line. */
  say: string;
  icon: ReactNode;
  /** Whose icon it is: a new one fades in on the same tile. */
  mark?: string;
  detail?: string | undefined;
  reason?: string | undefined;
  opens: boolean;
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  onRetry?: (() => void | Promise<unknown>) | undefined;
  retryWord: string;
  /** The line of several calls: its result is never put under the words, so the line keeps its height. */
  shared?: boolean;
  still: boolean;
  /** What folds open under the line. */
  children: ReactNode;
}

/** The line with its tile, and what folds open under it: one call's values, or the rows of several calls. */
function Row({
  status,
  say,
  icon,
  mark,
  detail,
  reason,
  opens,
  isOpen,
  onToggle,
  onRetry,
  retryWord,
  shared = false,
  still,
  children,
}: RowProps) {
  const foldId = useId();
  const running = status === 'running';
  const done = status === 'done';
  const failed = status === 'failed';

  // Try again leaves once pressed and the row grows into its place, so the second click of a double click lands on the
  // row, or on the next call's row: the row has a guard of its own, and it does not open on that click.
  const flip = usePress();
  const toggle = (event: MouseEvent<HTMLButtonElement>) => flip(event, () => onToggle(!isOpen));

  const root = useRef<HTMLDivElement>(null);
  // Try again leaves once it has worked, so a keyboard press hands focus to the line.
  const refocus = useRef(false);
  const press = usePress(status);
  const retry = (event: MouseEvent<HTMLButtonElement>) =>
    press(event, () => {
      if (document.activeElement === event.currentTarget) refocus.current = true;
      return onRetry?.();
    });

  useEffect(() => {
    if (failed || !refocus.current) return;
    refocus.current = false;
    const node = root.current;
    const at = document.activeElement;
    if (at && at !== document.body && !node?.contains(at)) return;
    const line = node?.querySelector<HTMLButtonElement>('.tc-line');
    (line && !line.disabled ? line : node?.querySelector<HTMLElement>('.tc-sr[role="status"]'))?.focus({
      preventScroll: true,
    });
  }, [failed]);

  return (
    <div ref={root} className="tc" data-status={status} data-shared={shared} data-still={still} onKeyDown={holdOnce}>
      {/* Said when it starts and again when it ends, with what came back or why it failed. */}
      <span className="tc-sr" role="status" tabIndex={-1}>
        {say}
        {done && detail ? `. ${detail}` : ''}
        {failed && reason ? `. ${reason}` : ''}
      </span>

      <div className="tc-grid">
        <button
          type="button"
          className="tc-line"
          aria-expanded={isOpen}
          aria-controls={foldId}
          disabled={!opens}
          onClick={toggle}
        >
          <span className="tc-tile" aria-hidden>
            <span key={mark} className="tc-mark">
              {icon}
            </span>
            <Loader on={running} size="small" />
          </span>
          <span className="tc-head">
            <span className="tc-text">
              <Swap value={say} shine={running} />
            </span>
            <ChevronDown className="tc-chev" data-on={opens} data-open={isOpen} />
          </span>
          <span className="tc-detail" data-on={done && Boolean(detail)}>
            <span className="tc-detail-in">{detail}</span>
          </span>
        </button>

        {failed && onRetry && (
          <button type="button" className="tc-retry" onClick={retry}>
            {retryWord}
          </button>
        )}

        <div className="tc-fold tc-why" data-open={failed && Boolean(reason)}>
          <div className="tc-fold-in">
            <p className="tc-reason">{reason}</p>
          </div>
        </div>

        <div className="tc-fold tc-more" data-open={isOpen}>
          <div id={foldId} className="tc-fold-in" inert={!isOpen}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/** One call, on a row of its own. */
export function ToolCall({
  status,
  says,
  icon,
  detail,
  reason,
  sent,
  got,
  tool,
  took,
  open,
  defaultOpen = false,
  onOpenChange,
  onRetry,
  words: ownWords,
  still = false,
}: ToolCallProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const hasSent = Boolean(sent?.length);
  const hasGot = Boolean(got?.length);
  const opens = hasSent || hasGot;

  return (
    <Row
      status={status}
      say={says[status]}
      icon={icon ?? <WrenchIcon />}
      detail={detail}
      reason={reason}
      opens={opens}
      isOpen={(open ?? ownOpen) && opens}
      onToggle={(next) => {
        if (open === undefined) setOwnOpen(next);
        onOpenChange?.(next);
      }}
      onRetry={onRetry}
      retryWord={words.retry}
      still={still}
    >
      <div className="tc-panel">
        {hasSent && <Half name={words.sent} side={tool} mono fields={sent ?? []} />}
        <div className="tc-fold" data-open={status === 'done' && hasGot}>
          <div className="tc-fold-in">
            <div className="tc-got" data-first={!hasSent}>
              <Half name={words.got} side={took === undefined ? undefined : words.took(took)} fields={got ?? []} />
            </div>
          </div>
        </div>
      </div>
    </Row>
  );
}

/** What the shared line says at one moment. */
interface Turn {
  /** The call and its status: a new one is a new sentence. */
  id: string;
  status: Status;
  say: string;
  icon: ReactNode;
  mark: string;
  detail?: string | undefined;
  reason?: string | undefined;
  onRetry?: (() => void | Promise<unknown>) | undefined;
}

/** The turn on the line, held until it has been read. Turns that came and went in the meantime are skipped. */
function useHeld(next: Turn, still: boolean) {
  const [shown, setShown] = useState(next);
  const since = useRef<number | null>(null);

  useEffect(() => {
    since.current ??= performance.now();
    if (next.id === shown.id) return;
    // A press on Try again is answered at once.
    const held = still || shown.status === 'failed' ? 0 : since.current + READ_MS - performance.now();
    const timer = window.setTimeout(
      () => {
        since.current = performance.now();
        setShown(next);
      },
      Math.max(0, held),
    );
    return () => window.clearTimeout(timer);
  }, [next, shown, still]);

  return still || next.id === shown.id ? next : shown;
}

/**
 * Several calls on one line, so the chat under it stays where it is while the agent works: each call takes its turn on
 * the line, then the line sums up. A press opens every call as a row of its own.
 */
export function ToolCalls({
  calls,
  done,
  open,
  defaultOpen = false,
  onOpenChange,
  words: ownWords,
  still = false,
}: ToolCallsProps) {
  const words = { ...ALL_WORDS, ...ownWords };
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const isOpen = open ?? ownOpen;

  const running = calls.findLast((call) => call.status === 'running');
  const failed = calls.findLast((call) => call.status === 'failed');
  const call = running ?? failed ?? (done ? undefined : calls[calls.length - 1]);

  // A failed call waits for the person, so nothing is under way then.
  const working = Boolean(running) || (!done && !failed);
  const sum: Turn = {
    id: working ? 'using' : `used-${calls.length}`,
    status: working ? 'running' : 'done',
    say: working ? words.using : words.used(calls.length),
    icon: <WrenchIcon />,
    mark: 'all',
  };
  const turn: Turn = call
    ? {
        id: `${call.id}-${call.status}`,
        status: call.status,
        say: call.says[call.status],
        icon: call.icon ?? <WrenchIcon />,
        mark: call.id,
        detail: call.detail,
        reason: call.reason,
        onRetry: call.onRetry,
      }
    : sum;
  const held = useHeld(turn, still);
  // Open, the rows say what each tool did, so the line only names them.
  const line = isOpen ? sum : held;

  return (
    <Row
      status={line.status}
      say={line.say}
      icon={line.icon}
      mark={line.mark}
      detail={line.detail}
      reason={line.reason}
      onRetry={line.onRetry}
      opens={calls.length > 0}
      isOpen={isOpen}
      onToggle={(next) => {
        if (open === undefined) setOwnOpen(next);
        onOpenChange?.(next);
      }}
      retryWord={words.retry}
      shared
      still={still}
    >
      <div className="tc-rows">
        {calls.map(({ id, ...one }) => (
          <ToolCall key={id} {...one} words={{ ...ownWords?.row, ...one.words }} still={still} />
        ))}
      </div>
    </Row>
  );
}
