'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ArrowUp, ChevronDown, ChevronUp, MessageCircleQuestionMark, Pencil, Trash2, X } from 'lucide-react';

import { composing, holdOnce, PRESS_AGAIN, Shimmer, usePress } from '@/parts/kit/ui';

import './doc-notes.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The words a note is about: the page they are on, the words themselves, and which match when they come up twice. */
export interface NoteAnchor {
  /** Pages count from 1. */
  page: number;
  quote: string;
  /** 0 for the first time the words appear on the page, 1 for the second. */
  nth?: number;
}

export interface DocNote {
  id: string;
  by: 'agent' | 'you';
  at: NoteAnchor;
  /** The note in a few words. An agent's note has one; a person's note is its own text. */
  title?: string;
  text: string;
  /** Worth a look before the rest: the one accent on the page. */
  flagged?: boolean;
  /** Set on a question a person asked: what the agent answered, or null while it works. */
  answer?: string | null;
}

/** A note or a question being written, before it is saved. */
export interface NoteDraft {
  at: NoteAnchor;
  kind: 'note' | 'ask';
  text: string;
}

export interface DocumentNotesProps {
  /** Without it, `words.title`. */
  title?: string;
  /** What the document is: "Unit 3, 14 Calder Street". */
  subtitle?: string;
  notes: DocNote[];
  /** Called with the whole list when a person adds or removes a note. */
  onNotesChange?: (notes: DocNote[]) => void;
  /** Called with a question a person asked about some words. Answer it by setting its `answer`. */
  onAsk?: (note: DocNote) => void;
  /** The id of the open note. Leave out to let the part keep it. */
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** The words a person has picked on the page. Leave out to let the part read the selection itself. */
  picked?: NoteAnchor | null;
  onPickedChange?: (anchor: NoteAnchor | null) => void;
  /** The note being written. Leave out to let the part keep it. */
  draft?: NoteDraft | null;
  onDraftChange?: (draft: NoteDraft | null) => void;
  /** How far the agent has read, from 0 to 1. Leave out once it is done. */
  reading?: number;
  /** How many pages the document has, when not all of them are drawn. */
  pageCount?: number;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
  /** Plays the part's way in: what it opens with moves into place. Off, it stands in place from the first frame, for a
   *  part that takes over from a picture of itself. */
  arrive?: boolean;
  /** The pages: one DocPage each. */
  children: ReactNode;
}

const WORDS = {
  title: 'Notes',
  agent: 'Agent',
  you: 'You',
  asked: 'You asked',
  /** The corner, while the agent reads. */
  reading: 'Reading',
  /** The corner, after the count: "4 notes". */
  notes: (count: number): string => (count === 1 ? 'note' : 'notes'),
  none: 'No notes',
  /** The two keys over the words a person picked. */
  addNote: 'Add note',
  ask: 'Ask',
  newNote: 'New note',
  newAsk: 'Ask about these words',
  notePlaceholder: 'Write a note',
  askPlaceholder: 'What do you want to know?',
  save: 'Save note',
  send: 'Ask',
  cancel: 'Cancel',
  remove: 'Remove note',
  /** In a question, while the agent works on it. */
  asking: 'Reading it again',
  removed: 'Note removed',
  undo: 'Undo',
  /** Under the pages, until a person has added a note. */
  hint: 'Select words to add a note or ask',
  /** The same line while the keyboard is on the pages: how to pick words without a pointer. */
  keys: 'Up and Down pick a paragraph, Enter to add a note or ask',
  /** The pages, for a screen reader. */
  document: 'Document',
  page: (page: number, of: number) => `Page ${page} of ${of}`,
  previous: 'Previous note',
  next: 'Next note',
  margin: 'Notes',
  /** For a screen reader, before those words: the agent marked this note as one to look at. */
  flagged: 'Flagged',
  /** For a screen reader, after a note: the words it is about. */
  about: (quote: string) => `About “${quote}”`,
};

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where some words stand: their lines on the page, and how far down the whole sheet they are. */
interface Spot {
  page: number;
  /** How far into the page's text the words start, to keep notes in reading order. */
  start: number;
  end: number;
  boxes: Box[];
  top: number;
  bottom: number;
  /** The page's own left edge and width on the sheet. */
  left: number;
  wide: number;
}

interface Place {
  top: number;
  tall: number;
}

interface Mark {
  id: string;
  tone: 'plain' | 'flag' | 'pick';
  boxes: Box[];
  lit: boolean;
  leaving: boolean;
}

interface Pages {
  register: (page: number, node: HTMLElement | null) => void;
  marks: (page: number) => Mark[];
  /** The page whose marked words the pointer is on. */
  over: number | null;
  move: (page: number, event: ReactPointerEvent) => void;
  leave: () => void;
  press: (page: number, event: { clientX: number; clientY: number }) => void;
  label: (page: number) => string;
}

const PagesContext = createContext<Pages | null>(null);

const PICK = '~pick';
const DRAFT = '~draft';
/** A note stands this much above the line it is about, so its first line of words sits level with it. */
const RISE = 10;
const GAP = 6;
/** Keys that scroll the pages, or walk them from the keyboard: either way the person has taken them over. */
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];

const round = (value: number) => Math.round(value * 2) / 2;

/** A page's words as a reader meets them: every piece of text in order, without what the page marks as not its own. */
function textOf(root: HTMLElement) {
  const nodes: { node: Text; from: number }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = '';
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (node.parentElement?.closest('[data-skip]')) continue;
    nodes.push({ node, from: text.length });
    text += node.data;
  }
  return { nodes, text };
}

function find(text: string, anchor: NoteAnchor) {
  let from = -1;
  for (let turn = 0; turn <= (anchor.nth ?? 0); turn += 1) {
    from = text.indexOf(anchor.quote, from + 1);
    if (from < 0) return null;
  }
  return { start: from, end: from + anchor.quote.length };
}

/**
 * One box per line of the words, in the page's own pixels. Measured against the page's box and divided by how much the
 * page is scaled, so it holds when the part is drawn smaller on a card.
 */
function boxesOf(page: HTMLElement, index: ReturnType<typeof textOf>, start: number, end: number) {
  const frame = page.getBoundingClientRect();
  const scale = page.offsetWidth ? frame.width / page.offsetWidth : 1;
  const range = document.createRange();
  const lines: Box[] = [];
  for (const { node, from } of index.nodes) {
    const first = Math.max(start, from) - from;
    const last = Math.min(end, from + node.data.length) - from;
    if (last <= first) continue;
    range.setStart(node, first);
    range.setEnd(node, last);
    for (const rect of range.getClientRects()) {
      if (rect.width < 0.5) continue;
      const box = {
        left: (rect.left - frame.left) / scale,
        top: (rect.top - frame.top) / scale,
        width: rect.width / scale,
        height: rect.height / scale,
      };
      const line = lines.find((item) => Math.abs(item.top + item.height / 2 - (box.top + box.height / 2)) < 6);
      if (!line) {
        lines.push(box);
        continue;
      }
      const right = Math.max(line.left + line.width, box.left + box.width);
      const bottom = Math.max(line.top + line.height, box.top + box.height);
      line.left = Math.min(line.left, box.left);
      line.top = Math.min(line.top, box.top);
      line.width = right - line.left;
      line.height = bottom - line.top;
    }
  }
  return lines.map((line) => ({
    left: round(line.left),
    top: round(line.top),
    width: round(line.width),
    height: round(line.height),
  }));
}

/** Which match of its own words a stretch of a page's text is: 0 for the first, 1 for the second. */
function nthOf(text: string, quote: string, start: number) {
  let nth = 0;
  for (let spot = text.indexOf(quote); spot >= 0 && spot < start; spot = text.indexOf(quote, spot + 1)) nth += 1;
  return nth;
}

/**
 * A page's paragraphs, for picking words without a pointer: each run of text that shares a block, as the words to
 * quote. A block is the nearest thing round the text that is not laid out in a line.
 */
function blocksOf(page: number, root: HTMLElement) {
  const index = textOf(root);
  const runs: { block: Element; start: number; end: number }[] = [];
  for (const { node, from } of index.nodes) {
    let block: Element = node.parentElement ?? root;
    while (block !== root && getComputedStyle(block).display.startsWith('inline') && block.parentElement) {
      block = block.parentElement;
    }
    const last = runs[runs.length - 1];
    if (last?.block === block) last.end = from + node.data.length;
    else runs.push({ block, start: from, end: from + node.data.length });
  }
  const out: { anchor: NoteAnchor; block: Element }[] = [];
  for (const run of runs) {
    let { start, end } = run;
    while (start < end && /\s/.test(index.text[start]!)) start += 1;
    while (end > start && /\s/.test(index.text[end - 1]!)) end -= 1;
    if (end - start < 2) continue;
    const quote = index.text.slice(start, end);
    out.push({ anchor: { page, quote, nth: nthOf(index.text, quote, start) }, block: run.block });
  }
  return out;
}

/**
 * The words under a mark are drawn white, with the browser's own highlight for a stretch of text, so the page's
 * markup is never touched. The document has one list of such stretches, shared by every copy of the part on it.
 */
const INK = 'dn-ink';
const inked = new Map<object, Range[]>();
const canInk = () => typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
const never = () => () => {};
function ink(owner: object, ranges: Range[]) {
  if (!canInk()) return;
  if (ranges.length) inked.set(owner, ranges);
  else inked.delete(owner);
  const all = [...inked.values()].flat();
  if (all.length) CSS.highlights.set(INK, new Highlight(...all));
  else CSS.highlights.delete(INK);
}

/** Types the words in, one letter after the other, in a little over a second at most. Screen readers get them whole. */
function Typed({ text }: { text: string }) {
  const tick = Math.min(16, 1100 / Math.max(text.length, 1));
  return (
    <span key={text} className="dn-typed">
      <span className="dn-sr">{text}</span>
      <span aria-hidden style={{ '--dn-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="dn-letter" style={{ '--dn-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}

/** The agent's answer. It is typed only if it came while the note was on the page: one that was there already just stands. */
function Answer({ text, asking }: { text: string | null; asking: string }) {
  const [waited] = useState(text === null);
  if (text === null) return <Shimmer className="dn-shine">{asking}</Shimmer>;
  return waited ? <Typed text={text} /> : <>{text}</>;
}

/** A number inside a text: only the digit moves, in from below when it rises and from above when it falls. */
function Roll({ value }: { value: number }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<number | null>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: value > now.value ? 1 : -1 });
  }
  return (
    <span className="dn-roll" style={{ '--dn-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="dn-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="dn-roll-now" data-fresh={now.turn > 0}>
        {value}
      </span>
    </span>
  );
}

/**
 * One page of the document. Put anything with real text in it: your own markup, or the text layer of a PDF renderer.
 * Mark what is not the document's own words (a running head, a page number) with data-skip.
 */
export function DocPage({ number, children }: { number: number; children: ReactNode }) {
  const pages = useContext(PagesContext);
  const text = useRef<HTMLDivElement>(null);
  const register = pages?.register;

  useLayoutEffect(() => {
    register?.(number, text.current);
    return () => register?.(number, null);
  }, [number, register]);

  return (
    <article className="dn-page" aria-label={pages?.label(number)}>
      <div className="dn-marks" aria-hidden>
        {pages?.marks(number).map((mark) =>
          mark.boxes.map((box, index) => (
            <span
              key={`${mark.id}-${index}`}
              className="dn-mark"
              data-tone={mark.tone}
              data-lit={mark.lit}
              data-leaving={mark.leaving}
              style={
                {
                  left: box.left - 2,
                  top: box.top - 1,
                  width: box.width + 4,
                  height: box.height + 2,
                  '--dn-i': index,
                } as CSSProperties
              }
            />
          )),
        )}
      </div>
      {/* The words lie over their marks, so a mark never takes a press or a selection away from them. */}
      <div
        ref={text}
        className="dn-text"
        data-over={pages?.over === number}
        onPointerMove={(event) => pages?.move(number, event)}
        onPointerLeave={() => pages?.leave()}
        onClick={(event) => pages?.press(number, event)}
      >
        {children}
      </div>
    </article>
  );
}

export function DocumentNotes({
  title: ownTitle,
  subtitle,
  notes,
  onNotesChange,
  onAsk,
  open,
  defaultOpen = null,
  onOpenChange,
  picked,
  onPickedChange,
  draft,
  onDraftChange,
  reading,
  pageCount,
  words: ownWords,
  still = false,
  arrive = true,
  children,
}: DocumentNotesProps) {
  const words = { ...WORDS, ...ownWords };
  const title = ownTitle ?? words.title;
  const [ownOpen, setOwnOpen] = useState<string | null>(defaultOpen);
  const [ownPicked, setOwnPicked] = useState<NoteAnchor | null>(null);
  const [ownDraft, setOwnDraft] = useState<NoteDraft | null>(null);
  const at = open === undefined ? ownOpen : open;
  const pick = picked === undefined ? ownPicked : picked;
  const writing = draft === undefined ? ownDraft : draft;

  const setOpen = (id: string | null) => {
    if (open === undefined) setOwnOpen(id);
    onOpenChange?.(id);
  };
  const setPick = (anchor: NoteAnchor | null) => {
    if (picked === undefined) setOwnPicked(anchor);
    onPickedChange?.(anchor);
  };
  const setWriting = (next: NoteDraft | null) => {
    if (draft === undefined) setOwnDraft(next);
    onDraftChange?.(next);
  };
  const change = (next: DocNote[]) => onNotesChange?.(next);

  // A note that was taken out stays for a moment, so it can leave instead of vanishing.
  const [shown, setShown] = useState({ notes, ghosts: [] as DocNote[] });
  if (shown.notes !== notes) {
    const gone = shown.notes.filter((old) => !notes.some((note) => note.id === old.id));
    setShown({
      notes,
      ghosts: [...shown.ghosts, ...gone].filter((ghost) => !notes.some((note) => note.id === ghost.id)),
    });
  }
  const ghosts = shown.ghosts;

  const [hot, setHot] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [lay, setLay] = useState<{ places: Record<string, Place>; need: number; tall: number; below: boolean }>({
    places: {},
    need: 0,
    tall: 0,
    below: false,
  });
  // The notes whose place has been drawn once: from then on a change of place is a glide, not a jump.
  const [settled, setSettled] = useState<string[]>([]);
  const [inView, setInView] = useState(1);
  // The note that was just removed, with where it stood, while it can still be put back.
  const [gone, setGone] = useState<{ note: DocNote; index: number } | null>(null);
  const [held, setHeld] = useState(false);
  const [, setLaid] = useState(0);
  // True while the keyboard is on the pages themselves: Up and Down then pick a paragraph.
  const [keyed, setKeyed] = useState(false);
  // Escape puts away the name shown over a small key, until the pointer or the keyboard moves on.
  const [hush, setHush] = useState(false);
  // Whether this browser can draw a stretch of text in its own colour. Without it the marks stay see-through.
  const inks = useSyncExternalStore(never, canInk, () => false);
  const owner = useRef({});
  const keysId = useId();

  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const leaves = useRef<HTMLDivElement>(null);
  const margin = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const roots = useRef(new Map<number, HTMLElement>());
  // True while the picked words are a real selection on the page, which draws itself.
  const native = useRef(false);
  // True once a person has scrolled the pages while the agent reads: the pages stop following it.
  const roamed = useRef(false);
  const revealed = useRef<string | null>(null);
  // True once the first frame is drawn.
  const opened = useRef(false);
  /** The note in hand and how tall it last was, to follow it as it grows. */
  const grown = useRef<{ id: string; tall: number } | null>(null);
  // Whether the keys for picked words hang under them, decided once for each pick so they never hop.
  const flip = useRef<{ key: string; below: boolean } | null>(null);
  // A read that starts, or starts over, jumps to its line. Only a read that goes on glides.
  const lastRead = useRef(reading);
  const jump = reading !== undefined && (lastRead.current === undefined || reading < lastRead.current);
  // Where the keyboard goes once what held it is gone: a note's row, the field, Undo, or back to the pages.
  const refocus = useRef<string | null>(null);

  // The latest of everything, for what runs outside a render: listeners, timers and the keys.
  const live = useRef({ notes, at, pick, writing, spots, lay, setOpen, setPick, setWriting, change });
  live.current = { notes, at, pick, writing, spots, lay, setOpen, setPick, setWriting, change };

  const everyNote = [...notes, ...ghosts];
  const isReading = reading !== undefined;
  const count = notes.length;

  const register = useCallback((page: number, node: HTMLElement | null) => {
    if (node) roots.current.set(page, node);
    else roots.current.delete(page);
  }, []);

  // Notes stand in the order of the words they are about.
  const rank = (id: string, fallback: number) => {
    const spot = spots[id];
    return spot ? spot.page * 1e7 + spot.start : fallback;
  };
  const entries = [
    ...everyNote.map((note, index) => ({ id: note.id, note, order: rank(note.id, note.at.page * 1e7 + index) })),
    ...(writing ? [{ id: DRAFT, note: null, order: rank(DRAFT, writing.at.page * 1e7) + 0.5 }] : []),
  ].sort((a, b) => a.order - b.order);
  const walk = entries.flatMap((entry) => (entry.note && notes.includes(entry.note) ? [entry.note] : []));

  // Measure -------------------------------------------------------------------------
  // After every draw: where the words of each note stand, how tall each note is, and so where each note goes.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- it measures the page after every draw, and sets state only when a place moved, so it cannot loop.
  useLayoutEffect(() => {
    const room = sheet.current;
    const column = margin.current;
    if (!room || !column) return;

    const area = field.current;
    if (area) {
      area.style.height = '0px';
      area.style.height = `${area.scrollHeight}px`;
    }

    const next: Record<string, Spot> = {};
    const indexes = new Map<number, ReturnType<typeof textOf>>();
    const locate = (id: string, anchor: NoteAnchor) => {
      const words = roots.current.get(anchor.page);
      const page = words?.closest<HTMLElement>('.dn-page');
      if (!words || !page) return;
      let index = indexes.get(anchor.page);
      if (!index) {
        index = textOf(words);
        indexes.set(anchor.page, index);
      }
      let top = 0;
      let left = 0;
      for (let node: HTMLElement | null = page; node && node !== room; node = node.offsetParent as HTMLElement | null) {
        top += node.offsetTop;
        left += node.offsetLeft;
      }
      const found = find(index.text, anchor);
      const boxes = found ? boxesOf(page, index, found.start, found.end) : [];
      const first = boxes[0];
      const last = boxes[boxes.length - 1];
      next[id] = {
        page: anchor.page,
        start: found?.start ?? 0,
        end: found?.end ?? 0,
        boxes,
        top: top + (first?.top ?? 0),
        bottom: top + (last ? last.top + last.height : 0),
        left,
        wide: page.offsetWidth,
      };
    };
    for (const note of everyNote) locate(note.id, note.at);
    if (pick) locate(PICK, pick);
    if (writing) locate(DRAFT, writing.at);
    if (JSON.stringify(next) !== JSON.stringify(spots)) setSpots(next);

    // On a narrow card the notes are not beside the page: the open one stands over its foot.
    const narrow = getComputedStyle(column).position === 'sticky';
    const leaving = new Set(ghosts.map((ghost) => ghost.id));
    // Words are measured from the top of the sheet, notes from the top of their margin.
    const lift = column.offsetTop + RISE;
    const lead = writing ? DRAFT : at;
    const list = [...column.querySelectorAll<HTMLElement>('.dn-note')]
      .map((node, index) => {
        const id = node.dataset.id ?? '';
        const spot = next[id];
        const inner = node.querySelector<HTMLElement>('.dn-note-in');
        const row = node.querySelector<HTMLElement>('.dn-note-row');
        const whole = id === DRAFT || id === lead;
        return {
          id,
          order: spot ? spot.page * 1e7 + spot.start + (id === DRAFT ? 0.5 : 0) : 1e12 + index,
          want: Math.max(0, (spot?.top ?? 0) - lift),
          tall: leaving.has(id) ? 0 : ((whole ? inner?.offsetHeight : row?.offsetHeight) ?? 0),
        };
      })
      .sort((a, b) => a.order - b.order);

    const tops: number[] = list.map((item) => item.want);
    const first = list.findIndex((item) => item.id === lead);
    // The open note stands level with its words. The ones above it give way upward, the rest downward.
    for (let index = first - 1; index >= 0; index -= 1) {
      const gap = list[index]!.tall ? GAP : 0;
      tops[index] = Math.min(list[index]!.want, tops[index + 1]! - gap - list[index]!.tall);
    }
    let floor = 0;
    list.forEach((item, index) => {
      tops[index] = Math.max(tops[index]!, floor);
      floor = tops[index]! + item.tall + (item.tall ? GAP : 0);
    });
    const places: Record<string, Place> = {};
    list.forEach((item, index) => {
      places[item.id] = { top: round(tops[index]!), tall: item.tall };
    });
    const pane = scroller.current;
    const pickSpot = next[PICK];
    const pickKey = pick ? `${pick.page} ${pick.quote} ${pick.nth ?? 0}` : null;
    if (!pickKey) flip.current = null;
    else if (flip.current?.key !== pickKey && pane && pickSpot) {
      // Words picked by hand may sit at the very top of the pane, where there is no room over them.
      flip.current = { key: pickKey, below: native.current && pickSpot.top - pane.scrollTop < 52 };
    }
    const laid = {
      places,
      need: Math.max(0, floor - GAP),
      tall: leaves.current?.offsetHeight ?? 0,
      below: flip.current?.below ?? false,
    };
    if (JSON.stringify(laid) !== JSON.stringify(lay)) setLay(laid);

    // What was just opened, started or picked for a person glides into view, with its note.
    const key = writing
      ? `draft ${writing.at.page} ${writing.at.quote}`
      : at
        ? `note ${at}`
        : pick && !native.current
          ? `pick ${pick.quote}`
          : null;
    const id = writing ? DRAFT : (at ?? PICK);
    const place = narrow ? null : places[id];
    const before = grown.current;
    grown.current = { id, tall: place?.tall ?? 0 };
    const fresh = key !== revealed.current;
    // A note that gets taller where it stands, as an answer lands or a line is written, keeps its foot in view.
    const grew = !fresh && before?.id === id && grown.current.tall > before.tall;
    if (!fresh && !grew) return;
    revealed.current = key;
    const spot = next[id];
    if (!key || !pane || !spot) return;
    if (grew) {
      // Only while it is on screen: an answer never pulls a person back from where they have scrolled to.
      const head = place ? place.top + column.offsetTop : spot.top;
      if (head < pane.scrollTop || head > pane.scrollTop + pane.clientHeight) return;
    }
    const top = Math.min(spot.top, place ? place.top + column.offsetTop : spot.top) - (id === PICK ? 64 : 30);
    const extra = narrow ? (column.offsetHeight || 0) + 30 : 24;
    const bottom = Math.max(spot.bottom, place ? place.top + place.tall + column.offsetTop : spot.bottom) + extra;
    let to = pane.scrollTop;
    if (top < to) to = top;
    else if (bottom > to + pane.clientHeight) to = Math.min(top, bottom - pane.clientHeight);
    to = Math.max(0, to);
    if (Math.abs(to - pane.scrollTop) > 1) {
      const calm = still || (!arrive && !opened.current) || reducedMotion();
      pane.scrollTo({ top: to, behavior: calm ? 'auto' : 'smooth' });
    }
  });

  // Off arrive, what is measured and drawn before the first frame stands in place, its way in already done.
  useLayoutEffect(() => {
    if (arrive || opened.current) return;
    for (const run of root.current?.getAnimations({ subtree: true }) ?? []) {
      if (run.effect?.getComputedTiming().iterations !== Infinity) run.finish();
    }
  });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      opened.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const ids = Object.keys(lay.places);
    if (ids.length !== settled.length || ids.some((id) => !settled.includes(id))) setSettled(ids);
  }, [lay.places, settled]);

  // The words under a mark turn white. Which words those are, as one line of text, so it runs only when they change.
  const inkKey = [
    ...notes.map((note) => note.id),
    ...(writing ? [DRAFT] : []),
    ...(pick && !native.current ? [PICK] : []),
  ]
    .map((id) => (spots[id] ? `${spots[id].page} ${spots[id].start} ${spots[id].end}` : ''))
    .join('|');
  useLayoutEffect(() => {
    const ranges: Range[] = [];
    const indexes = new Map<number, ReturnType<typeof textOf>>();
    for (const part of inks ? inkKey.split('|') : []) {
      const [page, start, end] = part.split(' ').map(Number);
      if (page === undefined || start === undefined || end === undefined) continue;
      const words = roots.current.get(page);
      if (!words || !(end > start)) continue;
      const index = indexes.get(page) ?? textOf(words);
      indexes.set(page, index);
      // One stretch for each piece of text, so nothing the page marks as not its own is caught between two.
      for (const { node, from } of index.nodes) {
        const first = Math.max(start, from) - from;
        const last = Math.min(end, from + node.data.length) - from;
        if (last <= first) continue;
        const range = document.createRange();
        range.setStart(node, first);
        range.setEnd(node, last);
        ranges.push(range);
      }
    }
    ink(owner.current, ranges);
  }, [inkKey, inks]);
  useEffect(() => {
    const mine = owner.current;
    return () => ink(mine, []);
  }, []);

  useEffect(() => {
    const node = sheet.current;
    if (!node) return;
    const again = () => setLaid((value) => value + 1);
    const watch = new ResizeObserver(again);
    watch.observe(node);
    // The lines move once the page's own typeface arrives.
    document.fonts?.ready.then(again).catch(() => {});
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!ghosts.length) return;
    const timer = window.setTimeout(() => setShown((value) => ({ ...value, ghosts: [] })), 360);
    return () => window.clearTimeout(timer);
  }, [ghosts]);

  // A removed note can be put back for six seconds. The clock waits while the pointer or the keyboard is on the bar.
  useEffect(() => {
    if (!gone || held) return;
    const timer = window.setTimeout(() => setGone(null), 6000);
    return () => window.clearTimeout(timer);
  }, [gone, held]);

  // While the agent reads, the pages follow it down, until a person scrolls them.
  useEffect(() => {
    lastRead.current = reading;
    if (reading === undefined) {
      roamed.current = false;
      return;
    }
    const pane = scroller.current;
    const room = leaves.current;
    if (!pane || !room || roamed.current) return;
    const line = room.offsetTop + reading * room.offsetHeight;
    if (line > pane.scrollTop + pane.clientHeight * 0.7) {
      const calm = still || reducedMotion();
      pane.scrollTo({ top: line - pane.clientHeight * 0.45, behavior: calm ? 'auto' : 'smooth' });
    }
  }, [reading, still]);

  // The words a person selects on a page become the picked words, once the selection rests.
  useEffect(() => {
    let down = false;
    const read = (): NoteAnchor | null => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
      const range = selection.getRangeAt(0);
      for (const [page, words] of roots.current) {
        if (!words.contains(range.commonAncestorContainer)) continue;
        const index = textOf(words);
        let start = -1;
        let end = -1;
        for (const { node, from } of index.nodes) {
          if (!range.intersectsNode(node)) continue;
          const first = node === range.startContainer ? range.startOffset : 0;
          const last = node === range.endContainer ? range.endOffset : node.data.length;
          if (last <= first) continue;
          if (start < 0) start = from + first;
          end = from + last;
        }
        if (start < 0) return null;
        while (start < end && /\s/.test(index.text[start]!)) start += 1;
        while (end > start && /\s/.test(index.text[end - 1]!)) end -= 1;
        if (end - start < 2) return null;
        const quote = index.text.slice(start, end);
        return { page, quote, nth: nthOf(index.text, quote, start) };
      }
      return null;
    };
    const settle = () => {
      if (down) return;
      const anchor = read();
      if (anchor) {
        const now = live.current.pick;
        native.current = true;
        if (!now || now.page !== anchor.page || now.quote !== anchor.quote || (now.nth ?? 0) !== anchor.nth) {
          live.current.setPick(anchor);
        }
      } else if (native.current) {
        native.current = false;
        live.current.setPick(null);
      }
    };
    let rest = 0;
    const onDown = () => {
      down = true;
    };
    const onUp = () => {
      down = false;
      window.clearTimeout(rest);
      rest = window.setTimeout(settle, 0);
    };
    document.addEventListener('selectionchange', settle);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    return () => {
      window.clearTimeout(rest);
      document.removeEventListener('selectionchange', settle);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
    };
  }, []);

  // The keyboard follows what it was on: to the note that opened, the field that appeared, or Undo.
  useEffect(() => {
    const want = refocus.current;
    if (!want) return;
    const target =
      want === 'field'
        ? field.current
        : want === 'undo'
          ? root.current?.querySelector<HTMLElement>('.dn-undo')
          : want === 'doc'
            ? scroller.current
            : root.current?.querySelector<HTMLElement>(`.dn-note[data-id="${want}"] .dn-note-row`);
    // A note that has no place yet is not drawn, and cannot take the keyboard: wait for the next draw.
    if (!target || target.closest('.dn-note')?.getAttribute('data-placed') === 'false') return;
    refocus.current = null;
    const now = document.activeElement;
    if (!now || now === document.body || root.current?.contains(now)) target.focus({ preventScroll: true });
  });

  // The page ----------------------------------------------------------------------

  /** The note whose words are under a point of a page. Of two that overlap, the shorter one. */
  const hit = (page: number, x: number, y: number) => {
    const node = roots.current.get(page)?.closest<HTMLElement>('.dn-page');
    if (!node) return null;
    const frame = node.getBoundingClientRect();
    const scale = node.offsetWidth ? frame.width / node.offsetWidth : 1;
    const px = (x - frame.left) / scale;
    const py = (y - frame.top) / scale;
    let best: string | null = null;
    let least = Infinity;
    for (const note of notes) {
      const spot = spots[note.id];
      if (!spot || spot.page !== page) continue;
      const on = spot.boxes.some(
        (box) =>
          px >= box.left - 2 && px <= box.left + box.width + 2 && py >= box.top - 2 && py <= box.top + box.height + 2,
      );
      const size = spot.boxes.reduce((sum, box) => sum + box.width * box.height, 0);
      if (on && size < least) {
        best = note.id;
        least = size;
      }
    }
    return best;
  };

  const marks = (page: number): Mark[] => {
    const out: Mark[] = [];
    for (const note of everyNote) {
      const spot = spots[note.id];
      if (!spot || spot.page !== page) continue;
      out.push({
        id: note.id,
        tone: note.flagged ? 'flag' : 'plain',
        boxes: spot.boxes,
        lit: at === note.id || hot === note.id,
        leaving: ghosts.includes(note),
      });
    }
    const drafted = spots[DRAFT];
    if (writing && drafted?.page === page) {
      out.push({ id: DRAFT, tone: 'pick', boxes: drafted.boxes, lit: true, leaving: false });
    }
    const picking = spots[PICK];
    if (pick && !native.current && picking?.page === page) {
      out.push({ id: PICK, tone: 'pick', boxes: picking.boxes, lit: true, leaving: false });
    }
    return out;
  };

  const pages: Pages = {
    register,
    marks,
    over,
    move: (page, event) => {
      // A drag is a selection being made: the marks under it stay quiet.
      const id = event.buttons ? null : hit(page, event.clientX, event.clientY);
      if (id !== hot) setHot(id);
      const on = id ? page : null;
      if (on !== over) setOver(on);
    },
    leave: () => {
      setHot(null);
      setOver(null);
    },
    press: (page, event) => {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) return;
      const id = hit(page, event.clientX, event.clientY);
      if (id) setOpen(at === id ? null : id);
    },
    label: (page) => words.page(page, pageCount ?? roots.current.size),
  };

  // The notes -----------------------------------------------------------------------

  // What is being written or open is what the keys of a note act on: the press that saved one must not act on the next,
  // nor the press that moved the note being written to other words act on it there.
  const press = usePress(
    writing ? [DRAFT, writing.kind, writing.at.page, writing.at.nth ?? 0, writing.at.quote].join('\n') : at,
  );
  // Undo and the keys that walk the notes take turns in one place under the pages, so a press on one must not land on
  // the other.
  const pressBar = usePress(gone?.note.id);
  // The walk keys take every press, however quick, except the tail of the one on Undo.
  const undoneAt = useRef(-Infinity);

  const begin = (kind: NoteDraft['kind']) => {
    const anchor = live.current.pick;
    if (!anchor) return;
    native.current = false;
    window.getSelection()?.removeAllRanges();
    refocus.current = 'field';
    setPick(null);
    setOpen(null);
    // A note left half written moves to the new words with its text, so nothing a person typed is lost.
    setWriting({ at: anchor, kind, text: live.current.writing?.text ?? '' });
  };

  const cancel = () => {
    // The field goes, and the keyboard with it: back to the pages, where the words were picked.
    if (root.current?.contains(document.activeElement)) refocus.current = 'doc';
    setWriting(null);
  };

  const commit = () => {
    const now = live.current.writing;
    if (!now) return;
    const text = now.text.trim();
    // Never a dead key: with nothing written, the press goes to the field.
    if (!text) {
      field.current?.focus({ preventScroll: true });
      return;
    }
    const note: DocNote = {
      id: `note-${Date.now().toString(36)}`,
      by: 'you',
      at: now.at,
      text,
      ...(now.kind === 'ask' ? { answer: null } : {}),
    };
    if (root.current?.contains(document.activeElement)) refocus.current = note.id;
    change([...live.current.notes, note]);
    setWriting(null);
    setOpen(note.id);
    if (now.kind === 'ask') onAsk?.(note);
  };

  const remove = (note: DocNote) => {
    const index = live.current.notes.indexOf(note);
    if (root.current?.contains(document.activeElement)) refocus.current = 'undo';
    change(live.current.notes.filter((item) => item !== note));
    if (at === note.id) setOpen(null);
    setHot(null);
    setGone({ note, index: Math.max(0, index) });
  };

  const undo = () => {
    if (!gone) return;
    const next = [...live.current.notes];
    next.splice(Math.min(gone.index, next.length), 0, gone.note);
    if (root.current?.contains(document.activeElement)) refocus.current = gone.note.id;
    undoneAt.current = performance.now();
    change(next);
    setOpen(gone.note.id);
    setGone(null);
    setHeld(false);
  };

  const step = (by: 1 | -1) => {
    if (!walk.length || performance.now() - undoneAt.current < PRESS_AGAIN) return null;
    const index = walk.findIndex((note) => note.id === at);
    const to = index < 0 ? (by === 1 ? 0 : walk.length - 1) : (index + by + walk.length) % walk.length;
    setOpen(walk[to]!.id);
    return walk[to]!.id;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    holdOnce(event);
    if (event.key !== 'Escape' || event.metaKey || event.ctrlKey || event.altKey) return;
    setHush(true);
    // One layer at a time: the picked words, then the note being written, then the open note.
    if (pick) {
      // The two keys go with the pick: the keyboard, if it was on one, goes back to the pages.
      if (document.activeElement?.classList.contains('dn-pick-key')) refocus.current = 'doc';
      native.current = false;
      window.getSelection()?.removeAllRanges();
      setPick(null);
    } else if (writing) cancel();
    else if (at) {
      // A key inside the note closes with it: the keyboard goes to the note's own line.
      if (document.activeElement?.closest('.dn-note-body')) refocus.current = at;
      setOpen(null);
    } else return;
    event.preventDefault();
  };

  const onMarginKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (!(event.target as HTMLElement).closest('.dn-note-row')) return;
    event.preventDefault();
    const to = step(event.key === 'ArrowDown' ? 1 : -1);
    if (to) refocus.current = to;
  };

  // With the keyboard on the pages, Up and Down pick one paragraph after the other, and Enter goes to the two keys.
  const onDocKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isReading && event.target === event.currentTarget && SCROLL_KEYS.includes(event.key)) roamed.current = true;
    if (!keyed || event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Enter') {
      const key = root.current?.querySelector<HTMLElement>('.dn-pick-key');
      if (!key) return;
      event.preventDefault();
      key.focus({ preventScroll: true });
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const pane = scroller.current;
    const blocks = [...roots.current].sort(([a], [b]) => a - b).flatMap(([page, words]) => blocksOf(page, words));
    if (!pane || !blocks.length) return;
    event.preventDefault();
    const down = event.key === 'ArrowDown';
    const now = blocks.findIndex(
      ({ anchor }) =>
        pick && anchor.page === pick.page && anchor.quote === pick.quote && anchor.nth === (pick.nth ?? 0),
    );
    let to = now + (down ? 1 : -1);
    if (now < 0) {
      // Nothing picked yet: start from what is in view.
      const frame = pane.getBoundingClientRect();
      const seen = blocks.map(({ block }) => {
        const box = block.getBoundingClientRect();
        return box.bottom > frame.top + 8 && box.top < frame.bottom - 8;
      });
      to = down ? seen.indexOf(true) : seen.lastIndexOf(true);
    }
    const next = blocks[Math.min(Math.max(to, 0), blocks.length - 1)]!;
    native.current = false;
    window.getSelection()?.removeAllRanges();
    setPick(next.anchor);
  };

  const onScroll = () => {
    const pane = scroller.current;
    if (!pane) return;
    const middle = pane.scrollTop + pane.clientHeight / 2;
    let now = 1;
    for (const [page, words] of roots.current) {
      const node = words.closest<HTMLElement>('.dn-page');
      if (node && node.offsetTop <= middle && page > now) now = page;
    }
    if (now !== inView) setInView(now);
  };

  const pickSpot = pick ? spots[PICK] : undefined;
  const pickBox = pickSpot && (lay.below ? pickSpot.boxes[pickSpot.boxes.length - 1] : pickSpot.boxes[0]);
  const pageNow = (at && spots[at]?.page) || (writing && writing.at.page) || inView;
  const hint = !isReading && !writing && !notes.some((note) => note.by === 'you');

  return (
    <PagesContext.Provider value={pages}>
      <div
        ref={root}
        className="dn"
        data-still={still}
        data-ink={inks}
        data-hush={hush}
        onKeyDown={onKeyDown}
        onFocus={() => setHush(false)}
        onPointerOut={(event) => {
          const key = (event.target as HTMLElement).closest('[data-tip]');
          if (key && !key.contains(event.relatedTarget as Node | null)) setHush(false);
        }}
      >
        <div className="dn-head">
          <div className="dn-head-words">
            <div className="dn-title">{title}</div>
            {subtitle && <div className="dn-sub">{subtitle}</div>}
          </div>
          <span className="dn-pill" role="status">
            {isReading ? (
              <Shimmer key="reading" className="dn-pill-words dn-shine">
                {words.reading}
              </Shimmer>
            ) : count === 0 ? (
              <span key="none" className="dn-pill-words">
                {words.none}
              </span>
            ) : (
              <span key="count" className="dn-pill-words">
                <Roll value={count} /> {words.notes(count)}
              </span>
            )}
          </span>
        </div>

        <div className="dn-pane">
          <div
            ref={scroller}
            className="dn-doc"
            // The pages scroll, so the keyboard has to be able to stand on them.
            tabIndex={0}
            role="group"
            aria-label={words.document}
            aria-describedby={keysId}
            onKeyDown={onDocKeyDown}
            onFocus={(event) => {
              if (event.target === event.currentTarget) setKeyed(event.currentTarget.matches(':focus-visible'));
            }}
            onBlur={(event) => {
              if (event.target === event.currentTarget) setKeyed(false);
            }}
            onScroll={onScroll}
            onWheel={() => {
              if (isReading) roamed.current = true;
            }}
            onTouchMove={() => {
              if (isReading) roamed.current = true;
            }}
          >
            <div ref={sheet} className="dn-sheet" data-reading={isReading} data-jump={jump}>
              <div ref={leaves} className="dn-leaves">
                {children}
              </div>
              {/* How far the agent has read: a line down the edge of the pane, and a tick at its end, level with the line it is on. */}
              {/* The value sits on the two marks that read it, so its glide restyles them and not the whole sheet. */}
              <span
                className="dn-rail"
                style={{ '--dn-read': `${Math.round((reading ?? 1) * lay.tall)}px` } as CSSProperties}
                aria-hidden
              />
              <span
                className="dn-tick"
                style={{ '--dn-read': `${Math.round((reading ?? 1) * lay.tall)}px` } as CSSProperties}
                aria-hidden
              />

              <div
                ref={margin}
                className="dn-margin"
                role="group"
                aria-label={words.margin}
                style={{ minHeight: lay.need }}
                onKeyDown={onMarginKeyDown}
              >
                {entries.map((entry) => {
                  const place = lay.places[entry.id];
                  const style = place ? { transform: `translateY(${place.top}px)`, height: place.tall } : undefined;
                  if (!entry.note) {
                    if (!writing) return null;
                    const ask = writing.kind === 'ask';
                    return (
                      <div
                        key={DRAFT}
                        className="dn-note dn-compose"
                        data-id={DRAFT}
                        data-open="true"
                        data-placed={Boolean(place)}
                        data-laid={settled.includes(DRAFT)}
                        style={style}
                      >
                        <div className="dn-note-clip">
                          <div className="dn-note-in">
                            <div className="dn-compose-head">
                              <span>{ask ? words.newAsk : words.newNote}</span>
                              <button
                                type="button"
                                className="dn-icon"
                                aria-label={words.cancel}
                                data-tip={words.cancel}
                                onClick={(event) => press(event, cancel)}
                              >
                                <X aria-hidden />
                              </button>
                            </div>
                            <div className="dn-field">
                              <textarea
                                ref={field}
                                rows={1}
                                value={writing.text}
                                placeholder={ask ? words.askPlaceholder : words.notePlaceholder}
                                aria-label={ask ? words.newAsk : words.newNote}
                                onChange={(event) => setWriting({ ...writing, text: event.target.value })}
                                onKeyDown={(event) => {
                                  if (event.key !== 'Enter' || event.shiftKey || composing(event)) return;
                                  event.preventDefault();
                                  if (!event.repeat) press(null, commit);
                                }}
                              />
                              <button
                                type="button"
                                className="dn-send"
                                data-ready={Boolean(writing.text.trim())}
                                aria-label={ask ? words.send : words.save}
                                data-tip={ask ? words.send : words.save}
                                onClick={(event) => press(event, commit)}
                              >
                                <ArrowUp aria-hidden />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  const note = entry.note;
                  const isOpen = at === note.id && !writing;
                  const question = note.answer !== undefined;
                  return (
                    <div
                      key={note.id}
                      className="dn-note"
                      data-id={note.id}
                      data-open={isOpen}
                      data-hot={hot === note.id}
                      data-leaving={ghosts.includes(note)}
                      data-placed={Boolean(place)}
                      data-laid={settled.includes(note.id)}
                      style={style}
                      onPointerEnter={() => setHot(note.id)}
                      onPointerLeave={() => setHot(null)}
                    >
                      <div className="dn-note-clip">
                        <div className="dn-note-in">
                          <button
                            type="button"
                            className="dn-note-row"
                            aria-expanded={isOpen}
                            onClick={() => setOpen(isOpen ? null : note.id)}
                          >
                            <span
                              className="dn-dot"
                              data-by={note.by}
                              data-flagged={Boolean(note.flagged)}
                              aria-hidden
                            />
                            <span className="dn-note-name">
                              {note.title ?? note.text}
                              <span className="dn-sr">
                                . {note.flagged ? `${words.flagged}. ` : ''}
                                {words.about(note.at.quote)}
                              </span>
                            </span>
                          </button>
                          <div className="dn-note-body" inert={!isOpen}>
                            {note.title && <p className="dn-note-text">{note.text}</p>}
                            {question && (
                              <p className="dn-note-text" aria-live="polite">
                                <Answer text={note.answer ?? null} asking={words.asking} />
                              </p>
                            )}
                            {/* Remove stands by the name, not at the far end: Send was there a moment ago. */}
                            <div className="dn-note-foot">
                              <span className="dn-who">
                                {question ? words.asked : note.by === 'agent' ? words.agent : words.you}
                              </span>
                              <button
                                type="button"
                                className="dn-icon"
                                aria-label={words.remove}
                                data-tip={words.remove}
                                onClick={(event) => press(event, () => remove(note))}
                              >
                                <Trash2 aria-hidden />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Over the words a person picked: the two things to do with them. */}
              {pick && pickSpot && pickBox && (
                <div
                  key={`${pick.page} ${pick.quote} ${pick.nth ?? 0}`}
                  className="dn-pick"
                  role="toolbar"
                  aria-label={words.about(pick.quote)}
                  data-below={lay.below}
                  style={{
                    left: Math.min(
                      Math.max(pickSpot.left + pickBox.left + pickBox.width / 2, pickSpot.left + 92),
                      pickSpot.left + pickSpot.wide - 92,
                    ),
                    top: lay.below
                      ? pickSpot.top - pickSpot.boxes[0]!.top + pickBox.top + pickBox.height + 8
                      : pickSpot.top - 8,
                  }}
                  // A press here must not let go of the selected words.
                  onPointerDown={(event) => event.preventDefault()}
                >
                  <button type="button" className="dn-pick-key" onClick={() => begin('note')}>
                    <Pencil aria-hidden />
                    {words.addNote}
                  </button>
                  <button type="button" className="dn-pick-key" onClick={() => begin('ask')}>
                    <MessageCircleQuestionMark aria-hidden />
                    {words.ask}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Under the pages, so it covers none of them: how to add a note, the page in view, and a way to walk the notes. A removed note comes back from here. */}
        <div className="dn-foot">
          <p className="dn-hint" data-on={hint || keyed}>
            <span key={keyed ? 'keys' : 'hint'}>{keyed ? words.keys : words.hint}</span>
          </p>
          <span id={keysId} className="dn-sr">
            {words.keys}
          </span>
          {/* A paragraph picked from the keyboard is read out: there is no pointer to show which one. */}
          <span className="dn-sr" aria-live="polite">
            {keyed && pick ? pick.quote : ''}
          </span>
          {/* Always there, so "Note removed" is read out: a live region that mounts with its words is often not. */}
          <span className="dn-sr" role="status">
            {gone ? words.removed : ''}
          </span>
          <div
            className="dn-bar"
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
          >
            {gone ? (
              <div key="gone" className="dn-bar-in" data-gone="true">
                <span className="dn-where">{words.removed}</span>
                <button type="button" className="dn-undo" onClick={(event) => pressBar(event, undo)}>
                  {words.undo}
                </button>
              </div>
            ) : (
              <div key="walk" className="dn-bar-in">
                <button
                  type="button"
                  className="dn-icon"
                  aria-label={words.previous}
                  data-tip={words.previous}
                  onClick={() => step(-1)}
                >
                  <ChevronUp aria-hidden />
                </button>
                <span className="dn-where" aria-live="polite">
                  <span key={pageNow}>{words.page(pageNow, pageCount ?? Math.max(roots.current.size, 1))}</span>
                </span>
                <button
                  type="button"
                  className="dn-icon"
                  aria-label={words.next}
                  data-tip={words.next}
                  onClick={() => step(1)}
                >
                  <ChevronDown aria-hidden />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </PagesContext.Provider>
  );
}
