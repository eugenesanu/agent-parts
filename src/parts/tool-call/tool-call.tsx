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
import { holdOnce, usePress } from '@/parts/kit/ui';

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
};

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
      <span
        key={now.turn}
        ref={node}
        className={now.shine ? 'tc-swap-now tc-shine' : 'tc-swap-now'}
        data-shine={now.shine}
        data-typed={typing}
      >
        {typing ? <Keys text={now.value} /> : now.value}
      </span>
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
  const panelId = useId();

  const running = status === 'running';
  const done = status === 'done';
  const failed = status === 'failed';
  const hasSent = Boolean(sent?.length);
  const hasGot = Boolean(got?.length);
  const opens = hasSent || hasGot;
  const isOpen = (open ?? ownOpen) && opens;

  // Try again leaves once pressed and the row grows into its place, so the second click of a double click lands on the
  // row, or on the next call's row: the row has a guard of its own, and it does not open on that click.
  const flip = usePress();
  const toggle = (event: MouseEvent<HTMLButtonElement>) =>
    flip(event, () => {
      const next = !isOpen;
      if (open === undefined) setOwnOpen(next);
      onOpenChange?.(next);
    });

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
    <div ref={root} className="tc" data-status={status} data-still={still} onKeyDown={holdOnce}>
      <div className="tc-grid">
        <button
          type="button"
          className="tc-line"
          aria-expanded={isOpen}
          aria-controls={panelId}
          disabled={!opens}
          onClick={toggle}
        >
          <span className="tc-tile" aria-hidden>
            {icon ?? <WrenchIcon />}
          </span>
          <span className="tc-head">
            <span className="tc-text">
              <Swap value={says[status]} shine={running} />
            </span>
            <ChevronDown className="tc-chev" data-on={opens} data-open={isOpen} />
          </span>
          <span className="tc-detail" data-on={done && Boolean(detail)}>
            <span className="tc-detail-in">{detail}</span>
          </span>
        </button>

        {failed && onRetry && (
          <button type="button" className="tc-retry" onClick={retry}>
            {words.retry}
          </button>
        )}

        <div className="tc-fold tc-why" data-open={failed && Boolean(reason)}>
          <div className="tc-fold-in">
            <p className="tc-reason">{reason}</p>
          </div>
        </div>

        <div className="tc-fold tc-more" data-open={isOpen}>
          <div className="tc-fold-in" inert={!isOpen}>
            <div id={panelId} className="tc-panel">
              {hasSent && <Half name={words.sent} side={tool} mono fields={sent ?? []} />}
              <div className="tc-fold" data-open={done && hasGot}>
                <div className="tc-fold-in">
                  <div className="tc-got" data-first={!hasSent}>
                    <Half name={words.got} side={took === undefined ? undefined : `${took}s`} fields={got ?? []} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Said when it starts and again when it ends, with what came back or why it failed. */}
      <span className="tc-sr" role="status" tabIndex={-1}>
        {says[status]}
        {done && detail ? `. ${detail}` : ''}
        {failed && reason ? `. ${reason}` : ''}
      </span>
    </div>
  );
}
