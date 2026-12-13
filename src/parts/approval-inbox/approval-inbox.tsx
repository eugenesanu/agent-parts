'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, Undo2 } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './approval-inbox.css';

export type ApprovalVerdict = 'approved' | 'declined';

export interface ApprovalRequest {
  id: string;
  icon: ReactNode;
  /** The action, in a few words: "Refund €1,240.00 to Northwind Ltd". A long one wraps, and the card grows with it. */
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
   * Called with the id of the latest decision when it is taken back, from the line under the stack or from its own
   * row in the list.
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

/** The words of a card whose title and reason each take one line, in px: two lines of the CSS. */
const WORDS_TALL = 38;
/** How long the pointer or the keyboard must be out of the list, in ms, before the decided rows close. */
const LEFT_FOR = 300;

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
  // Where the keyboard goes next. After a decision, the card that comes after the decided one; after an undo, the card
  // that is back; as a row closes with its Undo, the Undo under the stack.
  const refocus = useRef<{ place: number; verdict: ApprovalVerdict } | { id: string } | 'below' | null>(null);
  // The last decision stays drawn while its line folds away after an undo.
  const kept = useRef<{ key: string; verdict: ApprovalVerdict; title: string } | null>(null);

  const history = decided ?? ownDecided;
  const verdicts = new Map(history.map((item) => [item.id, item.verdict]));
  const waiting = requests.filter((request) => !verdicts.has(request.id));
  // While a person is in the list, what had been decided before they came in. Null when nobody is.
  const [before, setBefore] = useState<string[] | null>(null);
  const spreadWanted = open ?? ownOpen;
  // In the list a decided card keeps its place as a quiet row, so the keys of the next one never slide under the
  // pointer. The rows close once the person has left the list.
  const decidedHere = requests.filter(({ id }) => spreadWanted && before && verdicts.has(id) && !before.includes(id));
  const spread = spreadWanted && waiting.length + decidedHere.length > 1;
  const rows = new Set(spread ? decidedHere.map((request) => request.id) : []);
  /** What has a place on screen: every card that waits, and the rows. */
  const placed = requests.filter((request) => !verdicts.has(request.id) || rows.has(request.id));

  const last = history.at(-1);
  const lastRequest = last && requests.find((request) => request.id === last.id);
  // A decision whose row still stands says so there, with its own way back.
  const lastBelow = Boolean(last) && !rows.has(last?.id ?? '');
  if (last && lastRequest && lastBelow)
    kept.current = { key: `${last.id}-${last.verdict}`, verdict: last.verdict, title: lastRequest.title };

  /** How many cards stand before this one: its place in the stack or the list, counted from the top. */
  const placeOf = (id: string) => {
    let place = 0;
    for (const request of requests) {
      if (request.id === id) break;
      if (placed.includes(request)) place += 1;
    }
    return place;
  };

  // How tall each card's words are: a long title wraps, and its card and its place in the list make room for it.
  const [talls, setTalls] = useState<Record<string, number>>({});
  const [measured, setMeasured] = useState(false);
  const tallOf = (id: string | undefined) => Math.max(WORDS_TALL, (id !== undefined && talls[id]) || 0);
  const sum = (list: ApprovalRequest[]) => list.reduce((total, request) => total + tallOf(request.id), 0);
  const ids = requests.map((request) => request.id).join('\n');

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => {
      const next: Record<string, number> = {};
      for (const words of node.querySelectorAll<HTMLElement>('.ap-words'))
        next[words.dataset.id ?? ''] = words.offsetHeight;
      setTalls((now) => (Object.entries(next).every(([id, tall]) => now[id] === tall) ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const words of node.querySelectorAll('.ap-words')) watch.observe(words);
    // The first measure is drawn as it stands; only what changes later glides.
    const frame = requestAnimationFrame(() => setMeasured(true));
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ids]);

  // Who is in the list: a pointer over it, a finger that last touched it, or a keyboard anywhere in the part. A focus
  // a mouse press left behind does not count, or the rows would stay for as long as the page does.
  const area = useRef<HTMLDivElement>(null);
  const over = useRef(false);
  const leaving = useRef<number>(undefined);
  const comeIn = () => {
    window.clearTimeout(leaving.current);
    setBefore((now) => now ?? history.map((item) => item.id));
  };
  const goOut = () => {
    window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(() => {
      const focused = document.activeElement;
      if (over.current || (root.current?.contains(focused) && focused?.matches(':focus-visible'))) return;
      if (focused?.closest('.ap-card[data-row="true"]')) refocus.current = 'below';
      setBefore(null);
    }, LEFT_FOR);
  };
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || area.current?.contains(event.target as Node)) return;
      over.current = false;
      goOut();
    };
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.clearTimeout(leaving.current);
    };
  }, []);

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  // In the stack the keys stand for the card in front, in the list for the cards where they stand, and Undo for the
  // latest decision. Any of them changing, by a press or from elsewhere in the app, makes the keys new ones.
  const press = usePress(
    [
      spread ? placed.map((request) => request.id).join(' ') : waiting[0]?.id,
      history.length,
      last?.id,
      last?.verdict,
    ].join('\n'),
  );
  // The toggle says the opposite once pressed: the second click of a double click must not take it back.
  const flip = usePress(spread);
  const decide = (event: { detail: number }, id: string, verdict: ApprovalVerdict) =>
    press(event, () => {
      if (holdsFocus()) refocus.current = { place: placeOf(id), verdict };
      // The decided card keeps its place from here on, and closes by itself if nobody turns out to be in the list.
      if (spread) {
        comeIn();
        goOut();
      }
      if (decided === undefined) setOwnDecided([...history, { id, verdict }]);
      onDecide?.(id, verdict);
    });

  const undo = (event: { detail: number }) =>
    press(event, () => {
      if (!last) return;
      if (holdsFocus()) refocus.current = { id: last.id };
      if (decided === undefined) setOwnDecided(history.slice(0, -1));
      onUndo?.(last.id);
    });

  const toggle = () => {
    const next = !spread;
    // With one card left there is nothing to spread, so the toggle goes and the keyboard moves to what is left.
    if (!next && waiting.length < 2 && holdsFocus()) refocus.current = { place: 0, verdict: 'approved' };
    window.clearTimeout(leaving.current);
    setBefore(null);
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    const want = refocus.current;
    const node = root.current;
    refocus.current = null;
    if (!want || !node) return;
    const cards = [...node.querySelectorAll<HTMLElement>('.ap-card[data-state="waiting"]')];
    let card: HTMLElement | undefined;
    let verdict: ApprovalVerdict = 'approved';
    if (want !== 'below' && 'id' in want) card = cards.find((item) => item.dataset.id === want.id);
    else if (want !== 'below') {
      card = cards.find((item) => Number(item.dataset.place) >= want.place) ?? cards.at(-1);
      verdict = want.verdict;
    }
    const target =
      card?.querySelector<HTMLElement>(`[data-verdict="${verdict}"]`) ??
      node.querySelector<HTMLElement>(':is([data-row="true"], .ap-foot[data-on="true"]) .ap-undo') ??
      node.querySelector<HTMLElement>('.ap-empty');
    target?.focus({ preventScroll: true });
  }, [history.length, spread, rows.size]);

  return (
    <div
      ref={root}
      className="ap"
      data-open={spread}
      data-empty={placed.length === 0}
      data-measured={measured}
      data-still={still}
      style={
        {
          '--ap-n': placed.length,
          '--ap-front': `${tallOf(placed[0]?.id)}px`,
          '--ap-all': `${sum(placed)}px`,
        } as CSSProperties
      }
      onKeyDown={holdOnce}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) comeIn();
      }}
      onBlur={goOut}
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
          data-on={placed.length > 1}
          aria-expanded={spread}
          aria-hidden={placed.length < 2}
          tabIndex={placed.length > 1 ? 0 : -1}
          onClick={(event) => flip(event, toggle)}
        >
          {spread ? words.stack : words.all}
          <ChevronDown />
        </button>
      </div>

      <div
        ref={area}
        className="ap-area"
        onPointerEnter={() => {
          over.current = true;
          comeIn();
        }}
        onPointerLeave={(event) => {
          // A finger leaves at the end of every tap. It has left the list once it touches something else.
          if (event.pointerType === 'touch') return;
          over.current = false;
          goOut();
        }}
      >
        <ul className="ap-cards">
          {requests.map((request) => {
            const verdict = verdicts.get(request.id);
            const place = placeOf(request.id);
            const row = rows.has(request.id);
            return (
              <li
                key={request.id}
                className="ap-card"
                data-id={request.id}
                data-state={verdict ?? 'waiting'}
                data-row={row}
                data-place={place}
                data-top={place === 0}
                data-deep={place > 2}
                // Only what can be seen in full can be reached: every card in the list, the top one in the stack.
                inert={(Boolean(verdict) && !row) || (!spread && place > 0)}
                style={
                  {
                    '--ap-i': place,
                    '--ap-words': `${tallOf(request.id)}px`,
                    '--ap-over': `${sum(placed.slice(0, place))}px`,
                  } as CSSProperties
                }
              >
                <div className="ap-in">
                  <div className="ap-what">
                    <span className="ap-disc">{request.icon}</span>
                    <div className="ap-words" data-id={request.id}>
                      <div className="ap-name">{request.title}</div>
                      <div className="ap-detail">{request.detail}</div>
                    </div>
                  </div>
                  <div className="ap-actions">
                    <div className="ap-keys" inert={Boolean(verdict)}>
                      <button
                        type="button"
                        className="ap-btn"
                        data-verdict="approved"
                        aria-label={`${words.approve}: ${request.title}`}
                        onClick={(event) => decide(event, request.id, 'approved')}
                      >
                        {words.approve}
                      </button>
                      <button
                        type="button"
                        className="ap-btn"
                        data-verdict="declined"
                        aria-label={`${words.decline}: ${request.title}`}
                        onClick={(event) => decide(event, request.id, 'declined')}
                      >
                        {words.decline}
                      </button>
                    </div>
                    {verdict && (
                      <div className="ap-done">
                        {words[verdict]}
                        {onUndo && last?.id === request.id && (
                          <button
                            type="button"
                            className="ap-undo"
                            aria-label={`${words.undo}: ${request.title}`}
                            onClick={undo}
                          >
                            <Undo2 aria-hidden />
                            {words.undo}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="ap-empty" aria-hidden={placed.length > 0} tabIndex={-1}>
          <span className="ap-empty-disc">
            <svg viewBox="0 0 16 16" aria-hidden>
              <path d="M3.5 8.5l3 3 6-6.5" pathLength={1} />
            </svg>
          </span>
          <div className="ap-empty-title">{words.clear}</div>
          <div className="ap-empty-note">{words.clearNote}</div>
        </div>
      </div>

      <div className="ap-foot" data-on={lastBelow}>
        <div className="ap-foot-in" inert={!lastBelow}>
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
