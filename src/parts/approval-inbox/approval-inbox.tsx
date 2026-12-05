'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, Undo2 } from 'lucide-react';

import './approval-inbox.css';

export type ApprovalVerdict = 'approved' | 'declined';

export interface ApprovalRequest {
  id: string;
  icon: ReactNode;
  /** The action, on one line: "Refund €1,240.00 to Northwind Ltd". */
  title: string;
  /** Why it waits, in a few words: "Over your €500 limit". */
  detail: string;
}

export interface ApprovalDecision {
  id: string;
  verdict: ApprovalVerdict;
}

export interface ApprovalInboxProps {
  title?: string;
  /** Every request in the order it arrived, the decided ones too. */
  requests: ApprovalRequest[];
  /** The decisions so far, oldest first. Leave out to let the part keep them. */
  decided?: ApprovalDecision[];
  onDecide?: (id: string, verdict: ApprovalVerdict) => void;
  /**
   * Called with the id of the latest decision when it is taken back.
   * Only offer it for as long as your app can still take the action back: hold an approved action for a moment before it runs.
   */
  onUndo?: (id: string) => void;
  /** Whether the stack is spread into a list. Leave out to let the part keep it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  approve: 'Approve',
  decline: 'Decline',
  approved: 'Approved',
  declined: 'Declined',
  undo: 'Undo',
  all: 'Show all',
  stack: 'Stack',
  clear: 'All clear',
  clearNote: 'Nothing waits for you',
};

/** A decision this soon after the last one, in ms, is ignored. */
const REPEAT = 400;

/** The count. Going down, the new number drops in from above. Going up, it rises from below. */
function Roll({ value }: { value: number }) {
  const [now, setNow] = useState({ value, turn: 0, down: true });
  const [gone, setGone] = useState<number | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, down: value < now.value });
  }

  return (
    <span className="ap-roll" data-down={now.down}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ap-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ap-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

export function ApprovalInbox({
  title = 'Waiting for you',
  requests,
  decided,
  onDecide,
  onUndo,
  open,
  defaultOpen = false,
  onOpenChange,
  words: ownWords,
  still = false,
}: ApprovalInboxProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownDecided, setOwnDecided] = useState<ApprovalDecision[]>([]);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const root = useRef<HTMLDivElement>(null);
  // Where the keyboard goes after a decision: the card that took the decided one's place.
  const refocus = useRef<{ place: number; verdict: ApprovalVerdict } | { id: string } | null>(null);
  // The last decision stays drawn while its line folds away after an undo.
  const kept = useRef<{ key: string; verdict: ApprovalVerdict; title: string } | null>(null);

  const history = decided ?? ownDecided;
  const verdicts = new Map(history.map((item) => [item.id, item.verdict]));
  const waiting = requests.filter((request) => !verdicts.has(request.id));
  const spread = (open ?? ownOpen) && waiting.length > 1;

  const last = history.at(-1);
  const lastRequest = last && requests.find((request) => request.id === last.id);
  if (last && lastRequest)
    kept.current = { key: `${last.id}-${last.verdict}`, verdict: last.verdict, title: lastRequest.title };

  /** How many requests still wait before this one: its place in the stack, counted from the top. */
  const placeOf = (id: string) => {
    let place = 0;
    for (const request of requests) {
      if (request.id === id) break;
      if (!verdicts.has(request.id)) place += 1;
    }
    return place;
  };

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  // The second press of a double click lands on the card that moved up under the pointer, before it can be read.
  const decidedAt = useRef(-Infinity);
  const decide = (id: string, verdict: ApprovalVerdict) => {
    const at = performance.now();
    if (at - decidedAt.current < REPEAT) return;
    decidedAt.current = at;
    if (holdsFocus()) refocus.current = { place: placeOf(id), verdict };
    if (decided === undefined) setOwnDecided([...history, { id, verdict }]);
    onDecide?.(id, verdict);
  };

  const undo = () => {
    if (!last) return;
    if (holdsFocus()) refocus.current = { id: last.id };
    if (decided === undefined) setOwnDecided(history.slice(0, -1));
    onUndo?.(last.id);
  };

  const toggle = () => {
    const next = !spread;
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    const want = refocus.current;
    const node = root.current;
    refocus.current = null;
    if (!want || !node) return;
    const cards = [...node.querySelectorAll<HTMLElement>('.ap-card[data-state="waiting"]')];
    const card =
      'id' in want
        ? cards.find((item) => item.dataset.id === want.id)
        : cards.find((item) => Number(item.dataset.place) === Math.min(want.place, cards.length - 1));
    const verdict = 'id' in want ? 'approved' : want.verdict;
    const target =
      card?.querySelector<HTMLElement>(`[data-verdict="${verdict}"]`) ??
      node.querySelector<HTMLElement>('.ap-undo') ??
      node.querySelector<HTMLElement>('.ap-empty');
    target?.focus({ preventScroll: true });
  }, [history.length]);

  return (
    <div
      ref={root}
      className="ap"
      data-open={spread}
      data-empty={waiting.length === 0}
      data-still={still}
      style={{ '--ap-n': waiting.length } as CSSProperties}
    >
      <div className="ap-head">
        <div className="ap-head-left">
          <div className="ap-title">{title}</div>
          <span className="ap-count" data-on={waiting.length > 0}>
            <Roll value={waiting.length} />
          </span>
        </div>
        <button
          type="button"
          className="ap-toggle"
          data-on={waiting.length > 1}
          aria-expanded={spread}
          aria-hidden={waiting.length < 2}
          tabIndex={waiting.length > 1 ? 0 : -1}
          onClick={toggle}
        >
          {spread ? words.stack : words.all}
          <ChevronDown />
        </button>
      </div>

      <div className="ap-area">
        <ul className="ap-cards">
          {requests.map((request) => {
            const verdict = verdicts.get(request.id);
            const place = placeOf(request.id);
            return (
              <li
                key={request.id}
                className="ap-card"
                data-id={request.id}
                data-state={verdict ?? 'waiting'}
                data-place={place}
                data-top={place === 0}
                data-deep={place > 2}
                // Only what can be seen in full can be reached: every card in the list, the top one in the stack.
                inert={Boolean(verdict) || (!spread && place > 0)}
                style={{ '--ap-i': place } as CSSProperties}
              >
                <div className="ap-in">
                  <div className="ap-what">
                    <span className="ap-disc">{request.icon}</span>
                    <div className="ap-words">
                      <div className="ap-name">{request.title}</div>
                      <div className="ap-detail">{request.detail}</div>
                    </div>
                  </div>
                  <div className="ap-actions">
                    <button
                      type="button"
                      className="ap-btn"
                      data-verdict="approved"
                      aria-label={`${words.approve}: ${request.title}`}
                      // A held Enter clicks on every repeat, and focus moves on to the next card's same key unread.
                      onKeyDown={(event) => {
                        if (event.repeat) event.preventDefault();
                      }}
                      onClick={() => decide(request.id, 'approved')}
                    >
                      {words.approve}
                    </button>
                    <button
                      type="button"
                      className="ap-btn"
                      data-verdict="declined"
                      aria-label={`${words.decline}: ${request.title}`}
                      onKeyDown={(event) => {
                        if (event.repeat) event.preventDefault();
                      }}
                      onClick={() => decide(request.id, 'declined')}
                    >
                      {words.decline}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="ap-empty" aria-hidden={waiting.length > 0} tabIndex={-1}>
          <span className="ap-empty-disc">
            <svg viewBox="0 0 16 16" aria-hidden>
              <path d="M3.5 8.5l3 3 6-6.5" pathLength={1} />
            </svg>
          </span>
          <div className="ap-empty-title">{words.clear}</div>
          <div className="ap-empty-note">{words.clearNote}</div>
        </div>
      </div>

      <div className="ap-foot" data-on={Boolean(last)}>
        <div className="ap-foot-in" inert={!last}>
          {kept.current && (
            <div className="ap-last">
              <span key={kept.current.key} className="ap-last-text">
                <b>{words[kept.current.verdict]}</b> {kept.current.title}
              </span>
              {onUndo && (
                <button type="button" className="ap-undo" onClick={undo}>
                  <Undo2 aria-hidden />
                  {words.undo}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <span className="ap-sr" role="status">
        {last && lastRequest ? `${words[last.verdict]}: ${lastRequest.title}. ${waiting.length} waiting.` : ''}
      </span>
    </div>
  );
}
