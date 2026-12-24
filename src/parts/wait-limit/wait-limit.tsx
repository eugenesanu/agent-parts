'use client';

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import { RetryIcon } from '@/parts/kit/icons';
import { Button, CornerGlow, holdOnce, Loader, Shimmer, usePress } from '@/parts/kit/ui';

import './wait-limit.css';

/** One of the things a step sent out and waits for: a check, a quote, another agent. */
export interface WaitItem {
  id: string;
  /** What it is, in a word or two: "Page speed". */
  name: string;
  /** "left" is one the agent went on without. On a step that is done, one still "running" counts as left too. */
  state: 'running' | 'done' | 'left';
  /** The step in hand while it runs ("Testing 42 pages"), then what came of it ("2 issues"). */
  line?: string;
  /** What it found, a sentence each. With any, a press on its row opens them. */
  found?: string[];
}

/** A step that waits for things it does not control, and for how long. */
export interface Wait {
  items: WaitItem[];
  /** Seconds since the wait began. */
  elapsed: number;
  /** Seconds it waits at most. Then the app goes on: it sets the step to done. Leave it out for a wait with no end. */
  limit?: number;
}

export interface WaitStep {
  id: string;
  /** An icon for the kind of work, drawn on the step's tile. */
  icon: ReactNode;
  /** In the tense of its state: "Fix 3 issues", "Fixing 3 issues", "Fixed 3 issues". */
  text: string;
  state: 'queued' | 'running' | 'done';
  /** One quiet line under it, for example what came of it: "3 issues". */
  note?: string;
  wait?: Wait;
}

export interface WaitLimitProps {
  /** What the agent is doing, in one line and its own words: "I’m getting the shop ready for Friday." Once it is done, what there is now. */
  title: string;
  steps: WaitStep[];
  /** Goes on without what is still out. Return the request and the key takes no other press until it has settled. */
  onSkip?: (stepId: string) => void | Promise<unknown>;
  /** Sends what was left out again. The steps after it can go on meanwhile. */
  onRetry?: (stepId: string) => void | Promise<unknown>;
  /** How many steps show at once. A longer plan keeps the rest behind one line, which opens when the work gets there. */
  show?: number;
  /** Starts with what the step waits for open. */
  defaultOpen?: boolean;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  /** Under a step that waits: how many are back, then one of the three times below it. A small card says the time alone. */
  back: (back: number, total: number) => `${back} of ${total} back`,
  left: (time: string) => `${time} left`,
  soon: 'last minute',
  /** A wait with no limit. */
  soFar: (time: string) => `${time} so far`,
  /** Under a step whose wait is over. */
  allBack: (total: number) => `All ${total} back`,
  leftOut: (count: number) => `${count} left out`,
  /** Between two things said on one line. */
  comma: ', ',
  /** On the row of the one that was left out. */
  out: 'Left out',
  skip: 'Skip',
  retry: 'Try again',
  more: (count: number) => `${count} more steps`,
  /** What a step's tile says, for a screen reader. */
  queued: 'Not started',
  running: 'In progress',
  done: 'Done',
  /** Every time on the card. 130 is "3 min": it is the most it can take, so it rounds up. */
  time: span,
};

/** 130 is "3 min", 4000 is "1 h 7 min". */
function span(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return minutes % 60 === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** On the key of a card too small for its word. */
function SkipIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M3 3.7c0-.8.9-1.3 1.6-.8l5.9 4.3c.5.4.5 1.2 0 1.6l-5.9 4.3c-.7.5-1.6 0-1.6-.8V3.7Z" />
      <rect x="11.5" y="2.75" width="2" height="10.5" rx="1" />
    </svg>
  );
}

/** The words of a line that opens. The chevron is tied to the last word: it never stands on a line of its own. */
function LineWords({ children }: { children: ReactNode }) {
  return (
    <span className="wl-line-words">
      {children}
      <span className="wl-end">
        {'\u00a0'}
        <ChevronDown className="wl-chev" aria-hidden />
      </span>
    </span>
  );
}

/** What a step waits for. Once the step is done, whatever has not come back was left out, whether the app says so or not. */
const itemsOf = ({ state, wait }: WaitStep): WaitItem[] =>
  (wait?.items ?? []).map((item) =>
    state === 'done' && item.state === 'running' ? { ...item, state: 'left' as const } : item,
  );
/** A clock that runs behind, or a number that is not one, never reaches the card. */
const seconds = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0);

/** What is still out first, then what found something, then the rest. */
const rank = (item: WaitItem) => (item.state !== 'done' ? 0 : item.found?.length ? 1 : 2);
const ranked = (items: WaitItem[]) => [...items].sort((a, b) => rank(a) - rank(b)).map((item) => item.id);

/** One thing the step waits for. With something found, the row is a key that opens it. */
function ItemRow({ item, words }: { item: WaitItem; words: typeof WORDS }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const found = item.state === 'done' ? (item.found ?? []) : [];
  const line = item.state === 'left' ? words.out : item.line;
  const body = (
    <>
      <span className="wl-item-name">{item.name}</span>
      {found.length > 0 && <ChevronDown className="wl-chev" aria-hidden />}
      {line && (
        <Shimmer key={`${item.state}-${line}`} on={item.state === 'running'} className="wl-item-line">
          {line}
        </Shimmer>
      )}
    </>
  );
  if (found.length === 0)
    return (
      <li className="wl-item" data-state={item.state}>
        <div className="wl-item-row">{body}</div>
      </li>
    );
  return (
    <li className="wl-item" data-state="found">
      <button
        type="button"
        className="wl-item-row"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {body}
      </button>
      <div id={id} className="wl-fold" data-open={open} inert={!open}>
        <div className="wl-fold-in">
          <ul className="wl-found">
            {found.map((one, index) => (
              <li key={index}>{one}</li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

interface StepRowProps {
  step: WaitStep;
  /** The last one has no line down to a next step. */
  last: boolean;
  defaultOpen: boolean;
  words: typeof WORDS;
  onSkip: WaitLimitProps['onSkip'];
  onRetry: WaitLimitProps['onRetry'];
}

/** One step: its tile, its words, and what it waits for. */
function StepRow({ step, last, defaultOpen, words, onSkip, onRetry }: StepRowProps) {
  const { state, note } = step;
  const items = itemsOf(step);
  // With nothing to wait for it is a step like the others.
  const wait = items.length > 0 ? step.wait : undefined;
  const back = items.filter((item) => item.state === 'done').length;
  const out = items.filter((item) => item.state === 'running').length;
  const left = items.filter((item) => item.state === 'left').length;
  const running = state === 'running';

  // The rows keep the order they had when the list opened: one that comes back meanwhile changes in its place.
  const [open, setOpen] = useState(defaultOpen);
  const [order, setOrder] = useState(() => ranked(items));
  if (open && order.length === 0 && items.length > 0) setOrder(ranked(items));
  const rows = [
    ...order.flatMap((id) => items.find((item) => item.id === id) ?? []),
    ...items.filter((item) => !order.includes(item.id)),
  ];
  const toggle = () => {
    if (!open) setOrder(ranked(items));
    setOpen(!open);
  };
  const listId = useId();

  // One key, in one place: go on without what is out, and once that is done, send it again.
  const act = running && onSkip && out > 0 ? 'skip' : state === 'done' && onRetry && left > 0 ? 'retry' : null;
  const press = usePress(act);
  const line = useRef<HTMLButtonElement>(null);
  const held = useRef(false);
  // The key goes when the last one comes back. If it held the keyboard, the line under the step takes it.
  useLayoutEffect(() => {
    if (act || !held.current) return;
    held.current = false;
    const at = document.activeElement;
    if (!at || at === document.body) line.current?.focus({ preventScroll: true });
  }, [act]);

  const elapsed = seconds(wait?.elapsed ?? 0);
  const limit = wait?.limit !== undefined && Number.isFinite(wait.limit) ? seconds(wait.limit) : undefined;
  const rest = limit === undefined ? undefined : Math.max(0, limit - elapsed);
  // What a small card leaves out is in a span of its own.
  let under: ReactNode = note;
  if (wait && running) {
    const count = words.back(back, items.length);
    // Time left rounds up, time spent rounds down. With nothing still out, or no minute gone, the count says it all.
    const time =
      out === 0 || (rest === undefined && elapsed < 60)
        ? null
        : rest === undefined
          ? words.soFar(words.time(Math.floor(elapsed / 60) * 60))
          : rest < 60
            ? words.soon
            : words.left(words.time(rest));
    under = time ? (
      <>
        <span className="wl-extra">{count + words.comma}</span>
        {time}
      </>
    ) : (
      count
    );
  } else if (wait && state === 'done') {
    under =
      left > 0 ? (
        <>
          {words.leftOut(left)}
          {note && <span className="wl-extra">{words.comma + note}</span>}
        </>
      ) : (
        note || words.allBack(items.length)
      );
  }

  // The line down to the next step is the clock: once it is full, the agent goes on.
  const fill = state === 'done' ? 1 : limit === undefined ? 0 : limit > 0 ? Math.min(1, elapsed / limit) : 1;

  return (
    <li className="wl-step" data-state={state} data-left={left > 0 && !running}>
      <span className="wl-tile" aria-hidden>
        <span className="wl-icon">{step.icon}</span>
        <svg className="wl-check" viewBox="0 0 12 12">
          <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
        </svg>
        <Loader on={running} size="small" tone="colour" />
      </span>
      {!last && wait && state !== 'queued' && (
        <span className="wl-track" data-clock={running && rest !== undefined} aria-hidden>
          <i style={{ '--wl-fill': fill } as CSSProperties} />
        </span>
      )}
      <div className="wl-body">
        <div className="wl-row">
          <div className="wl-words">
            <Shimmer key={step.text} on={running} className="wl-text">
              {step.text}
            </Shimmer>
            <span className="kit-sr">{`, ${words[state]}`}</span>
            {under && wait && (
              <button
                ref={line}
                type="button"
                className="wl-under wl-line"
                aria-expanded={open}
                aria-controls={listId}
                onClick={toggle}
              >
                <LineWords>{under}</LineWords>
              </button>
            )}
            {under && !wait && <span className="wl-under">{under}</span>}
          </div>
          {act && (
            <Button
              size="small"
              className="wl-key"
              aria-label={`${words[act]}: ${step.text}`}
              onFocus={() => {
                held.current = true;
              }}
              onBlur={() => {
                held.current = false;
              }}
              onClick={(event) => press(event, () => (act === 'skip' ? onSkip : onRetry)?.(step.id))}
            >
              <span key={act} className="wl-key-words">
                {words[act]}
              </span>
              <span className="wl-key-icon" aria-hidden>
                {act === 'skip' ? <SkipIcon /> : <RetryIcon />}
              </span>
            </Button>
          )}
        </div>
        {wait && (
          <div id={listId} className="wl-fold" data-open={open && Boolean(under)} inert={!open || !under}>
            <div className="wl-fold-in">
              <ul className="wl-items">
                {rows.map((item) => (
                  <ItemRow key={item.id} item={item} words={words} />
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * What the agent is doing, in one line, and its steps under it, each with an icon on a tile. A light runs round the
 * tile of the step in hand. A step can wait for things the agent does not control, for so long and no longer: the line
 * down to the next step fills as the time runs, and when it is full the agent goes on and says what it left out. The
 * person can skip the wait, send again what was left out, and open what came back.
 */
export function WaitLimit({
  title,
  steps,
  onSkip,
  onRetry,
  show = 5,
  defaultOpen = false,
  words: ownWords,
  still = false,
}: WaitLimitProps) {
  const words = { ...WORDS, ...ownWords };
  // A plan can grow while it runs. A step that has begun in plain view stays there, it never goes behind the line.
  const plan = steps[0]?.id;
  const [held, setHeld] = useState({ plan, shown: 0, title });
  const begun =
    held.plan === plan ? steps.slice(0, held.shown).findLastIndex((step) => step.state !== 'queued') + 1 : 0;
  const inView = Math.max(show, begun);
  // One step alone is not worth a line that hides it: the line takes the same room.
  const cut = steps.length > inView + 1 ? inView : steps.length;
  // The longest title so far keeps its room, so a shorter one at the end does not pull the keys up.
  const longest = held.plan === plan && held.title.length > title.length ? held.title : title;
  if (held.plan !== plan || held.shown !== cut || held.title !== longest) setHeld({ plan, shown: cut, title: longest });
  const rest = steps.slice(cut);
  const inRest = rest.some((step) => step.state !== 'queued');
  const [ownRest, setOwnRest] = useState<boolean | null>(null);
  // Closed by hand or not, it opens when the work gets there. After that it is the person's again.
  const [wasInRest, setWasInRest] = useState(inRest);
  if (wasInRest !== inRest) {
    setWasInRest(inRest);
    setOwnRest(null);
  }
  const restOpen = ownRest ?? inRest;
  const restId = useId();

  const working = steps.some((step) => step.state === 'running');
  // What a screen reader hears, each once as it changes: the step in hand, or the last one when all is done…
  const inHand = steps.every((step) => step.state === 'done')
    ? steps.slice(-1)
    : steps.filter((step) => step.state === 'running');
  // …and what was left out on the way, in a line of its own, so the next step does not say it again.
  const missing = steps.flatMap((step) => {
    const left = step.state === 'done' ? itemsOf(step).filter((item) => item.state === 'left').length : 0;
    return left > 0 ? `${step.text}${words.comma}${words.leftOut(left)}.` : [];
  });

  const row = (step: WaitStep, last: boolean) => (
    <StepRow
      key={step.id}
      step={step}
      last={last}
      defaultOpen={defaultOpen}
      words={words}
      onSkip={onSkip}
      onRetry={onRetry}
    />
  );

  return (
    <div className="wl" data-still={still} onKeyDown={holdOnce}>
      <CornerGlow on={working} />
      <p className="wl-title">
        <span key={title} className="wl-title-words">
          {title}
        </span>
        {longest !== title && (
          <span className="wl-title-room" aria-hidden>
            {longest}
          </span>
        )}
      </p>
      <ol className="wl-steps">{steps.slice(0, cut).map((step, index) => row(step, index === steps.length - 1))}</ol>
      {rest.length > 0 && (
        <>
          <button
            type="button"
            className="wl-under wl-line wl-more"
            aria-expanded={restOpen}
            aria-controls={restId}
            onClick={() => setOwnRest(!restOpen)}
          >
            <LineWords>{words.more(rest.length)}</LineWords>
          </button>
          <div id={restId} className="wl-fold" data-open={restOpen} inert={!restOpen}>
            <div className="wl-fold-in">
              <ol className="wl-steps wl-rest" start={cut + 1}>
                {rest.map((step, index) => row(step, index === rest.length - 1))}
              </ol>
            </div>
          </div>
        </>
      )}
      <span className="kit-sr" role="status">
        {inHand.map((step) => `${step.text}.`).join(' ')}
      </span>
      <span className="kit-sr" role="status">
        {missing.join(' ')}
      </span>
    </div>
  );
}
