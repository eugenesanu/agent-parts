'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, ChevronDown } from 'lucide-react';

import './checklist-review.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type ChecklistVerdict = 'pass' | 'fail' | 'ask' | 'na';

export interface ChecklistItem {
  id: string;
  /** The rule, in a few words: "Liability cap". */
  name: string;
  /** What the agent found for this rule. */
  verdict: ChecklistVerdict;
  /** Why, in one line. Shown when the rule is opened. */
  reason: string;
  /** Where in the document it found it: "§9.1". */
  source?: string;
  /** The note the agent drafted for the other side, on a fail or a question. */
  note?: string;
}

export interface ChecklistReviewProps {
  title?: string;
  /** What is being checked: "Supply agreement, Halden Freight". */
  subtitle?: string;
  checks: ChecklistItem[];
  /**
   * What the agent is on while it still goes through the rules, in a few words: "Checking sheet A2.1".
   * It takes the place of the subtitle, with a band of light crossing it. The corner waits and nothing can be sent.
   * Give null once the check is done, so the subtitle swaps back in. Leave out when the check is never shown running.
   */
  checking?: string | null;
  /** The verdicts a person changed, by check id. Leave out to let the part keep them. */
  verdicts?: Record<string, ChecklistVerdict>;
  defaultVerdicts?: Record<string, ChecklistVerdict>;
  onVerdictsChange?: (verdicts: Record<string, ChecklistVerdict>) => void;
  /** The id of the open rule. Leave out to let the part keep it. */
  open?: string | null;
  /** The id of the rule that starts open. Left out, none is. */
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** Called with the rule the light is on (the pointer slowed down on its row, or the keyboard is on one of its places), and with null when the light goes out. */
  onLight?: (id: string | null) => void;
  /** True once the review has been sent. */
  sent?: boolean;
  /** Called with the verdict of every rule and the notes that go with a fail or a question. */
  onSend?: (verdicts: Record<string, ChecklistVerdict>, notes: Record<string, string>) => void;
  /** Give it to make the place in the document a link: it gets the id of the check. */
  onSource?: (id: string) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const VERDICTS: ChecklistVerdict[] = ['pass', 'fail', 'ask', 'na'];

const WORDS = {
  pass: 'Pass',
  fail: 'Fail',
  ask: 'Ask',
  na: 'N/A',
  /** The corner: how many rules have a fail or a question. */
  flagged: (count: number) => `${count} flagged`,
  allClear: 'All clear',
  /** What the card says once the review has gone. */
  sentTitle: 'Review sent',
  sentBody: (notes: number) =>
    notes === 0 ? 'Nothing was flagged.' : `The supplier gets your ${notes} ${notes === 1 ? 'note' : 'notes'}.`,
  /** What the small label over an empty place says: "Change to Fail". */
  change: (verdict: string) => `Change to ${verdict}`,
  /** What the label over a mark a person set says. A press there puts the agent's verdict back: "Back to Pass". */
  back: (verdict: string) => `Back to ${verdict}`,
  send: 'Send review',
  sendWith: (notes: number) => `Send with ${notes} ${notes === 1 ? 'note' : 'notes'}`,
  verdict: 'Verdict',
  note: 'Note to the supplier',
  notePlaceholder: 'Say what needs to change',
};

/** One small drawing for each verdict, on a 12 by 12 grid. */
const ICONS: Record<ChecklistVerdict, string> = {
  pass: 'M2.6 6.4l2.2 2.2 4.6-5',
  fail: 'M6 2.3v5M5.75 9.8a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  ask: 'M3.9 4.4a2.1 2.1 0 1 1 3.15 1.8c-.6.35-1.05.75-1.05 1.15M5.75 9.8a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  na: 'M3.2 6h5.6',
};

/** A fail and a question are the two verdicts that flag a rule. Each carries a note to the other side. */
const flags = (verdict: ChecklistVerdict) => verdict === 'fail' || verdict === 'ask';

/** Where the light is: a rule, the column it lights, and whether the pointer is on that place itself or only on the row. */
interface Spot {
  id: string;
  verdict: ChecklistVerdict;
  place?: boolean;
}

/** How long the box of a swapped text holds a set width, in ms: the time it takes to ease to the new one. */
const FIT_MS = 320;
/**
 * A row lights once the pointer slows down on it: checked every CHECK_MS, it has moved less than SLOW_PX.
 * Rows crossed on the way somewhere else neither blink nor move the light.
 */
const CHECK_MS = 70;
const SLOW_PX = 6;
/** How long the pointer may be off the grid before the light goes out, in ms. A pointer that is back sooner keeps it. */
const GONE_MS = 140;
/** Sent: how long the grid takes to fade, and how long the card takes to ease to its new height, in ms. */
const LEAVE_MS = 140;
const SETTLE_MS = 440;

/**
 * Swaps one text for another kind of text: the old one leaves upward as the new one rises in,
 * and the box eases to the new width so nothing beside it jumps.
 * `value` names the kind. While it stays the same nothing swaps, so a number inside can roll by itself.
 * With `shine` a band of light crosses the words: the agent is on it right now.
 */
function Swap({
  value,
  text,
  shine = false,
  children,
}: {
  value: string;
  text?: string;
  shine?: boolean;
  children?: ReactNode;
}) {
  const said = text ?? value;
  const [now, setNow] = useState({ value, said, shine, turn: 0 });
  const [gone, setGone] = useState<{ said: string; shine: boolean } | null>(null);
  const [wide, setWide] = useState<number>();
  const [fitting, setFitting] = useState(false);
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone({ said: now.said, shine: now.shine });
    setNow({ value, said, shine, turn: now.turn + 1 });
    setFitting(true);
  } else if (said !== now.said || shine !== now.shine) {
    setNow({ ...now, said, shine });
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

  useEffect(() => {
    if (!fitting) return;
    const timer = window.setTimeout(() => setFitting(false), FIT_MS);
    return () => window.clearTimeout(timer);
  }, [fitting, now.turn]);

  return (
    <span className="cr-swap" style={fitting && wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && (
        <span
          key={`gone-${now.turn}`}
          className="cr-swap-gone"
          data-shine={gone.shine}
          aria-hidden
          // Once it has left it goes, so its band of light stops crossing words nobody sees.
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === 'cr-out') setGone(null);
          }}
        >
          {gone.said}
        </span>
      )}
      <span key={now.turn} ref={node} className="cr-swap-now" data-fresh={now.turn > 0} data-shine={now.shine}>
        {children ?? said}
      </span>
    </span>
  );
}

/** One digit that rolls to the next: in from above when the number falls, in from below when it rises. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }

  return (
    <span className="cr-roll" style={{ '--cr-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="cr-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="cr-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** Text in which only the digit that changed moves. The words around it stay where they are. */
function Digits({ text }: { text: string }) {
  const pieces = text.split(/(\d)/).filter(Boolean);
  return (
    <>
      {pieces.map((piece, index) => {
        // Counted from the right, so a digit keeps its piece while the number in front of it grows.
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? <Digit key={place} value={piece} /> : <span key={place}>{piece}</span>;
      })}
    </>
  );
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="cr-fold" data-open={open}>
      <div className="cr-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

/** The mark of a verdict: a ring with its drawing. Hollow while it is the agent's, filled once a person has changed it. */
function Mark({ verdict, yours }: { verdict: ChecklistVerdict; yours: boolean }) {
  return (
    <span className="cr-mark" data-verdict={verdict} data-yours={yours} aria-hidden>
      <svg key={verdict} viewBox="0 0 12 12">
        <path d={ICONS[verdict]} />
      </svg>
    </span>
  );
}

export function ChecklistReview({
  title = 'Checklist',
  subtitle,
  checks,
  checking,
  verdicts,
  defaultVerdicts,
  onVerdictsChange,
  open: openProp,
  defaultOpen = null,
  onOpenChange,
  onLight,
  sent = false,
  onSend,
  onSource,
  words: ownWords,
  still = false,
}: ChecklistReviewProps) {
  const words = { ...WORDS, ...ownWords };
  const base = useId();
  const live = checking || null;
  const [own, setOwn] = useState<Record<string, ChecklistVerdict>>(() => defaultVerdicts ?? {});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [ownOpen, setOwnOpen] = useState<string | null>(defaultOpen);
  const open = openProp === undefined ? ownOpen : openProp;
  const setOpen = (id: string | null) => {
    if (openProp === undefined) setOwnOpen(id);
    onOpenChange?.(id);
  };
  // The place under the pointer: its row and its column light up together, so a mark reads without tracing the column.
  const [at, setAt] = useState<Spot | null>(null);
  // The column stays where it was while its light fades out.
  const lastAt = useRef<ChecklistVerdict>('pass');
  if (at) lastAt.current = at.verdict;
  // The light follows only the hand: a place or a row lights once the pointer has moved onto it and slowed down,
  // so a sweep across the card does not make rows and dots blink or the light hop from column to column. Rows that
  // move under a still pointer (one opens, another closes) and focus that moves to the note change nothing.
  // The keyboard lights a place at once.
  const pointer = useRef({ x: 0, y: 0 });
  const shown = useRef(at);
  shown.current = at;
  const keyed = useRef(false);
  const gone = useRef<number | undefined>(undefined);
  // The pointer left the grid. The light waits a moment, so a pointer that is straight back (a slip over the edge,
  // or the browser briefly placing it elsewhere) keeps it.
  const leave = () => {
    // Off the grid its moves are not seen, so a row still waiting would read the pointer as stopped. Drop it.
    window.clearTimeout(check.current);
    check.current = undefined;
    waiting.current = null;
    window.clearTimeout(gone.current);
    gone.current = window.setTimeout(() => point(null), GONE_MS);
  };
  const back = () => {
    window.clearTimeout(gone.current);
    gone.current = undefined;
  };
  const waiting = useRef<Spot | null>(null);
  const check = useRef<number | undefined>(undefined);
  const watch = (from: { x: number; y: number }) => {
    check.current = window.setTimeout(() => {
      const now = pointer.current;
      if (Math.hypot(now.x - from.x, now.y - from.y) >= SLOW_PX) return watch({ ...now });
      check.current = undefined;
      if (waiting.current) setAt(waiting.current);
      waiting.current = null;
    }, CHECK_MS);
  };
  const point = (next: Spot | null) => {
    window.clearTimeout(check.current);
    check.current = undefined;
    waiting.current = null;
    setAt(next);
  };
  const rest = (next: Spot) => {
    const now = shown.current;
    const same = now?.id === next.id && now.verdict === next.verdict && Boolean(now.place) === Boolean(next.place);
    waiting.current = same ? null : next;
    if (!same && check.current === undefined) watch({ ...pointer.current });
  };
  /** The place or the row under the pointer. */
  const spotAt = (target: EventTarget): Spot | null => {
    if (!(target instanceof Element)) return null;
    const rule = target.closest<HTMLElement>('[data-rule]')?.dataset.rule;
    const found = checks.find((item) => item.id === rule);
    if (!found) return null;
    const option = target.closest<HTMLElement>('[data-option]')?.dataset.option as ChecklistVerdict | undefined;
    return option ? { id: found.id, verdict: option, place: true } : { id: found.id, verdict: verdictOf(found) };
  };
  useEffect(
    () => () => {
      window.clearTimeout(check.current);
      window.clearTimeout(gone.current);
    },
    [],
  );
  const lit = at?.id ?? null;
  const onLightNow = useRef(onLight);
  onLightNow.current = onLight;
  useEffect(() => {
    onLightNow.current?.(lit);
  }, [lit]);

  // Only what a person changed is kept. Every other rule keeps the agent's verdict.
  const changed = verdicts ?? own;
  const latest = useRef(changed);
  latest.current = changed;

  // Sent: the grid fades, then the card eases to the height of the success state, which rises in.
  const card = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(sent);
  // The height of the card, set only while one view gives way to the other.
  const [pin, setPin] = useState<number>();
  const wasSent = useRef(sent);
  // Where the keyboard goes when what holds it folds away or is replaced: the success state, or the row just opened.
  const refocus = useRef<string | null>(null);

  useEffect(() => {
    if (wasSent.current === sent) return;
    wasSent.current = sent;
    const node = card.current;
    if (!sent || still || !node || reducedMotion()) {
      setDone(sent);
      setPin(undefined);
      return;
    }
    setPin(node.offsetHeight);
    const timer = window.setTimeout(() => setDone(true), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [sent, still]);

  useLayoutEffect(() => {
    const node = card.current;
    if (!done || pin === undefined || !node) return;
    const held = node.style.height;
    node.style.height = 'auto';
    const target = node.offsetHeight;
    node.style.height = held;
    // The old height is drawn first, so the change to the new one eases.
    void node.offsetHeight;
    setPin(target);
    const timer = window.setTimeout(() => setPin(undefined), SETTLE_MS);
    return () => window.clearTimeout(timer);
    // Runs once, when the success state takes the place of the grid.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it sets pin itself, so following pin would measure again mid-ease.
  }, [done]);

  useEffect(() => {
    const want = refocus.current;
    const node = card.current;
    if (!want || !node) return;
    const target = node.querySelector<HTMLElement>(want === 'done' ? '.cr-done' : `[data-rule="${want}"] .cr-name`);
    if (!target) return;
    refocus.current = null;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !node.contains(focused)) return;
    target.focus({ preventScroll: true });
  }, [done, open]);

  const verdictOf = (check: ChecklistItem) => changed[check.id] ?? check.verdict;
  const noteOf = (check: ChecklistItem) => notes[check.id] ?? check.note ?? '';
  const count = (verdict: ChecklistVerdict) => checks.filter((check) => verdictOf(check) === verdict).length;
  const flagged = checks.filter((check) => flags(verdictOf(check)));
  const noted = flagged.filter((check) => noteOf(check).trim() !== '');

  const give = (check: ChecklistItem, verdict: ChecklistVerdict) => {
    if (sent) return;
    // From the latest map, so two quick presses both count. The agent's own verdict is not a change,
    // and a second press on a verdict a person gave takes it back.
    const next = { ...latest.current };
    if (verdict === check.verdict || next[check.id] === verdict) delete next[check.id];
    else next[check.id] = verdict;
    latest.current = next;
    if (verdicts === undefined) setOwn(next);
    onVerdictsChange?.(next);
    // A fail or a question has something to say, so its row opens on the note.
    if (flags(next[check.id] ?? check.verdict)) setOpen(check.id);
  };

  const send = () => {
    if (sent || live) return;
    if (card.current?.contains(document.activeElement)) refocus.current = 'done';
    onSend?.(
      Object.fromEntries(checks.map((check) => [check.id, verdictOf(check)])),
      Object.fromEntries(noted.map((check) => [check.id, noteOf(check)])),
    );
  };

  // 1 to 4 give the open rule its verdict. The arrows open the rule above or below.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).tagName === 'TEXTAREA') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const index = checks.findIndex((check) => check.id === open);
    const number = Number(event.key);
    if (index >= 0 && number >= 1 && number <= 4) {
      event.preventDefault();
      give(checks[index]!, VERDICTS[number - 1]!);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const to =
        index < 0 ? (event.key === 'ArrowDown' ? 0 : checks.length - 1) : index + (event.key === 'ArrowDown' ? 1 : -1);
      if (to < 0 || to >= checks.length) return;
      event.preventDefault();
      if ((event.target as HTMLElement).closest('.cr-body')) refocus.current = checks[to]!.id;
      setOpen(checks[to]!.id);
    }
  };

  const status =
    flagged.length > 0
      ? { kind: 'flagged', text: words.flagged(flagged.length) }
      : { kind: 'clear', text: words.allClear };
  const main =
    noted.length > 0 ? { kind: 'with', text: words.sendWith(noted.length) } : { kind: 'plain', text: words.send };

  const frame = {
    ref: card,
    className: 'cr',
    'data-still': still,
    'data-checking': Boolean(live),
    'data-leaving': sent && !done,
    'data-moving': pin !== undefined,
    style: { '--cr-n': checks.length, height: pin } as CSSProperties,
  };

  // Sent: the house empty state. A check in a circle, a title, one line under it.
  if (done) {
    return (
      <div {...frame}>
        <div className="cr-done" role="status" tabIndex={-1}>
          <span className="cr-done-icon" aria-hidden>
            <Check />
          </span>
          <div className="cr-done-text">
            <p className="cr-done-title">{words.sentTitle}</p>
            <p className="cr-done-body">{words.sentBody(noted.length)}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div {...frame} onKeyDown={onKeyDown}>
      <div className="cr-head">
        <div className="cr-heading">
          <div className="cr-title">{title}</div>
          {checking === undefined
            ? subtitle && <div className="cr-sub">{subtitle}</div>
            : (live || subtitle) && (
                <div className="cr-sub" role={live ? 'status' : undefined}>
                  <Swap value={live ?? subtitle ?? ''} shine={Boolean(live)} />
                </div>
              )}
        </div>
        {/* While the agent still checks there is no count to give: the pill waits, and comes in once it is done. */}
        <span
          className="cr-pill"
          role="status"
          data-kind={status.kind}
          data-away={Boolean(live)}
          aria-hidden={live ? true : undefined}
        >
          <Swap value={status.kind} text={status.text}>
            <Digits text={status.text} />
          </Swap>
        </span>
      </div>

      <div
        className="cr-grid"
        onMouseOver={back}
        onMouseMove={(event) => {
          back();
          const { clientX: x, clientY: y } = event;
          // The browser also sends a move when the page shifts under a still pointer. Only a move of the hand counts.
          if (x === pointer.current.x && y === pointer.current.y) return;
          pointer.current = { x, y };
          const spot = spotAt(event.target);
          if (spot) rest(spot);
        }}
        onMouseLeave={leave}
      >
        {/* The light down the column under the pointer. It slides from one column to the next. */}
        <span
          className="cr-band"
          data-on={Boolean(at)}
          data-verdict={lastAt.current}
          style={{ '--cr-at': VERDICTS.indexOf(lastAt.current) } as CSSProperties}
          aria-hidden
        />

        {/* The four verdicts are named once, with how many rules stand under each. */}
        <div className="cr-grid-head" aria-hidden>
          <span />
          {VERDICTS.map((verdict) => (
            <span
              key={verdict}
              className="cr-col"
              data-verdict={verdict}
              data-some={count(verdict) > 0}
              data-lit={at?.verdict === verdict}
            >
              <b>
                <Digits text={String(count(verdict))} />
              </b>
              {words[verdict]}
            </span>
          ))}
        </div>

        <ul className="cr-list">
          {checks.map((check, index) => {
            const verdict = verdictOf(check);
            const isOpen = open === check.id;
            const bodyId = `${base}-${check.id}`;
            return (
              <li
                key={check.id}
                className="cr-item"
                data-open={isOpen}
                data-lit={at?.id === check.id}
                data-rule={check.id}
                style={{ '--cr-i': index } as CSSProperties}
              >
                <div className="cr-line">
                  <button
                    type="button"
                    className="cr-name"
                    aria-expanded={isOpen}
                    aria-controls={bodyId}
                    onClick={() => setOpen(isOpen ? null : check.id)}
                  >
                    {check.name}
                    {/* Shows under the pointer, to say the row opens. It stays while the row is open, turned up. */}
                    <ChevronDown className="cr-chev" data-open={isOpen} aria-hidden />
                    {/* On a narrow card the columns are gone, so the row says its own verdict at its end. */}
                    <span className="cr-now" data-verdict={verdict}>
                      <span>{words[verdict]}</span>
                      <Mark verdict={verdict} yours={check.id in changed} />
                    </span>
                  </button>
                  <div className="cr-cells" role="group" aria-label={`${words.verdict}: ${check.name}`}>
                    {VERDICTS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        className="cr-cell"
                        aria-pressed={option === verdict}
                        aria-label={words[option]}
                        data-at={at?.place === true && at.id === check.id && at.verdict === option}
                        data-option={option}
                        data-tip={
                          option !== verdict
                            ? words.change(words[option])
                            : check.id in changed
                              ? words.back(words[check.verdict])
                              : words[option]
                        }
                        onFocus={(event) => {
                          if (!event.currentTarget.matches(':focus-visible')) return;
                          keyed.current = true;
                          point({ id: check.id, verdict: option, place: true });
                        }}
                        onBlur={() => {
                          if (!keyed.current) return;
                          keyed.current = false;
                          point(null);
                        }}
                        onClick={() => give(check, option)}
                      >
                        {option === verdict ? <Mark verdict={option} yours={check.id in changed} /> : <i />}
                      </button>
                    ))}
                  </div>
                </div>
                <Fold open={isOpen}>
                  <div id={bodyId} className="cr-body">
                    <p className="cr-reason">
                      {check.reason}
                      {check.source &&
                        (onSource ? (
                          <button type="button" className="cr-source" onClick={() => onSource(check.id)}>
                            {check.source}
                          </button>
                        ) : (
                          <span className="cr-source">{check.source}</span>
                        ))}
                    </p>
                    {/* The four verdicts as named keys. Shown on a narrow card and on touch screens,
                        where there are no columns to press and no pointer to hover with. */}
                    <div className="cr-choices" role="group" aria-label={`${words.verdict}: ${check.name}`}>
                      {VERDICTS.map((option) => (
                        <button
                          key={option}
                          type="button"
                          className="cr-choice"
                          data-verdict={option}
                          aria-pressed={option === verdict}
                          onClick={() => give(check, option)}
                        >
                          <span className="cr-choice-mark" aria-hidden>
                            <svg viewBox="0 0 12 12">
                              <path d={ICONS[option]} />
                            </svg>
                          </span>
                          {words[option]}
                        </button>
                      ))}
                    </div>
                    {/* The note the agent drafted for the other side. It can be edited in place. */}
                    <Fold open={flags(verdict)}>
                      <div className="cr-note-room">
                        <label className="cr-note">
                          <span>{words.note}</span>
                          <textarea
                            rows={2}
                            value={noteOf(check)}
                            placeholder={words.notePlaceholder}
                            readOnly={sent}
                            onChange={(event) => setNotes((all) => ({ ...all, [check.id]: event.target.value }))}
                          />
                        </label>
                      </div>
                    </Fold>
                  </div>
                </Fold>
              </li>
            );
          })}
        </ul>
      </div>

      {/* One key. The agent's verdicts stand unless changed, so it can always send, and it says what goes with it. */}
      <div className="cr-keys" inert={Boolean(live)}>
        <button type="button" className="cr-key" onClick={send}>
          <Swap value={main.kind} text={main.text}>
            <Digits text={main.text} />
          </Swap>
        </button>
      </div>
    </div>
  );
}
