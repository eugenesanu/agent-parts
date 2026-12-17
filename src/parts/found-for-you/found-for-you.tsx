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
  type RefObject,
} from 'react';
import { Check as CheckMark, ChevronDown, ChevronsRight, Search, X } from 'lucide-react';
import { SearchNoneIcon } from '@/parts/kit/icons';
import { composing, holdOnce, usePress } from '@/parts/kit/ui';
import './found-for-you.css';

/** Asking: "Use this" was pressed and the sync question is open. Closing: the choice is made and shows for a moment before it folds. */
export type FindingStatus = 'open' | 'asking' | 'searching' | 'closing' | 'done';
export type Sync = 'follow' | 'copy';

export interface FoundDoc {
  id: string;
  name: string;
  /** A generic filled icon for the tool it lives in. Never a real product's logo. */
  icon: ReactNode;
  /** Where it lives: "Docs › Product › Research". */
  place: string;
  /** When it was last edited: "3 days ago". */
  edited: string;
  /** Who edited it last: "Priya Shah". */
  editor: string;
  /** Two or three lines from it, word for word. Given while `read` is false, the skeleton takes their exact room. */
  quote: string;
  /** In a conflict: the exact words or dates that differ from the other doc. Only these are marked. */
  differs?: string[];
}

export interface Finding {
  id: string;
  /** What it is: "Personas". */
  kind: string;
  /** One doc: found. Two: they disagree. None: nothing found. */
  docs: FoundDoc[];
  /** One line on why this one: "Newest of 3 docs about personas". */
  why?: string;
  status: FindingStatus;
  /** False while the agent still reads the doc: the skeleton holds the place of what it will say. */
  read?: boolean;
  /** The doc it uses, once picked. */
  use?: string | undefined;
  sync?: Sync | undefined;
  /** Settled without a doc: "Not this", or "Skip for now" when nothing was found. */
  skipped?: boolean;
}

export interface FoundForYouProps {
  title: string;
  /** The findings reached so far, in order. The last one not settled is the one on show. */
  findings: Finding[];
  /** How many findings there are in all, for the corner: "2 of 5". */
  total: number;
  /** Docs a person can point the agent to when it found nothing. */
  library: FoundDoc[];
  /** May return a promise, as may onSkip, onSync, onPick and onPoint: the finding's keys wait until it settles. */
  onUse: (id: string) => void | Promise<unknown>;
  /** "Not this", or "Skip for now". */
  onSkip: (id: string) => void | Promise<unknown>;
  onSync: (id: string, sync: Sync) => void | Promise<unknown>;
  /** Picks the source of truth when two docs disagree. */
  onPick: (id: string, doc: string) => void | Promise<unknown>;
  /** "Point me to it": opens a search in place. */
  onSearch: (id: string) => void;
  onPoint: (id: string, doc: FoundDoc) => void | Promise<unknown>;
  /** Escape, or the cross in the search: back to the choice before. */
  onBack: (id: string) => void;
  /** "Change" on a settled line: the finding opens again as it first stood. */
  onChange: (id: string) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  count: (at: number, total: number) => `${at} of ${total}`,
  use: 'Use this',
  skip: 'Not this',
  sync: 'Keep it in sync?',
  follow: 'Follow this doc',
  followNote: 'Changes there show up here',
  copy: 'Copy once',
  copyNote: 'Takes it as it is today',
  truth: 'Which one is the source of truth?',
  ignored: 'ignored',
  edited: (when: string) => `edited ${when}`,
  by: (who: string) => `Last edited by ${who}`,
  none: (kind: string) => `No ${kind.toLowerCase()} doc found`,
  point: 'Point me to it',
  later: 'Skip for now',
  search: 'Search your docs',
  close: 'Close search',
  noMatch: (query: string) => `No doc called “${query}”`,
  synced: (doc: string) => `, from ${doc}, in sync`,
  copied: (doc: string) => `, from ${doc}, copied once`,
  chosen: (doc: string, other: string) => `, from ${doc}, ${other} ignored`,
  notUsed: ', not used',
  skipped: ', skipped for now',
  change: 'Change',
  /** The name of the Change key, for a screen reader: "Change pricing". */
  changeLabel: (change: string, kind: string) => `${change} ${kind.toLowerCase()}`,
};
type Words = typeof WORDS;
type Press = ReturnType<typeof usePress>;

/** How the room eases when one kind of finding takes the place of another. */
const ROOM_GLIDE = { duration: 440, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Typed({ text, wait = 0 }: { text: string; wait?: number }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <span key={text} className="ff-typed">
      <span className="ff-sr">{text}</span>
      <span aria-hidden style={{ '--ff-tick': `${tick}ms`, '--ff-wait': `${wait}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="ff-letter" style={{ '--ff-k': index } as CSSProperties}>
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
    <span className={`ff-line ${className ?? ''}`}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ff-line-gone" aria-hidden inert>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ff-line-now" data-fresh={now.turn > 0}>
        {children}
      </span>
    </span>
  );
}

function Fold({ open, fresh, children }: { open: boolean; fresh?: boolean; children: ReactNode }) {
  return (
    <div className="ff-fold" data-open={open} data-fresh={fresh}>
      <div className="ff-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

/**
 * A search that finds its doc turns into that doc in place: the one fades, the other rises in, and the room eases from
 * the one height to the other.
 */
function Body({ type, still, children }: { type: string; still: boolean; children: ReactNode }) {
  const [now, setNow] = useState({ type, fresh: false });
  const [gone, setGone] = useState<{ type: string; body: ReactNode } | null>(null);
  const last = useRef<ReactNode>(children);
  const room = useRef<HTMLDivElement>(null);
  if (type !== now.type) {
    setGone({ type: now.type, body: last.current });
    setNow({ type, fresh: true });
  }
  useLayoutEffect(() => {
    last.current = children;
  });
  const left = gone?.type;
  useLayoutEffect(() => {
    const [to, from] = room.current?.children ?? [];
    if (!(to instanceof HTMLElement) || !(from instanceof HTMLElement)) return;
    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    room.current?.animate([{ height: `${from.offsetHeight}px` }, { height: `${to.offsetHeight}px` }], ROOM_GLIDE);
  }, [left, still]);
  return (
    <div ref={room} className="ff-room">
      <div key={now.type} className="ff-body" data-fresh={now.fresh}>
        {children}
      </div>
      {gone && (
        <div
          key={gone.type}
          className="ff-body ff-body-gone"
          aria-hidden
          inert
          onAnimationEnd={(event) => event.target === event.currentTarget && setGone(null)}
        >
          {gone.body}
        </div>
      )}
    </div>
  );
}

function Bone({ width }: { width: number | string }) {
  return <span className="ff-bone" style={{ width }} aria-hidden />;
}

/**
 * The skeleton of a text. The words are laid out unseen under it, so it has exactly their lines at any width, and
 * nothing moves when they come: a bar for each full line, and a shorter one, `last`, on the last.
 */
function Bones({ last, children }: { last: number | string; children: ReactNode }) {
  return (
    <span className="ff-bones" aria-hidden>
      <span className="ff-bones-room">{children}</span>
      <span className="ff-bones-rows">
        {['100%', '92%', '97%', '90%', '95%', '92%', '98%'].map((width, index) => (
          <Bone key={index} width={width} />
        ))}
      </span>
      <Bone width={last} />
    </span>
  );
}

/** A check that draws itself when it turns on. */
function Check({ on }: { on: boolean }) {
  return (
    <span className="ff-check" data-on={on} aria-hidden>
      <svg viewBox="0 0 20 20">
        <path d="M5.8 10.4l2.9 2.9 5.6-6.2" pathLength={1} />
      </svg>
    </span>
  );
}

/** The quote, word for word. In a conflict only the words that differ are marked. */
function Quote({ text, marks }: { text: string; marks?: string[] | undefined }) {
  const found = (marks ?? []).filter((mark) => text.includes(mark));
  if (!found.length) return <>“{text}”</>;
  const pattern = new RegExp(`(${found.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
  return (
    <>
      “
      {text
        .split(pattern)
        .map((piece, index) =>
          found.includes(piece) ? <mark key={index}>{piece}</mark> : <span key={index}>{piece}</span>,
        )}
      ”
    </>
  );
}

function QuoteText({ doc, read }: { doc: FoundDoc; read: boolean }) {
  return (
    <span className="ff-quote">
      <Line id={read ? 'quote' : 'bones'}>
        {read ? (
          <Quote text={doc.quote} marks={doc.differs} />
        ) : (
          <Bones last="58%">
            {/* Words still unknown hold two lines. */}
            {doc.quote ? (
              <Quote text={doc.quote} marks={doc.differs} />
            ) : (
              <>
                &nbsp;
                <br />
                &nbsp;
              </>
            )}
          </Bones>
        )}
      </Line>
    </span>
  );
}

/** Under the words, the doc they come from: its name and how fresh it is, or a note that takes the place of the age. */
function SourceLine({
  doc,
  read,
  note,
  words,
}: {
  doc: FoundDoc;
  read: boolean;
  note?: string | undefined;
  words: Words;
}) {
  const said = (
    <>
      <span className="ff-source-name">{doc.name}</span>
      {` · ${note ?? words.edited(doc.edited)}`}
    </>
  );
  return (
    <>
      <span className="ff-tile ff-tile-tiny" aria-hidden>
        {doc.icon}
      </span>
      <Line id={read ? (note ?? 'read') : 'bone'} className="ff-source-words">
        {read ? said : <Bones last={150}>{said}</Bones>}
      </Line>
    </>
  );
}

/** What the doc says, and the doc it comes from. Where it lives and who edited it last are one press away. */
function Excerpt({ doc, read, words }: { doc: FoundDoc; read: boolean; words: Words }) {
  const [open, setOpen] = useState(false);
  const details = useId();
  return (
    <div className="ff-excerpt">
      <QuoteText doc={doc} read={read} />
      <button
        type="button"
        className="ff-source"
        // The bars that hold the words' place have no name to read out.
        aria-label={read ? undefined : doc.name}
        aria-expanded={open}
        aria-controls={details}
        onClick={() => setOpen(!open)}
      >
        <SourceLine doc={doc} read={read} words={words} />
        <ChevronDown className="ff-chev" aria-hidden />
      </button>
      <Fold open={open}>
        <span id={details} className="ff-details">
          <span>{doc.place}</span>
          <span>{words.by(doc.editor)}</span>
        </span>
      </Fold>
    </div>
  );
}

function Choice({
  label,
  note,
  on,
  onPress,
}: {
  label: string;
  note?: string;
  on: boolean;
  onPress: (event: MouseEvent) => void;
}) {
  return (
    <button type="button" className="ff-choice" aria-pressed={on} onClick={onPress}>
      <span className="ff-choice-words">
        <span className="ff-choice-label">{label}</span>
        {note && <span className="ff-choice-note">{note}</span>}
      </span>
      <Check on={on} />
    </button>
  );
}

/**
 * Two equal keys. The pressed one takes the whole row; "Use this" then opens into the box with what comes next, in
 * the place where it stood. `first` is what the first key becomes once pressed. With no head, the key stays and the
 * box comes in over it.
 */
function Keys({
  labels,
  icons,
  pick,
  boxed,
  first,
  onFirst,
  onSecond,
}: {
  labels: [string, string];
  /** A small line icon before each label. */
  icons: [ReactNode, ReactNode];
  pick: 'none' | 'first' | 'second';
  boxed: boolean;
  first: { head?: ReactNode; body: ReactNode };
  onFirst: (event: MouseEvent) => void;
  onSecond: (event: MouseEvent) => void;
}) {
  return (
    <div className="ff-keys" data-pick={pick}>
      <div className="ff-slot">
        <div className="ff-slab" data-box={boxed} data-over={!first.head}>
          {boxed && first.head ? (
            <div className="ff-slab-head">{first.head}</div>
          ) : (
            <button
              type="button"
              className="ff-key"
              onClick={onFirst}
              tabIndex={pick === 'second' ? -1 : undefined}
              inert={boxed}
            >
              {icons[0]}
              <span className="ff-key-label">{labels[0]}</span>
            </button>
          )}
          <Fold open={boxed}>{first.body}</Fold>
        </div>
      </div>
      <div className="ff-slot">
        <button
          type="button"
          className="ff-key"
          onClick={onSecond}
          tabIndex={pick === 'first' ? -1 : undefined}
          aria-hidden={pick === 'first' || undefined}
        >
          {icons[1]}
          <span className="ff-key-label">{labels[1]}</span>
        </button>
      </div>
    </div>
  );
}

interface ItemProps {
  finding: Finding;
  props: FoundForYouProps;
  words: Words;
  still: boolean;
  /** It came after the card did, so it opens its own room. */
  fresh: boolean;
  engaged: RefObject<boolean>;
}

/** What a finding shows while it is open. Its keys share one guard, so one press gives one answer. */
interface BodyProps {
  finding: Finding;
  props: FoundForYouProps;
  words: Words;
  press: Press;
}

function SyncChoices({ finding, props, words, press }: BodyProps) {
  const { id, sync, status } = finding;
  const settled = status === 'closing' || status === 'done';
  return (
    <div className="ff-choices">
      <Choice
        label={words.follow}
        note={words.followNote}
        on={settled && !finding.skipped && sync === 'follow'}
        onPress={(event) => press(event, () => props.onSync(id, 'follow'))}
      />
      <Choice
        label={words.copy}
        note={words.copyNote}
        on={settled && !finding.skipped && sync === 'copy'}
        onPress={(event) => press(event, () => props.onSync(id, 'copy'))}
      />
    </div>
  );
}

function Finder({ finding, props, words, press }: BodyProps) {
  const { id } = finding;
  const open = finding.status === 'searching';
  const [query, setQuery] = useState('');
  // It stays in its closed fold, so each time it opens it starts empty.
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setQuery('');
  }
  const wanted = query.trim().toLowerCase();
  const matches = props.library.filter((doc) => doc.name.toLowerCase().includes(wanted)).slice(0, 3);
  return (
    <div className="ff-search-box">
      <div className="ff-search">
        <Search className="ff-search-glyph" aria-hidden />
        <input
          value={query}
          placeholder={words.search}
          aria-label={words.search}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            const doc = matches[0];
            if (event.key !== 'Enter' || event.repeat || composing(event) || !doc) return;
            press(null, () => props.onPoint(id, doc));
          }}
        />
        <button
          type="button"
          className="ff-close"
          aria-label={words.close}
          onClick={(event) => press(event, () => props.onBack(id))}
        >
          <X aria-hidden />
        </button>
      </div>
      <div className="ff-results" role="list">
        <Line id={matches.length ? 'some' : 'none'}>
          {matches.length ? (
            matches.map((doc) => (
              <span key={doc.id} role="listitem" className="ff-result-item">
                <button
                  type="button"
                  className="ff-result"
                  onClick={(event) => press(event, () => props.onPoint(id, doc))}
                >
                  <span className="ff-tile ff-tile-small" aria-hidden>
                    {doc.icon}
                  </span>
                  <span className="ff-result-name">{doc.name}</span>
                  <span className="ff-result-place">{doc.place}</span>
                </button>
              </span>
            ))
          ) : (
            <span className="ff-no-match">{words.noMatch(query.trim())}</span>
          )}
        </Line>
      </div>
    </div>
  );
}

function Found({ finding, props, words, press }: BodyProps) {
  const { id, status, skipped } = finding;
  const doc = finding.docs[0]!;
  const read = finding.read !== false;
  const usePicked = status === 'asking' || (status === 'closing' && !skipped);
  const pick = usePicked ? 'first' : status === 'closing' && skipped ? 'second' : 'none';
  return (
    <div className="ff-find">
      <span className="ff-kind">{finding.kind}</span>
      {/* Why this one leads: it is what a person needs first. The rest of the doc's facts wait under the words. */}
      {finding.why && (
        <p className="ff-lead">
          <Line id={read ? 'why' : 'bone'}>{read ? finding.why : <Bones last="64%">{finding.why}</Bones>}</Line>
        </p>
      )}
      <Excerpt doc={doc} read={read} words={words} />
      <Keys
        labels={[words.use, words.skip]}
        icons={[<CheckMark key="use" aria-hidden />, <X key="skip" aria-hidden />]}
        pick={pick}
        boxed={usePicked}
        first={{
          head: <Typed text={words.sync} wait={180} />,
          body: <SyncChoices finding={finding} props={props} words={words} press={press} />,
        }}
        onFirst={(event) => press(event, () => props.onUse(id))}
        onSecond={(event) => press(event, () => props.onSkip(id))}
      />
    </div>
  );
}

function Conflict({ finding, props, words, press }: BodyProps) {
  const read = finding.read !== false;
  return (
    <div className="ff-find">
      <span className="ff-kind">{finding.kind}</span>
      <p className="ff-lead">{words.truth}</p>
      <div className="ff-picks" data-picked={Boolean(finding.use)}>
        {finding.docs.map((doc) => {
          const on = finding.use === doc.id;
          const off = Boolean(finding.use) && !on;
          return (
            <button
              key={doc.id}
              type="button"
              className="ff-pick"
              data-on={on}
              data-off={off}
              aria-label={read ? undefined : doc.name}
              aria-pressed={on}
              onClick={(event) => press(event, () => props.onPick(finding.id, doc.id))}
            >
              <QuoteText doc={doc} read={read} />
              <span className="ff-source ff-pick-source">
                <SourceLine doc={doc} read={read} note={off ? words.ignored : undefined} words={words} />
              </span>
              <svg viewBox="0 0 24 24" className="ff-pick-check" aria-hidden>
                <path d="M4 12l5 5L20 6" pathLength={1} />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Nothing({ finding, props, words, press }: BodyProps) {
  const searching = finding.status === 'searching';
  const pick = searching ? 'first' : finding.status === 'closing' ? 'second' : 'none';
  return (
    <div className="ff-find">
      <div className="ff-empty">
        <span className="ff-empty-icon" aria-hidden>
          <SearchNoneIcon />
        </span>
        <p className="ff-empty-title">{words.none(finding.kind)}</p>
      </div>
      <Keys
        labels={[words.point, words.later]}
        icons={[<Search key="point" aria-hidden />, <ChevronsRight key="later" aria-hidden />]}
        pick={pick}
        boxed={searching}
        first={{ body: <Finder finding={finding} props={props} words={words} press={press} /> }}
        onFirst={(event) => press(event, () => props.onSearch(finding.id))}
        onSecond={(event) => press(event, () => props.onSkip(finding.id))}
      />
    </div>
  );
}

/** What a settled finding says in one line. */
function settledWords(finding: Finding, words: Words) {
  const used = finding.docs.find((doc) => doc.id === finding.use);
  if (finding.skipped || !used) return finding.docs.length ? words.notUsed : words.skipped;
  if (finding.docs.length > 1) {
    const other = finding.docs.find((doc) => doc.id !== used.id);
    return words.chosen(used.name, other?.name ?? '');
  }
  return finding.sync === 'copy' ? words.copied(used.name) : words.synced(used.name);
}

function Item({ finding, props, words, still, fresh, engaged }: ItemProps) {
  const { id, status } = finding;
  const done = status === 'done';
  // The line only says something once a choice is made, so it never hands over from a guess.
  const settles = done || status === 'closing';
  const item = useRef<HTMLDivElement>(null);
  const was = useRef(status);
  const type = finding.docs.length === 0 ? 'none' : finding.docs.length > 1 ? 'conflict' : 'found';
  const press = usePress(`${type} ${status}`);
  const body = { finding, props, words, press };
  const rest = settledWords(finding, words);
  const icon = finding.docs.find((doc) => doc.id === finding.use)?.icon ?? finding.docs[0]?.icon ?? <SearchNoneIcon />;

  // Focus follows a press only when a person works in the card and the keyboard has not left it; a recording never
  // moves it.
  useEffect(() => {
    const before = was.current;
    was.current = status;
    const active = document.activeElement;
    const held = active === document.body || Boolean(item.current?.closest('.ff')?.contains(active));
    if (before === status || !engaged.current || !held || still) return;
    let timer = 0;
    const into = (selector: string) => {
      timer = window.setTimeout(
        () => item.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }),
        60,
      );
    };
    if (status === 'asking') into('.ff-choice');
    else if (status === 'searching') into('.ff-search input');
    else if (status === 'open') into('.ff-key, .ff-pick');
    else if (status === 'done') into('.ff-redo');
    return () => window.clearTimeout(timer);
  }, [status, engaged, still]);

  return (
    <div
      ref={item}
      className="ff-item"
      data-status={status}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || composing(event)) return;
        if (status === 'asking' || status === 'searching') props.onBack(id);
      }}
    >
      <Fold open={!done} fresh={fresh}>
        <Body type={type} still={still}>
          {type === 'found' && <Found {...body} />}
          {type === 'conflict' && <Conflict {...body} />}
          {type === 'none' && <Nothing {...body} />}
        </Body>
      </Fold>
      {/* Settled: one line that says what happened, and one key that brings the finding back as it first stood. */}
      <Fold open={done}>
        <div className="ff-settled">
          <span className="ff-tile ff-tile-line" aria-hidden>
            {icon}
          </span>
          <Line id={settles ? rest : ''} className="ff-settled-words">
            {settles && (
              <>
                <span className="ff-settled-kind">{finding.kind}</span>
                {rest}
              </>
            )}
          </Line>
          <button
            type="button"
            className="ff-redo"
            aria-label={words.changeLabel(words.change, finding.kind)}
            onClick={(event) => press(event, () => props.onChange(id))}
          >
            {words.change}
          </button>
        </div>
      </Fold>
    </div>
  );
}

/**
 * What the agent found in a connected tool, one finding at a time. Each finding leads with what it is and why the agent
 * picked it, then the words from the doc with the doc's name and age under them; where it lives and who edited it are
 * one press away. Two equal keys: "Use this" takes the row and asks whether to keep it in sync. When two docs disagree,
 * only the words that differ are marked and one press picks the source of truth. A settled finding folds to one line
 * with a Change key that brings it back.
 */
export function FoundForYou(props: FoundForYouProps) {
  const { title, findings, total, still = false } = props;
  const words = { ...WORDS, ...props.words };
  const engaged = useRef(false);
  const card = useRef<HTMLDivElement>(null);
  const count = findings.length;
  // The findings the card came with stand there at once.
  const [first] = useState(() => new Set(findings.map((finding) => finding.id)));

  // A new finding rises in after one settles: a person still working in the card gets its first key.
  const seen = useRef(count);
  useEffect(() => {
    const before = seen.current;
    seen.current = count;
    if (count <= before || !engaged.current || still) return;
    const items = card.current?.querySelectorAll('.ff-item');
    const last = items?.[items.length - 1];
    const timer = window.setTimeout(() => {
      const at = document.activeElement;
      if (!at || at === document.body || card.current?.contains(at)) {
        last?.querySelector<HTMLElement>('.ff-key, .ff-pick')?.focus({ preventScroll: true });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [count, still]);

  return (
    <div
      ref={card}
      className="ff"
      data-still={still}
      onPointerDownCapture={() => (engaged.current = true)}
      onKeyDownCapture={() => (engaged.current = true)}
      onKeyDown={holdOnce}
    >
      <div className="ff-head">
        <div className="ff-title">{title}</div>
        <span className="ff-pill" role="status">
          <Digits text={words.count(Math.min(count, total), total)} />
        </span>
      </div>
      <div className="ff-list">
        {findings.map((finding) => (
          <Item
            key={finding.id}
            finding={finding}
            props={props}
            words={words}
            still={still}
            fresh={!first.has(finding.id)}
            engaged={engaged}
          />
        ))}
      </div>
    </div>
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
    <span className="ff-roll" style={{ '--ff-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ff-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ff-roll-now" data-fresh={now.turn > 0}>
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
