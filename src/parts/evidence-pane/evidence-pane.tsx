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
import { ChevronDown, ChevronUp } from 'lucide-react';

import { Finished, holdOnce, usePress } from '@/parts/kit/ui';

import './evidence-pane.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type EvidenceVerdict = 'pass' | 'fail' | 'ask' | 'na';

export interface EvidenceCheck {
  id: string;
  /** The rule, in a few words: "Liability cap". */
  name: string;
  /** What the agent found for this rule. */
  verdict: EvidenceVerdict;
  /** Why, in one or two lines. */
  reason: string;
  /** The clause it rests on, at the end of the row: "§9.1". */
  source?: string;
  /** The id of a section the agent read through without finding what the rule asks for. It gets a dashed edge. */
  looked?: string;
}

export interface DocClause {
  /** "9.1" */
  number: string;
  /** The words of the clause. [[check id|words]] marks the words a check rests on. */
  text: string;
}

export interface DocSection {
  id: string;
  heading: string;
  clauses: DocClause[];
}

export interface DocPage {
  sections: DocSection[];
}

export interface EvidencePaneProps {
  /** Without it, `words.title`. */
  title?: string;
  /** What is being checked: "Supply agreement, Halden Freight". */
  subtitle?: string;
  checks: EvidenceCheck[];
  /** The document, page by page. */
  pages: DocPage[];
  /** The running head of every page. */
  docName?: string;
  /** The title and the line under it, on the first page. */
  docTitle?: string;
  docLede?: string;
  /**
   * The id of the check in view. Leave out to let the part keep it. On a narrow card several rules can be open: this is
   * the one opened last, and null closes them all.
   */
  selected?: string | null;
  defaultSelected?: string | null;
  onSelect?: (id: string | null) => void;
  /** The verdicts a person changed, by check id. Leave out to let the part keep them. */
  verdicts?: Record<string, EvidenceVerdict>;
  defaultVerdicts?: Record<string, EvidenceVerdict>;
  onVerdictsChange?: (verdicts: Record<string, EvidenceVerdict>) => void;
  /** True once the review has gone. */
  sent?: boolean;
  /** Called with the verdict of every rule. It may return a promise: Send review waits until it settles. */
  onSend?: (verdicts: Record<string, EvidenceVerdict>) => void | Promise<unknown>;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Plays the part's way in: what it opens with moves into place. Off, it stands in place from the first frame, for a
   *  part that takes over from a picture of itself. */
  arrive?: boolean;
}

const VERDICTS: EvidenceVerdict[] = ['pass', 'fail', 'ask', 'na'];

const WORDS = {
  title: 'Checklist',
  pass: 'Pass',
  fail: 'Fail',
  ask: 'Ask',
  na: 'N/A',
  /** The corner: how many rules have a fail or a question. */
  flagged: (count: number) => `${count} flagged`,
  allClear: 'All clear',
  send: 'Send review',
  /** The row the card folds into once the review has gone. How many rules were flagged stands after it. */
  sent: 'Review sent',
  /** After it, softer: the corner's words, `flagged` or `allClear`. */
  sentNote: (status: string) => status.toLowerCase(),
  /** Beside the rule's name, once a person has changed the agent's verdict. */
  agentSaid: (verdict: string) => `Agent said ${verdict}`,
  page: (page: number, of: number) => `Page ${page} of ${of}`,
  /** The bar, for a rule that rests on nothing in the document. */
  nowhere: 'Not in the document',
  previous: 'Previous rule',
  next: 'Next rule',
  verdict: 'Verdict',
  rules: 'Rules',
};

/** One small drawing for each verdict, on a 12 by 12 grid. */
const ICONS: Record<EvidenceVerdict, string> = {
  pass: 'M2.6 6.4l2.2 2.2 4.6-5',
  fail: 'M6 2.3v5M5.75 9.8a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  ask: 'M3.9 4.4a2.1 2.1 0 1 1 3.15 1.8c-.6.35-1.05.75-1.05 1.15M5.75 9.8a.25.25 0 1 0 .5 0a.25.25 0 1 0 -.5 0',
  na: 'M3.2 6h5.6',
};

const flags = (verdict: EvidenceVerdict) => verdict === 'fail' || verdict === 'ask';

const MARKED = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;

/** Splits a clause into plain words and the words a check rests on. */
function pieces(text: string) {
  const out: { text: string; check?: string }[] = [];
  let last = 0;
  for (const match of text.matchAll(MARKED)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ text: match[2]!, check: match[1]! });
    last = at + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="ev-fold" data-open={open}>
      <div className="ev-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

/** The mark of a verdict: a ring with its drawing. Hollow while it is the agent's, filled once a person has changed it. */
function Mark({ verdict, yours }: { verdict: EvidenceVerdict; yours: boolean }) {
  return (
    <span className="ev-ring" data-verdict={verdict} data-yours={yours} aria-hidden>
      <svg key={verdict} viewBox="0 0 12 12">
        <path d={ICONS[verdict]} />
      </svg>
    </span>
  );
}

export function EvidencePane({
  title: ownTitle,
  subtitle,
  checks,
  pages,
  docName,
  docTitle,
  docLede,
  selected,
  defaultSelected = null,
  onSelect,
  verdicts,
  defaultVerdicts,
  onVerdictsChange,
  sent = false,
  onSend,
  words: ownWords,
  still = false,
  arrive = true,
}: EvidencePaneProps) {
  const words = { ...WORDS, ...ownWords };
  const title = ownTitle ?? words.title;
  const base = useId();
  const [ownSelected, setOwnSelected] = useState<string | null>(defaultSelected);
  const [own, setOwn] = useState<Record<string, EvidenceVerdict>>(() => defaultVerdicts ?? {});
  const at = selected === undefined ? ownSelected : selected;
  const changed = verdicts ?? own;
  const latest = useRef(changed);
  latest.current = changed;
  const press = usePress(sent);

  // On a narrow card a rule opens under its own row, and one that is open stays so until its row is pressed again, or
  // the row just pressed would jump up by the height of the one above it. The rule opened last is the one in view.
  const [narrow, setNarrow] = useState(false);
  const [opened, setOpened] = useState({ at, ids: at === null ? [] : [at] });
  const others = (id: string) =>
    narrow ? opened.ids.filter((item) => item !== id && checks.some((check) => check.id === item)) : [];
  if (opened.at !== at) setOpened({ at, ids: at === null ? [] : [...others(at), at] });
  const isOpen = (id: string) => (narrow ? opened.ids.includes(id) : at === id);
  // The rule the keyboard speaks to: the one in view, or another open one that focus has gone back to.
  const hand = useRef(at);
  useLayoutEffect(() => {
    hand.current = at;
  }, [at]);

  const scroller = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  // Where the note about the rule in view stands on the sheet: just under the words it rests on.
  const [spot, setSpot] = useState<{ id: string; top: number; left: number; width: number; from: number } | null>(null);
  // The rule the document last went to.
  const went = useRef<string | null>(null);
  // Counts layouts of the sheet, so the note follows when the pane changes width.
  const [laid, setLaid] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  // True once the first frame is drawn.
  const shown = useRef(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      shown.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const verdictOf = (check: EvidenceCheck) => changed[check.id] ?? check.verdict;
  const current = checks.find((check) => check.id === at) ?? null;
  const flagged = checks.filter((check) => flags(verdictOf(check)));
  const pageOf = (id: string) =>
    pages.findIndex((page) =>
      page.sections.some(
        (section) =>
          checks.find((check) => check.id === id)?.looked === section.id ||
          section.clauses.some((clause) => clause.text.includes(`[[${id}|`)),
      ),
    );
  const page = current ? pageOf(current.id) : -1;

  const select = (id: string | null) => {
    if (selected === undefined) setOwnSelected(id);
    onSelect?.(id);
  };

  const give = (check: EvidenceCheck, verdict: EvidenceVerdict) => {
    if (sent) return;
    // From the latest map, so two quick presses both count. The agent's own verdict is not a change.
    const next = { ...latest.current };
    if (verdict === check.verdict) delete next[check.id];
    else next[check.id] = verdict;
    latest.current = next;
    if (verdicts === undefined) setOwn(next);
    onVerdictsChange?.(next);
  };

  /** A press on a rule's row. */
  const toggle = (id: string) => {
    const rest = others(id);
    const opens = !isOpen(id);
    // Closed, the rule in view gives way to the one opened before it that is still open.
    const next = opens ? id : id === at ? (rest[rest.length - 1] ?? null) : at;
    setOpened({ at, ids: opens ? [...rest, id] : rest });
    hand.current = next;
    if (next !== at) select(next);
  };

  const step = (by: 1 | -1) => {
    const index = checks.findIndex((check) => check.id === hand.current);
    const to = index < 0 ? (by === 1 ? 0 : checks.length - 1) : (index + by + checks.length) % checks.length;
    const next = checks[to];
    if (!next) return null;
    hand.current = next.id;
    select(next.id);
    return next.id;
  };

  useEffect(() => {
    const node = sheet.current;
    if (!node) return;
    const watch = new ResizeObserver(() => {
      setLaid((value) => value + 1);
      // With no room for the document beside the list, the pane is not drawn at all.
      setNarrow(node.offsetWidth === 0);
    });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  // The note stands under the clause the rule rests on, or under the whole section the agent read through.
  useLayoutEffect(() => {
    const room = sheet.current;
    if (!room || !current) {
      setSpot(null);
      return;
    }
    const anchor = current.looked
      ? room.querySelector<HTMLElement>(`[data-section="${current.looked}"]`)
      : room.querySelector<HTMLElement>(`[data-check="${current.id}"]`)?.closest<HTMLElement>('.ev-clause');
    if (!anchor) {
      setSpot(null);
      return;
    }
    // Measured in layout pixels, up the chain of offsets, so it holds when the part is drawn scaled or zoomed.
    let top = 0;
    let left = 0;
    for (let node: HTMLElement | null = anchor; node && node !== room; node = node.offsetParent as HTMLElement | null) {
      top += node.offsetTop;
      left += node.offsetLeft;
    }
    const next = {
      id: current.id,
      top: top + anchor.offsetHeight + (current.looked ? 14 : 8),
      left,
      width: anchor.offsetWidth,
      from: top,
    };
    // Measured again at the same place, the note keeps the spot it has.
    setSpot((was) =>
      was &&
      was.id === next.id &&
      was.top === next.top &&
      was.left === next.left &&
      was.width === next.width &&
      was.from === next.from
        ? was
        : next,
    );
  }, [current, laid]);

  // The document glides so the words and the note under them are both in view, above the bar. It goes there once, when
  // the rule in view changes: after that a person may be reading another page, and it stays where they left it.
  useLayoutEffect(() => {
    const pane = scroller.current;
    const note = pop.current;
    if (!spot) went.current = null;
    // Not drawn on a narrow card, it has nowhere to go yet.
    if (!pane || !note || !spot || spot.id === went.current || pane.clientHeight === 0) return;
    went.current = spot.id;
    const bottom = spot.top + note.offsetHeight;
    const target = Math.max(0, Math.min(Math.max(spot.from - 44, bottom + 72 - pane.clientHeight), spot.from - 16));
    const calm = still || (!arrive && !shown.current) || reducedMotion();
    pane.scrollTo({ top: target, behavior: calm ? 'auto' : 'smooth' });
  }, [spot, still, arrive]);

  // Off arrive, what is measured and drawn before the first frame stands in place, its way in already done.
  useLayoutEffect(() => {
    if (arrive || shown.current) return;
    for (const run of root.current?.getAnimations({ subtree: true }) ?? []) {
      if (run.effect?.getComputedTiming().iterations !== Infinity) run.finish();
    }
  });

  // Up and down walk the rules. 1 to 4 give the rule in view its verdict.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    holdOnce(event);
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const number = Number(event.key);
    const inHand = checks.find((check) => check.id === hand.current);
    if (inHand && number >= 1 && number <= 4) {
      event.preventDefault();
      if (!event.repeat) give(inHand, VERDICTS[number - 1]!);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const to = step(event.key === 'ArrowDown' ? 1 : -1);
      // From inside an open rule the keyboard goes along to the one that opens.
      if ((event.target as HTMLElement).closest('.ev-row-body'))
        side.current?.querySelector<HTMLElement>(`[data-id="${to}"] .ev-row`)?.focus({ preventScroll: true });
    }
  };

  /** What a rule says about itself: its name, why, and the four verdicts to pick from. */
  const finding = (check: EvidenceCheck, quote?: ReactNode) => {
    const verdict = verdictOf(check);
    const yours = check.id in changed;
    return (
      <>
        {quote}
        <div className="ev-find-head">
          <span className="ev-find-name">{check.name}</span>
          {yours && <span className="ev-find-was">{words.agentSaid(words[check.verdict])}</span>}
        </div>
        <p className="ev-find-why">{check.reason}</p>
        {sent ? (
          // Sent: the verdict stays as a plain label. Nothing is left to press.
          <p className="ev-said" data-verdict={verdict}>
            <span className="ev-choice-mark" aria-hidden>
              <svg viewBox="0 0 12 12">
                <path d={ICONS[verdict]} />
              </svg>
            </span>
            {words[verdict]}
          </p>
        ) : (
          <div className="ev-keys-row" role="group" aria-label={`${words.verdict}: ${check.name}`}>
            {VERDICTS.map((option) => (
              <button
                key={option}
                type="button"
                className="ev-choice"
                data-verdict={option}
                aria-pressed={option === verdict}
                onClick={() => give(check, option)}
              >
                <span className="ev-choice-mark" aria-hidden>
                  <svg viewBox="0 0 12 12">
                    <path d={ICONS[option]} />
                  </svg>
                </span>
                {words[option]}
              </button>
            ))}
          </div>
        )}
      </>
    );
  };

  /** The clause a rule rests on, quoted, for a narrow card where the document has no room beside the list. */
  const quoteOf = (check: EvidenceCheck) => {
    for (const docPage of pages) {
      for (const section of docPage.sections) {
        const clause = section.clauses.find((item) => item.text.includes(`[[${check.id}|`));
        if (!clause) continue;
        return (
          <blockquote className="ev-quote">
            <span className="ev-num">{clause.number}</span>
            {pieces(clause.text).map((piece, index) =>
              piece.check === check.id ? (
                <mark key={index} className="ev-hl" data-verdict={verdictOf(check)} data-on>
                  {piece.text}
                </mark>
              ) : (
                piece.text
              ),
            )}
          </blockquote>
        );
      }
    }
    return null;
  };

  const status = flagged.length > 0 ? words.flagged(flagged.length) : words.allClear;

  return (
    <div ref={root} className="ev" data-still={still} data-sent={sent}>
      {/* Sent, the card is one row. A press opens the rules and the document as they went. */}
      <Finished done={sent} words={words.sent} note={words.sentNote(status)} flush>
        <div className="ev-in">
          <div
            ref={side}
            className="ev-side"
            onKeyDown={onKeyDown}
            onFocus={(event) => {
              const id = event.target.closest<HTMLElement>('[data-id]')?.dataset.id;
              if (id && isOpen(id)) hand.current = id;
            }}
          >
            <div className="ev-head">
              <div className="ev-title">{title}</div>
              <span className="ev-pill" role="status" data-clear={flagged.length === 0}>
                <span key={status} className="ev-pill-words">
                  {status}
                </span>
              </span>
            </div>
            {subtitle && <div className="ev-sub">{subtitle}</div>}

            <ul className="ev-list" aria-label={words.rules}>
              {checks.map((check, index) => {
                const verdict = verdictOf(check);
                const open = isOpen(check.id);
                const bodyId = `${base}-${check.id}`;
                return (
                  <li
                    key={check.id}
                    className="ev-item"
                    data-id={check.id}
                    data-at={open}
                    style={{ '--ev-i': index } as CSSProperties}
                  >
                    <button
                      type="button"
                      className="ev-row"
                      aria-expanded={open}
                      aria-controls={bodyId}
                      onClick={() => toggle(check.id)}
                    >
                      <Mark verdict={verdict} yours={check.id in changed} />
                      <span className="ev-name">{check.name}</span>
                      {check.source && <span className="ev-ref">{check.source}</span>}
                    </button>
                    {/* On a narrow card the document is gone, so the row opens on the clause, quoted. */}
                    <div className="ev-row-body">
                      <Fold open={open}>
                        <div id={bodyId} className="ev-find ev-find-inline">
                          {finding(check, quoteOf(check))}
                        </div>
                      </Fold>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="ev-foot kit-finished-until">
              <button
                type="button"
                className="ev-key"
                onClick={(event) =>
                  press(event, () => onSend?.(Object.fromEntries(checks.map((check) => [check.id, verdictOf(check)]))))
                }
              >
                {words.send}
              </button>
            </div>
          </div>

          <div className="ev-pane" data-nowhere={Boolean(current && page < 0)}>
            <div ref={scroller} className="ev-doc">
              <div ref={sheet} className="ev-sheet">
                {pages.map((docPage, index) => (
                  <article key={index} className="ev-page" aria-label={words.page(index + 1, pages.length)}>
                    {docName && <header className="ev-page-head">{docName}</header>}
                    {index === 0 && docTitle && <h3 className="ev-doc-title">{docTitle}</h3>}
                    {index === 0 && docLede && <p className="ev-doc-lede">{docLede}</p>}
                    {docPage.sections.map((section) => (
                      <section
                        key={section.id}
                        className="ev-section"
                        data-section={section.id}
                        data-looked={current?.looked === section.id}
                      >
                        <h4 className="ev-section-head">{section.heading}</h4>
                        {section.clauses.map((clause) => (
                          <p key={clause.number} className="ev-clause">
                            <span className="ev-num">{clause.number}</span>
                            {pieces(clause.text).map((piece, index) => {
                              if (!piece.check) return piece.text;
                              const check = checks.find((item) => item.id === piece.check);
                              const on = at === piece.check;
                              return (
                                <mark
                                  key={index}
                                  className="ev-hl"
                                  data-check={piece.check}
                                  data-on={on}
                                  data-verdict={check ? verdictOf(check) : 'pass'}
                                  // The list is the way in for the keyboard. A click on the words picks their rule.
                                  onClick={() => check && select(check.id)}
                                >
                                  {piece.text}
                                </mark>
                              );
                            })}
                          </p>
                        ))}
                      </section>
                    ))}
                    <footer className="ev-page-foot">
                      {index + 1} / {pages.length}
                    </footer>
                  </article>
                ))}

                {current && spot && (
                  <div
                    key={current.id}
                    ref={pop}
                    className="ev-find ev-pop"
                    style={{ top: spot.top, left: spot.left, width: spot.width }}
                  >
                    {finding(current)}
                  </div>
                )}
              </div>
            </div>

            {/* A rule that rests on nothing in the document: its note stands over the pages, which step back. */}
            {current && page < 0 && (
              <div key={current.id} className="ev-find ev-pop ev-pop-free">
                {finding(current)}
              </div>
            )}

            <div className="ev-bar">
              <button
                type="button"
                className="ev-step"
                aria-label={words.previous}
                data-tip={words.previous}
                onClick={() => step(-1)}
              >
                <ChevronUp aria-hidden />
              </button>
              <span className="ev-where" aria-live="polite">
                {/* The longest of what it can say holds its room, so the arrows either side never shift. */}
                <span className="ev-where-room" aria-hidden>
                  {words.nowhere}
                </span>
                <span className="ev-where-room" aria-hidden>
                  {words.page(pages.length, pages.length)}
                </span>
                <span key={`${at}-${page}`} className="ev-where-now">
                  {!current
                    ? words.page(1, pages.length)
                    : page < 0
                      ? words.nowhere
                      : words.page(page + 1, pages.length)}
                </span>
              </span>
              <button
                type="button"
                className="ev-step"
                aria-label={words.next}
                data-tip={words.next}
                onClick={() => step(1)}
              >
                <ChevronDown aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </Finished>

      <span className="kit-sr" role="status">
        {sent ? `${words.sent}, ${words.sentNote(status)}` : ''}
      </span>
    </div>
  );
}
