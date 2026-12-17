'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, Undo2 } from 'lucide-react';

import { holdOnce, PRESS_AGAIN, Spinner, usePress } from '@/parts/kit/ui';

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
  /** Without it, `words.title`. */
  title?: string;
  /** Every request in the order it arrived, the decided ones too. */
  requests: ApprovalRequest[];
  /**
   * The decisions so far, oldest first. Leave out to let the part keep them. Kept by you, put a decision in before its
   * promise settles, or the card answers again in between.
   */
  decided?: ApprovalDecision[];
  /**
   * Return the request and this card's keys wait until it has settled, while the other cards still answer. The card is
   * decided once it went through. One that fails leaves the card waiting, to be decided again. If you
   * catch the error to say why, throw it again, or the card takes it as done.
   */
  onDecide?: (id: string, verdict: ApprovalVerdict) => void | Promise<unknown>;
  /**
   * Called with the id of the latest decision when it is taken back, from the line under the stack or from its own
   * row in the list. Return the request here too: the decision stands until it has gone through.
   * Only offer it for as long as your app can still take the action back: hold an approved action for a moment before it runs.
   */
  onUndo?: (id: string) => void | Promise<unknown>;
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
  /** For a screen reader, while the app answers. */
  working: 'Working',
  all: 'Show all',
  stack: 'Stack',
  clear: 'All clear',
  clearNote: 'Nothing waits for you',
  title: 'Waiting for you',
  /** For a screen reader, after a decision: the verdict's word, the request's title and how many still wait. */
  status: (verdict: string, title: string, count: number) => `${verdict}: ${title}. ${count} waiting.`,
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

/** Where the keyboard goes once a press has landed. `from` is the key it was on: gone elsewhere since, it stays there. */
type Want =
  | { from: Element | null; place: number; verdict: ApprovalVerdict; decided?: string | undefined }
  | { from: Element | null; back: string };

/**
 * One request's keys. Each request has a guard of its own: while the app answers for it, its keys wait and the keys of
 * the others do not.
 */
function Keys({
  request,
  verdict,
  words,
  onPress,
  onDecide,
}: {
  request: ApprovalRequest;
  verdict: ApprovalVerdict | undefined;
  words: typeof WORDS;
  /** The guard the whole part shares. It drops what trails a press, and holds nothing while the app answers. */
  onPress: ReturnType<typeof usePress>;
  onDecide: (id: string, verdict: ApprovalVerdict) => void | Promise<unknown>;
}) {
  const press = usePress(verdict);
  // The key whose request is still open, with a spinner in its words' place.
  const [asking, setAsking] = useState<{ verdict: ApprovalVerdict; answer: Promise<unknown> } | null>(null);
  const [was, setWas] = useState(verdict);
  if (was !== verdict) {
    setWas(verdict);
    setAsking(null);
  }

  const decide = (event: { detail: number }, next: ApprovalVerdict) =>
    onPress(event, () => {
      press(null, () => {
        const answer = onDecide(request.id, next);
        if (!(answer instanceof Promise)) return;
        setAsking({ verdict: next, answer });
        const free = () => setAsking((now) => (now?.answer === answer ? null : now));
        answer.then(free, free);
        return answer;
      });
    });

  const key = (value: ApprovalVerdict, label: string) => (
    <button
      type="button"
      className="ap-btn"
      data-verdict={value}
      aria-label={`${label}: ${request.title}`}
      aria-busy={asking?.verdict === value || undefined}
      aria-disabled={asking !== null || undefined}
      onClick={(event) => decide(event, value)}
    >
      {label}
      {asking?.verdict === value && <Spinner />}
    </button>
  );

  return (
    <>
      <div className="ap-keys" inert={Boolean(verdict)}>
        {key('approved', words.approve)}
        {key('declined', words.decline)}
      </div>
      <span className="ap-sr" role="status">
        {asking ? words.working : ''}
      </span>
    </>
  );
}

export function ApprovalInbox({
  title: ownTitle,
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
  const title = ownTitle ?? words.title;
  const [ownDecided, setOwnDecided] = useState<ApprovalDecision[]>([]);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const root = useRef<HTMLDivElement>(null);
  // Where the keyboard goes next. After a decision, the card that comes after the decided one; after an undo, the card
  // that is back; as a row closes with its Undo, the Undo under the stack.
  const refocus = useRef<Want | 'below' | null>(null);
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
  // A request may have left the list by the time its answer lands, so its words are kept for the line under the stack.
  const titles = useRef(new Map<string, string>());
  for (const request of requests) titles.current.set(request.id, request.title);
  const lastTitle = last && titles.current.get(last.id);
  // A decision whose row still stands says so there, with its own way back.
  const lastBelow = Boolean(last) && !rows.has(last?.id ?? '');
  if (last && lastTitle !== undefined && lastBelow)
    kept.current = { key: `${last.id}-${last.verdict}`, verdict: last.verdict, title: lastTitle };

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
  const decidedIds = history.map((item) => item.id).join('\n');

  // In the stack the keys stand for the card in front, in the list for the cards where they stand. A card decided in the
  // list moves nothing, so an answer that lands for one takes no press from another.
  const press = usePress(spread ? placed.map((request) => request.id).join(' ') : waiting[0]?.id);
  // An answer that lands moves the keyboard to the next card, and an Enter that was meant for the last one trails it.
  const moved = useRef(-Infinity);
  const pressCard: typeof press = (event, run) =>
    event?.detail === 0 && performance.now() - moved.current < PRESS_AGAIN ? false : press(event, run);
  // Undo stands for the latest decision. The ones being taken back wait for the app, each until its own answer.
  const pressUndo = usePress([last?.id, last?.verdict].join('\n'));
  const [undoing, setUndoing] = useState<{ id: string; answer: Promise<unknown> }[]>([]);
  if (undoing.some((item) => !verdicts.has(item.id))) setUndoing(undoing.filter((item) => verdicts.has(item.id)));
  const takingBack = undoing.some((item) => item.id === last?.id);
  // The toggle says the opposite once pressed: the second click of a double click must not take it back.
  const flip = usePress(spread);
  const decide = (id: string, verdict: ApprovalVerdict) => {
    const want = { from: document.activeElement, place: placeOf(id), verdict, decided: id };
    if (holdsFocus()) refocus.current = want;
    // The decided card keeps its place from here on, and closes by itself if nobody turns out to be in the list.
    if (spread) {
      comeIn();
      goOut();
    }
    // Nothing counts as decided before the app has taken it: one that fails leaves the card as it was.
    const land = () => {
      if (decided === undefined) setOwnDecided((now) => [...now, { id, verdict }]);
    };
    const answer = onDecide?.(id, verdict);
    if (!(answer instanceof Promise)) return land();
    return answer.then(land, () => {
      if (refocus.current === want) refocus.current = null;
    });
  };

  const undo = (event: { detail: number }) =>
    pressUndo(event, () => {
      if (!last || takingBack) return;
      const { id } = last;
      const want = { from: document.activeElement, back: id };
      if (holdsFocus()) refocus.current = want;
      const land = () => {
        if (decided === undefined) setOwnDecided((now) => now.filter((item) => item.id !== id));
      };
      const answer = onUndo?.(id);
      if (!(answer instanceof Promise)) return land();
      setUndoing((now) => [...now, { id, answer }]);
      const free = () => setUndoing((now) => now.filter((item) => item.answer !== answer));
      answer.then(free, free);
      answer.then(land, () => {
        if (refocus.current === want) refocus.current = null;
      });
    });

  const toggle = () => {
    const next = !spread;
    // With one card left there is nothing to spread, so the toggle goes and the keyboard moves to what is left.
    if (!next && waiting.length < 2 && holdsFocus())
      refocus.current = { from: document.activeElement, place: 0, verdict: 'approved' };
    window.clearTimeout(leaving.current);
    setBefore(null);
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    const want = refocus.current;
    const node = root.current;
    if (!want || !node) return;
    const cards = [...node.querySelectorAll<HTMLElement>('.ap-card[data-state="waiting"]')];
    // A press the app still answers for has moved nothing yet, so the keyboard waits with it.
    if (want !== 'below') {
      const waits =
        'back' in want
          ? decidedIds.split('\n').includes(want.back)
          : want.decided && cards.some((item) => item.dataset.id === want.decided);
      if (waits) return;
    }
    refocus.current = null;
    // The person may have gone on to another key. The keyboard stays there, unless that key went away as well.
    const at = document.activeElement;
    const gone = !at || at === document.body || at.closest('[inert], .ap-toggle[data-on="false"]');
    if (want !== 'below' && !gone && at !== want.from) return;
    let card: HTMLElement | undefined;
    let verdict: ApprovalVerdict = 'approved';
    if (want !== 'below' && 'back' in want) card = cards.find((item) => item.dataset.id === want.back) ?? cards[0];
    else if (want !== 'below') {
      card = cards.find((item) => Number(item.dataset.place) >= want.place) ?? cards.at(-1);
      verdict = want.verdict;
    }
    const target =
      card?.querySelector<HTMLElement>(`[data-verdict="${verdict}"]`) ??
      node.querySelector<HTMLElement>(':is([data-row="true"], .ap-foot[data-on="true"]) .ap-undo') ??
      node.querySelector<HTMLElement>('.ap-empty');
    // That card may still wait for its own answer: once it lands, the keyboard moves on again.
    if (target && card?.querySelector('[aria-busy="true"]'))
      refocus.current = { from: target, place: Number(card.dataset.place), verdict, decided: card.dataset.id };
    moved.current = performance.now();
    target?.focus({ preventScroll: true });
  }, [decidedIds, spread, rows.size]);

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
      onBlur={(event) => {
        // A click on the page lets go of a key that still works, so an answer that lands does not take the keyboard back.
        if (!event.relatedTarget && document.activeElement !== event.target && !event.target.closest('[inert]'))
          refocus.current = null;
        goOut();
      }}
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
                    <Keys request={request} verdict={verdict} words={words} onPress={pressCard} onDecide={decide} />
                    {verdict && (
                      <div className="ap-done">
                        {words[verdict]}
                        {onUndo && last?.id === request.id && (
                          <button
                            type="button"
                            className="ap-undo"
                            aria-label={`${words.undo}: ${request.title}`}
                            aria-busy={takingBack || undefined}
                            aria-disabled={takingBack || undefined}
                            onClick={undo}
                          >
                            {takingBack ? <Spinner /> : <Undo2 aria-hidden />}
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
                <button
                  type="button"
                  className="ap-undo"
                  aria-busy={takingBack || undefined}
                  aria-disabled={takingBack || undefined}
                  onClick={undo}
                >
                  {takingBack ? <Spinner /> : <Undo2 aria-hidden />}
                  {words.undo}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <span className="ap-sr" role="status">
        {takingBack
          ? words.working
          : last && lastTitle !== undefined
            ? words.status(words[last.verdict], lastTitle, waiting.length)
            : ''}
      </span>
    </div>
  );
}
