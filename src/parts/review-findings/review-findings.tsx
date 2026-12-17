'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './review-findings.css';

export type Phase = 'choosing' | 'fixing' | 'stopping' | 'stopped' | 'done';
export type FindingState = 'waiting' | 'fixing' | 'fixed' | 'skipped';
export type LevelTone = 'red' | 'amber' | 'plain';

/** One step on the scale of how bad a finding is. */
export interface SeverityLevel {
  /** What a finding names in `severity`: "critical". */
  id: string;
  /** Said at the end of its findings' rows: "Critical". */
  name: string;
  /** The colour of that word. Left out: the worst level is red, the mildest plain, the ones between amber. */
  tone?: LevelTone;
}

export interface Finding {
  id: string;
  /** What is wrong, in one line: "Refund total counts partial refunds in full". */
  title: string;
  /** Where it is: "refunds/summary.ts". */
  file: string;
  /** How bad it is: the id of a level, "critical", "bug" or "nit" unless you give your own levels. */
  severity?: string;
  /** What is wrong and what the fix does, in a sentence or two. Shown when the row is opened. */
  detail?: string;
  /** Where its fix stands, once fixing has begun. A finding that was not picked is "skipped". */
  state?: FindingState;
  /** What the fix changed, shown once it is fixed: "+6 −2". */
  result?: string;
}

export interface ReviewFindingsProps {
  /** Without it, `words.title`. */
  title?: string;
  findings: Finding[];
  /**
   * The scale, worst first. Findings are listed in this order, each with its level's name in its colour. Without it,
   * critical, bug and nit, named by `words.levels`.
   */
  levels?: SeverityLevel[];
  phase: Phase;
  /** The ids picked to be fixed. Leave out to let the part keep them. It starts with all of them picked. */
  selected?: string[];
  defaultSelected?: string[];
  onSelectedChange?: (ids: string[]) => void;
  /** The id of the finding whose detail starts open. */
  defaultOpen?: string;
  /**
   * Called with the ids to fix: the picked ones at first, the ones still waiting after a stop. It may return a promise:
   * the key waits until it settles, or until the phase changes.
   */
  onApply?: (ids: string[]) => void | Promise<unknown>;
  /** It may return a promise, as onApply does. */
  onStop?: () => void | Promise<unknown>;
  /** Give it to show the second button, which opens the findings or the changes in your own diff view. */
  onReview?: () => void;
  words?: Partial<Omit<typeof WORDS, 'levels'>> & { levels?: Partial<typeof WORDS.levels> };
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  title: 'Code review',
  /** The names of the levels used when no `levels` are given. */
  levels: { critical: 'Critical', bug: 'Bug', nit: 'Nit' },
  findings: (count: number) => `${count} ${count === 1 ? 'finding' : 'findings'}`,
  fixing: (at: number, total: number) => `Fixing ${at} of ${total}`,
  stopping: 'Stopping',
  stopped: (fixed: number, total: number) => `${fixed} of ${total} fixed`,
  fixed: (count: number) => `${count} fixed`,
  /** The main button reads "Fix all 5", or "Fix 4" once something is left out. The number comes last. */
  fix: 'Fix',
  all: 'all',
  /** Puts that button's pieces in order: the word, " all" or nothing, a space, the number. */
  fixLine: (fix: ReactNode, all: ReactNode, count: ReactNode): ReactNode[] => [fix, all, ' ', count],
  none: 'Pick what to fix',
  rest: (count: number) => (count === 1 ? 'Fix the last one' : `Fix the other ${count}`),
  stop: 'Stop',
  walk: 'Walk through',
  review: 'Review changes',
  skipped: (count: number) => `${count} left as ${count === 1 ? 'it is' : 'they are'}`,
  details: 'Details',
};

/** How long the box of a swapped text holds a set width, in ms: the time it takes to ease to the new one. */
const FIT_MS = 320;

/**
 * Swaps one text for another kind of text: the old one leaves upward as the new one rises in,
 * and the box eases to the new width so nothing beside it jumps.
 * `value` names the kind. While it stays the same nothing swaps, so a number inside can roll by itself.
 */
function Swap({ value, text, children }: { value: string; text?: string; children?: ReactNode }) {
  const said = text ?? value;
  const [now, setNow] = useState({ value, said, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  // The box has a set width only while one text gives way to another. A change inside the same text sets its own.
  const [fitting, setFitting] = useState(false);
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone(now.said);
    setNow({ value, said, turn: now.turn + 1 });
    setFitting(true);
  } else if (said !== now.said) {
    setNow({ ...now, said });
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
    <span className="rf-swap" style={fitting && wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="rf-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} ref={node} className="rf-swap-now" data-fresh={now.turn > 0}>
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
    <span className="rf-roll" style={{ '--rf-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="rf-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="rf-roll-now" data-fresh={now.turn > 0}>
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

function Fold({ open, wide = false, children }: { open: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <div className="rf-fold" data-open={open} data-wide={wide}>
      <div className="rf-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

export function ReviewFindings({
  title: ownTitle,
  findings,
  levels: ownLevels,
  phase,
  selected,
  defaultSelected,
  onSelectedChange,
  defaultOpen,
  onApply,
  onStop,
  onReview,
  words: ownWords,
  still = false,
}: ReviewFindingsProps) {
  const words = { ...WORDS, ...ownWords, levels: { ...WORDS.levels, ...ownWords?.levels } };
  const title = ownTitle ?? words.title;
  const levels = ownLevels ?? [
    { id: 'critical', name: words.levels.critical },
    { id: 'bug', name: words.levels.bug },
    { id: 'nit', name: words.levels.nit },
  ];
  const ids = findings.map((finding) => finding.id);
  // The part keeps only what the person changed, so findings that arrive later start as the first ones did.
  const [changed, setChanged] = useState<string[]>([]);
  // The findings whose detail is open. Opening one leaves the others as they are, so no row above it shuts and moves it.
  const [open, setOpen] = useState<string[]>(() => (defaultOpen ? [defaultOpen] : []));
  // Whether the findings that were left out are open to read.
  const [leftOpen, setLeftOpen] = useState(false);
  // A press on the main button with nothing picked lights the boxes once, to show where to go.
  const [nudge, setNudge] = useState(0);
  const base = useId();

  const choosing = phase === 'choosing';
  // Only ids still in the list count, so a refreshed list never leaves a key that fixes nothing.
  const picked =
    selected?.filter((id) => ids.includes(id)) ??
    ids.filter((id) => (defaultSelected?.includes(id) ?? true) !== changed.includes(id));
  const working = phase === 'fixing' || phase === 'stopping';

  // Worst first. A finding that names no level, or one that is not on the scale, comes last and carries no word.
  const rank = (finding: Finding) => {
    const at = levels.findIndex((level) => level.id === finding.severity);
    return at < 0 ? levels.length : at;
  };
  const listed = findings
    .map((finding, index) => ({ finding, index }))
    .sort((a, b) => rank(a.finding) - rank(b.finding) || a.index - b.index)
    .map(({ finding }) => finding);

  const inRun = listed.filter((finding) => finding.state && finding.state !== 'skipped');
  const fixed = inRun.filter((finding) => finding.state === 'fixed').length;
  const waiting = listed.filter((finding) => finding.state === 'waiting' || finding.state === 'fixing');
  const skipped = choosing ? 0 : listed.length - inRun.length;
  // What was left out stays drawn while its line folds away.
  const left = choosing ? [] : listed.filter((finding) => !finding.state || finding.state === 'skipped');
  const leftShown = useRef(left);
  if (left.length > 0) leftShown.current = left;
  // The number beside the title: the findings still open. It falls as the fixes land and leaves at none.
  const unfixed = listed.length - fixed;
  const unfixedShown = useRef(unfixed);
  if (unfixed > 0) unfixedShown.current = unfixed;

  const flip = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  const toggle = (id: string) => {
    // From the latest list, so two quick presses both count.
    if (selected === undefined) setChanged((out) => flip(out, id));
    onSelectedChange?.(flip(picked, id));
  };

  // The corner has nothing to say until the fixes start: the count is beside the title.
  const status = choosing
    ? ''
    : phase === 'fixing'
      ? words.fixing(Math.min(fixed + 1, inRun.length), inRun.length)
      : phase === 'stopping'
        ? words.stopping
        : phase === 'stopped'
          ? words.stopped(fixed, inRun.length)
          : words.fixed(fixed);

  // One button, and it always does something: it starts the fixes, stops them, then takes up the rest.
  const counting = choosing && picked.length > 0;
  const all = picked.length === findings.length && picked.length > 1;
  const main = counting
    ? {
        kind: 'fix',
        text: words.fixLine(words.fix, all ? ` ${words.all}` : '', String(picked.length)).join(''),
        count: picked.length,
        all,
      }
    : choosing
      ? { kind: 'none', text: words.none }
      : phase === 'stopping'
        ? { kind: 'stopping', text: words.stopping }
        : phase === 'stopped'
          ? { kind: 'rest', text: words.rest(waiting.length) }
          : { kind: 'stop', text: words.stop };
  // What it read last stays on it while it folds away at the end.
  const lastMain = useRef(main);
  if (phase !== 'done') lastMain.current = main;
  const shown = lastMain.current;
  const lit = counting || phase === 'stopped';

  const root = useRef<HTMLDivElement>(null);
  // The main key leaves once all is fixed. If it held focus, the review key or the line at the top takes it.
  useLayoutEffect(() => {
    const node = root.current;
    if (phase !== 'done' || !node || document.activeElement !== node.querySelector('.rf-key')) return;
    (
      node.querySelector<HTMLElement>('.rf-key[data-gone="false"]') ?? node.querySelector<HTMLElement>('.rf-pill')
    )?.focus({ preventScroll: true });
  }, [phase]);

  // Fix turns into Stop under the pointer, so a press that trails the first never stops what it has just begun.
  const press = usePress(phase);
  // Once all is fixed the main key leaves and this one widens into its place: a press meant for Stop does not open it.
  const look = usePress(phase);
  const act = () => {
    if (choosing) {
      if (picked.length > 0)
        return onApply?.(listed.filter((finding) => picked.includes(finding.id)).map((finding) => finding.id));
      setNudge((count) => count + 1);
    } else if (phase === 'fixing') {
      return onStop?.();
    } else if (phase === 'stopped') {
      return onApply?.(waiting.map((finding) => finding.id));
    }
  };

  return (
    <div
      ref={root}
      className="rf"
      data-phase={phase}
      onKeyDown={holdOnce}
      data-still={still}
      style={{ '--rf-n': listed.length } as CSSProperties}
    >
      <CornerGlow on={phase === 'fixing'} />
      <div className="rf-head">
        <div className="rf-title">
          {title}
          <span
            className="rf-count"
            role="img"
            aria-label={words.findings(unfixedShown.current)}
            aria-hidden={unfixed === 0}
            data-on={unfixed > 0}
          >
            <Digits text={String(unfixedShown.current)} />
          </span>
        </div>
        <span className="rf-pill" role="status" tabIndex={-1} data-on={!choosing}>
          {/* A new one once the fixes start, so the pill arrives whole and no empty text is seen leaving. */}
          <Swap key={choosing ? 'idle' : 'run'} value={phase} text={status}>
            <Digits text={status} />
          </Swap>
        </span>
      </div>

      <ul className="rf-list" data-nudge={nudge === 0 ? 'none' : nudge % 2 ? 'a' : 'b'}>
        {listed.map((finding, index) => {
          const isPicked = picked.includes(finding.id);
          // Before the fixes start, the mark is a box to tick. After, it is the state of the fix.
          const mark = choosing ? (isPicked ? 'on' : 'off') : (finding.state ?? 'skipped');
          const gone = mark === 'skipped';
          const isOpen = open.includes(finding.id) && !gone;
          const detailId = `${base}-${finding.id}`;
          const showDetail = () => setOpen((ids) => flip(ids, finding.id));
          const at = rank(finding);
          const level = levels[at];
          const tone = level?.tone ?? (at === 0 ? 'red' : at === levels.length - 1 ? 'plain' : 'amber');
          const isFixed = mark === 'fixed';
          return (
            <li
              key={finding.id}
              className="rf-item"
              data-mark={mark}
              data-gone={gone}
              style={{ '--rf-i': index } as CSSProperties}
            >
              <div className="rf-item-in" inert={gone}>
                <div className="rf-row">
                  <button
                    type="button"
                    className="rf-pick"
                    role={choosing ? 'checkbox' : undefined}
                    aria-checked={choosing ? isPicked : undefined}
                    aria-expanded={choosing || !finding.detail ? undefined : isOpen}
                    aria-controls={choosing || !finding.detail ? undefined : detailId}
                    tabIndex={!choosing && !finding.detail ? -1 : undefined}
                    aria-disabled={!choosing && !finding.detail ? true : undefined}
                    // A row is there to be picked. Once the fixes run there is nothing to pick, so it opens its detail.
                    onClick={() => (choosing ? toggle(finding.id) : finding.detail && showDetail())}
                  >
                    <span className="rf-mark" aria-hidden>
                      <svg className="rf-tick" viewBox="0 0 12 12">
                        <path d="M2.6 6.4l2.2 2.2 4.6-5" pathLength={1} />
                      </svg>
                      <span className="rf-spin" />
                    </span>
                    <span className="rf-text">
                      <span className="rf-name">
                        <span className="rf-name-in">{finding.title}</span>
                      </span>
                      <Shimmer on={mark === 'fixing'} className="rf-file">
                        {finding.file}
                      </Shimmer>
                    </span>
                    {/* How bad it is, in its colour, until it is fixed. Then what the fix changed takes its place. */}
                    <span className="rf-end">
                      {level && (
                        <span className="rf-level" data-tone={tone} data-on={!isFixed} aria-hidden={isFixed}>
                          {level.name}
                        </span>
                      )}
                      <span className="rf-result" data-on={isFixed && Boolean(finding.result)} aria-hidden={!isFixed}>
                        {finding.result}
                      </span>
                    </span>
                  </button>
                  {finding.detail && (
                    <button
                      type="button"
                      className="rf-more"
                      aria-label={`${words.details}: ${finding.title}`}
                      data-tip={words.details}
                      aria-expanded={isOpen}
                      aria-controls={detailId}
                      onClick={showDetail}
                    >
                      <ChevronDown data-open={isOpen} />
                    </button>
                  )}
                </div>
                {finding.detail && (
                  <Fold open={isOpen}>
                    <div id={detailId} className="rf-detail">
                      {finding.detail}
                    </div>
                  </Fold>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* What was left out is one quiet line. A press opens it, to read what those were. */}
      <Fold open={skipped > 0} wide>
        <button
          type="button"
          className="rf-left"
          aria-expanded={leftOpen}
          aria-controls={`${base}-left`}
          onClick={() => setLeftOpen(!leftOpen)}
        >
          <span className="rf-left-chev" aria-hidden>
            <ChevronDown data-open={leftOpen} />
          </span>
          {words.skipped(leftShown.current.length || 1)}
        </button>
        <Fold open={leftOpen}>
          <ul id={`${base}-left`} className="rf-left-list">
            {leftShown.current.map((finding) => (
              <li key={finding.id} className="rf-left-item">
                <span className="rf-left-name">{finding.title}</span>
                <span className="rf-file">{finding.file}</span>
              </li>
            ))}
          </ul>
        </Fold>
      </Fold>

      <div className="rf-keys">
        <button
          type="button"
          className="rf-key"
          data-lit={lit}
          data-held={phase === 'stopping'}
          data-gone={phase === 'done'}
          aria-disabled={phase === 'stopping'}
          inert={phase === 'done'}
          onClick={(event) => press(event, act)}
        >
          <i className="rf-key-icon" data-on={working} />
          <Swap value={shown.kind} text={shown.text}>
            {shown.count !== undefined
              ? // "Fix" stays put. The word "all" folds in and out, and only the number rolls.
                words.fixLine(
                  words.fix,
                  <span key="all" className="rf-word" data-on={Boolean(shown.all)} aria-hidden={!shown.all}>
                    <span>{` ${words.all}`}</span>
                  </span>,
                  <Digits key="count" text={String(shown.count)} />,
                )
              : shown.text}
          </Swap>
        </button>
        {onReview && (
          <button
            type="button"
            className="rf-key"
            data-gone={working}
            inert={working}
            onClick={(event) => look(event, onReview)}
          >
            <Swap value={choosing ? words.walk : words.review} />
          </button>
        )}
      </div>
    </div>
  );
}
