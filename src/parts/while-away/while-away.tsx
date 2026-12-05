'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, ChevronDown, Undo2, X } from 'lucide-react';
import './while-away.css';

/** "done": it did these on its own and they stay. "undoable": undo is still open. "waiting": it stopped for a person. */
export type AwayTierKind = 'done' | 'undoable' | 'waiting';
export type AwayDecision = 'approved' | 'declined';

export interface AwayChange {
  id: string;
  /** What changed, in one line: "Added Ops lead to Spec: Onboarding". */
  what: string;
  /** What set it off: "Personas doc edited by Sam". */
  cause: string;
  /** When: "Sun 21:08". */
  when: string;
  /** In the undoable tier: taken back. */
  undone?: boolean;
  /** In the waiting tier: the person's answer. */
  decision?: AwayDecision;
}

export interface AwayTier {
  id: string;
  kind: AwayTierKind;
  /** "Did on its own", "Can still be undone", "Waits for you". */
  name: string;
  icon: ReactNode;
  /** Newest first. A tier with none is left out. */
  changes: AwayChange[];
}

export interface WhileAwayProps {
  title: string;
  /** How long the person was away, for the corner: "3 days". */
  away: string;
  /** The agent's one sentence on what matters. Typed in. */
  summary: string;
  /** The day the person left, for the calm card: "Friday". */
  since: string;
  tiers: AwayTier[];
  /** The tier whose list is open. One at a time. */
  open: string | null;
  onOpen: (tier: string | null) => void;
  /** Undo, and Redo on a change already taken back. */
  onUndo: (change: string) => void;
  onDecide: (change: string, decision: AwayDecision) => void;
  /** Marked as seen. What still waits stays on the card until it is answered. */
  seen: boolean;
  onSeen: () => void;
  /** False while the agent puts the summary together: the skeleton holds the place of what it will say. */
  read?: boolean;
  /** How many changes a long list shows before "Show N more". */
  first?: number;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  quiet: (since: string) => `Nothing changed since ${since}`,
  caught: 'All caught up',
  seen: 'Mark as seen',
  undo: 'Undo',
  redo: 'Redo',
  approve: 'Approve',
  decline: 'Decline',
  approved: 'Approved by you',
  declined: 'Declined by you',
  answered: 'Answered by you',
  allUndone: (count: number) => (count === 1 ? 'Undone by you' : `All ${count} undone by you`),
  more: (count: number) => `Show ${count} more`,
  fewer: 'Show fewer',
};
type Words = typeof WORDS;

/** How long the pressed answer holds the row before it settles. */
const BEAT_MS = 620;

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Typed({ text, wait = 0 }: { text: string; wait?: number }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <span key={text} className="wa-typed">
      <span className="wa-sr">{text}</span>
      <span aria-hidden style={{ '--wa-tick': `${tick}ms`, '--wa-wait': `${wait}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="wa-letter" style={{ '--wa-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Something that changes from one thing to another in place, the way the house skeleton hands over to content:
 * both layers fade across each other in 250ms, the one leaving going a touch soft. Nothing slides.
 */
function Line({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const [now, setNow] = useState({ id, turn: 0 });
  const [gone, setGone] = useState<ReactNode>(null);
  const last = useRef<ReactNode>(children);
  if (id !== now.id) {
    setGone(last.current);
    setNow({ id, turn: now.turn + 1 });
  }
  useLayoutEffect(() => {
    last.current = children;
  });
  return (
    <span className={`wa-line ${className ?? ''}`}>
      {gone !== null && (
        <span
          key={`gone-${now.turn}`}
          className="wa-line-gone"
          aria-hidden
          // Once faded it goes, so a skeleton inside it stops shimmering.
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === 'wa-conceal') setGone(null);
          }}
        >
          {gone}
        </span>
      )}
      <span key={now.turn} className="wa-line-now" data-fresh={now.turn > 0}>
        {children}
      </span>
    </span>
  );
}

/** Room that opens and closes. A span inside a button, a div everywhere else. */
function Fold({ open, children, inline = false }: { open: boolean; children: ReactNode; inline?: boolean }) {
  const Tag = inline ? 'span' : 'div';
  return (
    <Tag className="wa-fold" data-open={open}>
      <Tag className="wa-fold-in" inert={!open}>
        {children}
      </Tag>
    </Tag>
  );
}

function Bone({ width }: { width: number | string }) {
  return <span className="wa-bone" style={{ width }} aria-hidden />;
}

/** A check that draws itself. */
function DrawnCheck() {
  return (
    <span className="wa-check" aria-hidden>
      <svg viewBox="0 0 20 20">
        <path d="M5.8 10.4l2.9 2.9 5.6-6.2" pathLength={1} />
      </svg>
    </span>
  );
}

interface TierView {
  name: string;
  count: number;
  note: string;
  /** "waits" is the card's one amber mark. */
  tone: 'plain' | 'waits' | AwayDecision;
}

/** What a tier's row says: its name, how many, and the latest change. Taken back or answered, they stop counting. */
function viewOf(tier: AwayTier, beat: string | null, words: Words): TierView {
  const { kind, changes } = tier;
  const latest = changes[0];
  if (kind === 'undoable') {
    const left = changes.filter((change) => !change.undone);
    return {
      name: tier.name,
      count: left.length,
      note: left[0]?.what ?? words.allUndone(changes.length),
      tone: 'plain',
    };
  }
  if (kind === 'waiting') {
    const left = changes.filter((change) => !change.decision || change.id === beat);
    if (left.length) return { name: tier.name, count: left.length, note: left[0]!.what, tone: 'waits' };
    const same = changes.every((change) => change.decision === latest!.decision);
    const decision = latest!.decision ?? 'approved';
    const name = !same ? words.answered : decision === 'approved' ? words.approved : words.declined;
    return { name, count: changes.length, note: latest!.what, tone: same ? decision : 'approved' };
  }
  return { name: tier.name, count: changes.length, note: latest?.what ?? '', tone: 'plain' };
}

/** Two keys of the same weight. The pressed one takes the row while the other gives its room up. */
function Answer({
  pick,
  words,
  onPick,
}: {
  pick: AwayDecision | null;
  words: Words;
  onPick: (decision: AwayDecision) => void;
}) {
  return (
    <div className="wa-keys" data-pick={pick ?? 'none'}>
      <div className="wa-slot">
        <button
          type="button"
          className="wa-key"
          data-verdict="approved"
          tabIndex={pick === 'declined' ? -1 : undefined}
          aria-hidden={pick === 'declined' || undefined}
          onClick={() => onPick('approved')}
        >
          {words.approve}
        </button>
      </div>
      <div className="wa-slot">
        <button
          type="button"
          className="wa-key"
          data-verdict="declined"
          tabIndex={pick === 'approved' ? -1 : undefined}
          aria-hidden={pick === 'approved' || undefined}
          onClick={() => onPick('declined')}
        >
          {words.decline}
        </button>
      </div>
    </div>
  );
}

interface ChangeRowProps {
  change: AwayChange;
  kind: AwayTierKind;
  /** More than one change in the tier: an answered one says its answer, since the row's name cannot. */
  shared: boolean;
  line: boolean;
  beat: string | null;
  words: Words;
  onUndo: (change: string) => void;
  onDecide: (change: string, decision: AwayDecision) => void;
}

function ChangeRow({ change, kind, shared, line, beat, words, onUndo, onDecide }: ChangeRowProps) {
  const { id, undone = false, decision } = change;
  const answered = Boolean(decision) && beat !== id;
  const said = answered && shared ? (decision === 'approved' ? words.approved : words.declined) : null;
  return (
    <div role="listitem" className="wa-change" data-line={line} data-undone={undone}>
      <div className="wa-change-row">
        <div className="wa-change-words">
          <span className="wa-what">{change.what}</span>
          {/* Taken back, a change folds to its first line: nothing else of it is left to read. */}
          <Fold open={!undone}>
            <Line id={said ?? 'cause'} className="wa-cause">
              {said ? `${said} · ${change.when}` : `${change.cause} · ${change.when}`}
            </Line>
          </Fold>
        </div>
        {kind === 'undoable' && (
          <button
            type="button"
            className="wa-undo"
            data-undone={undone}
            aria-label={`${undone ? words.redo : words.undo}: ${change.what}`}
            onClick={() => onUndo(id)}
          >
            <Undo2 aria-hidden />
            <Line id={undone ? 'redo' : 'undo'}>{undone ? words.redo : words.undo}</Line>
          </button>
        )}
      </div>
      {kind === 'waiting' && (
        <Fold open={!answered}>
          <Answer
            pick={beat === id ? (decision ?? null) : null}
            words={words}
            onPick={(picked) => onDecide(id, picked)}
          />
        </Fold>
      )}
    </div>
  );
}

interface TierRowProps {
  tier: AwayTier;
  view: TierView;
  open: boolean;
  shown: boolean;
  read: boolean;
  first: number;
  beat: string | null;
  words: Words;
  props: WhileAwayProps;
}

function TierRow({ tier, view, open, shown, read, first, beat, words, props }: TierRowProps) {
  const list = useId();
  const [all, setAll] = useState(false);
  const head = tier.changes.slice(0, first);
  const rest = tier.changes.slice(first);
  const shared = tier.changes.length > 1;
  const row = (change: AwayChange, index: number) => (
    <ChangeRow
      key={change.id}
      change={change}
      kind={tier.kind}
      shared={shared}
      line={index > 0}
      beat={beat}
      words={words}
      onUndo={props.onUndo}
      onDecide={props.onDecide}
    />
  );
  const icon = view.tone === 'approved' ? <Check /> : view.tone === 'declined' ? <X /> : tier.icon;

  return (
    <Fold open={shown}>
      <div
        className="wa-tier"
        data-id={tier.id}
        data-open={open}
        data-tone={view.tone}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return;
          props.onOpen(null);
          event.currentTarget.querySelector<HTMLElement>('.wa-row')?.focus();
        }}
      >
        <button
          type="button"
          className="wa-row"
          aria-expanded={open}
          aria-controls={list}
          tabIndex={read ? undefined : -1}
          onClick={() => props.onOpen(open ? null : tier.id)}
        >
          <span className="wa-disc" aria-hidden>
            <Line id={view.tone}>{icon}</Line>
          </span>
          <span className="wa-words">
            <Line id={view.name} className="wa-name">
              {view.name}
            </Line>
            {/* Open, the list says the latest change itself, so the line under the name steps aside. */}
            <Fold open={!open} inline>
              <Line id={read ? view.note : 'bone'} className="wa-note">
                {read ? view.note : <Bone width="62%" />}
              </Line>
            </Fold>
          </span>
          <span className="wa-count">{read ? <Digits text={String(view.count)} /> : <Bone width={18} />}</span>
          <ChevronDown className="wa-chev" aria-hidden />
        </button>
        <Fold open={open}>
          <div id={list} className="wa-list" role="list">
            {head.map(row)}
            {rest.length > 0 && (
              <>
                <Fold open={all}>{rest.map((change, index) => row(change, head.length + index))}</Fold>
                <button type="button" className="wa-more" aria-expanded={all} onClick={() => setAll(!all)}>
                  <Line id={all ? 'fewer' : 'more'}>{all ? words.fewer : words.more(rest.length)}</Line>
                  <ChevronDown className="wa-chev" aria-hidden />
                </button>
              </>
            )}
          </div>
        </Fold>
      </div>
    </Fold>
  );
}

/**
 * What an agent did while a person was away, for the moment they come back. The agent's one sentence on what
 * matters, then three rows in the tiers of risk: what it did on its own, what can still be undone, and what waits for
 * the person, each with a count and its latest change. A row opens to its list: what changed, what set it off, when,
 * and Undo while undo is still open. "Mark as seen" eases the card down to "All caught up", or to what still waits.
 */
export function WhileAway(props: WhileAwayProps) {
  const { title, away, summary, since, open, seen, read = true, first = 4, still = false } = props;
  const words = { ...WORDS, ...props.words };
  const tiers = props.tiers.filter((tier) => tier.changes.length > 0);
  const quiet = tiers.length === 0;
  const card = useRef<HTMLElement>(null);
  const engaged = useRef(false);
  const [beat, setBeat] = useState<string | null>(null);
  const timer = useRef(0);
  // An answered row folds away, so the keyboard goes on to the next one that waits, or to its tier.
  const answered = useRef<{ tier: string; decision: AwayDecision } | null>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const views = tiers.map((tier) => viewOf(tier, beat, words));
  const waits = views.some((view) => view.tone === 'waits');
  const caught = seen && !waits && !quiet;
  const shownOf = (index: number) => !seen || views[index]!.tone === 'waits';

  const decide = (change: string, decision: AwayDecision) => {
    if (beat) return;
    const tier = tiers.find((item) => item.changes.some((one) => one.id === change));
    if (tier && card.current?.contains(document.activeElement)) answered.current = { tier: tier.id, decision };
    setBeat(change);
    props.onDecide(change, decision);
    timer.current = window.setTimeout(() => setBeat(null), still ? 0 : BEAT_MS);
  };

  useEffect(() => {
    const want = answered.current;
    const node = card.current;
    if (beat || !want || !node) return;
    answered.current = null;
    const active = document.activeElement;
    if (active !== document.body && !node.contains(active)) return;
    const free = (item: HTMLElement | null) => Boolean(item && !item.closest('[inert]'));
    const tier = node.querySelector(`.wa-tier[data-id="${want.tier}"]`);
    const keys = [...(tier?.querySelectorAll<HTMLElement>(`.wa-key[data-verdict="${want.decision}"]`) ?? [])];
    const rows = [...node.querySelectorAll<HTMLElement>('.wa-row')];
    const target = [
      ...keys,
      tier?.querySelector<HTMLElement>('.wa-row') ?? null,
      node.querySelector<HTMLElement>('.wa-caught'),
      ...rows,
    ].find(free);
    target?.focus({ preventScroll: true });
  }, [beat]);

  // Marked as seen: a person working in the card lands on what still waits, or on the line that says all is seen.
  const wasSeen = useRef(seen);
  useEffect(() => {
    const before = wasSeen.current;
    wasSeen.current = seen;
    if (before || !seen || quiet || !engaged.current || still) return;
    const target = waits ? '.wa-tier[data-tone="waits"] .wa-row' : '.wa-caught';
    window.setTimeout(() => card.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true }), 80);
  }, [seen, waits, quiet, still]);

  return (
    <section
      ref={card}
      className="wa"
      data-still={still}
      aria-label={title}
      onPointerDownCapture={() => (engaged.current = true)}
      onKeyDownCapture={() => (engaged.current = true)}
    >
      <header className="wa-head">
        <div className="wa-title">{title}</div>
        {!quiet && (
          <span className="wa-pill" data-gone={caught} aria-hidden={caught || undefined}>
            {away}
          </span>
        )}
      </header>

      {quiet ? (
        <p className="wa-calm">
          <Typed text={words.quiet(since)} />
        </p>
      ) : (
        <>
          <Fold open={!seen}>
            <p className="wa-lead">
              <Line id={read ? 'summary' : 'bones'}>
                {read ? (
                  <Typed text={summary} />
                ) : (
                  <span className="wa-bones">
                    <Bone width="100%" />
                    <Bone width="58%" />
                  </span>
                )}
              </Line>
            </p>
          </Fold>

          <div className="wa-tiers">
            {tiers.map((tier, index) => (
              <TierRow
                key={tier.id}
                tier={tier}
                view={views[index]!}
                open={open === tier.id && shownOf(index)}
                shown={shownOf(index)}
                read={read}
                first={first}
                beat={beat}
                words={words}
                props={{ ...props, onDecide: decide }}
              />
            ))}
          </div>

          <Fold open={read && !seen}>
            <div className="wa-foot">
              <button type="button" className="wa-seen" onClick={props.onSeen}>
                {words.seen}
              </button>
            </div>
          </Fold>

          {/* Seen, and nothing waits: the card eases down to one quiet line. */}
          <Fold open={caught}>
            <div className="wa-caught" role="status" tabIndex={-1}>
              {caught && (
                <>
                  <DrawnCheck />
                  <Typed text={words.caught} wait={200} />
                </>
              )}
            </div>
          </Fold>
        </>
      )}
    </section>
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
    <span className="wa-roll" style={{ '--wa-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="wa-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="wa-roll-now" data-fresh={now.turn > 0}>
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
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? <Digit key={place} value={piece} /> : <span key={place}>{piece}</span>;
      })}
    </>
  );
}
