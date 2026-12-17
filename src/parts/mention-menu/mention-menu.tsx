'use client';

import { ArrowDown, ArrowUp, CornerDownLeft } from 'lucide-react';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from 'react';

import { composing, holdOnce, usePress } from '@/parts/kit/ui';
import './mention-menu.css';

export type MentionKind = 'command' | 'person' | 'file';

export interface MentionCommand {
  id: string;
  /** Its name, which is also what its chip says, for example "Summarize". */
  name: string;
  /** One short line on what it does. */
  hint: string;
  /** A filled icon. */
  icon: ReactNode;
}

export interface MentionPerson {
  id: string;
  name: string;
  /** Their team, at the right of the row. */
  team: string;
}

export interface MentionFile {
  id: string;
  name: string;
  /** Where it lives, for example "Finance / Planning". */
  place: string;
  /** A filled icon. */
  icon: ReactNode;
}

/** A picked tool, person or file: the stretch of the text its chip covers, and what it stands for. */
export interface MentionToken {
  start: number;
  end: number;
  kind: MentionKind;
  id: string;
}

export interface MentionValue {
  /** The words as typed. Inside a chip the spaces are no-break spaces, so a chip stays on one line. */
  text: string;
  tokens: MentionToken[];
}

/** For a recording: types and presses keys the way a person would, through the same paths. */
export interface MentionMenuHandle {
  type: (text: string) => void;
  press: (key: string) => void;
}

export interface MentionMenuProps {
  value: MentionValue;
  onChange: (value: MentionValue) => void;
  /** What "/" offers. */
  commands: MentionCommand[];
  /** What "@" offers first. */
  people: MentionPerson[];
  /** What "@" offers after the people. */
  files: MentionFile[];
  /**
   * Enter, or the Send button. Without it there is no Send button and Enter makes a new line. Return the request, and
   * Send takes no second press until it has settled.
   */
  onSend?: (value: MentionValue) => void | Promise<unknown>;
  /** Where the menu opens. "auto" hangs it from the "/" or "@", or puts it above the box when there is no room below. */
  side?: 'auto' | 'above' | 'below';
  placeholder?: string;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
  ref?: Ref<MentionMenuHandle>;
}

const WORDS = {
  placeholder: 'Type / for tools, @ to mention',
  label: 'Message',
  tools: 'Tools',
  people: 'People',
  files: 'Files',
  move: 'Move',
  pick: 'Pick',
  close: 'Close',
  /** What the Escape key says on it; no icon for it reads as Escape. */
  esc: 'esc',
  send: 'Send',
  clear: 'Clear',
  nothing: (typed: string) => `Nothing called “${typed}”`,
  /** Read by screen readers as the list narrows. */
  found: (count: number) => (count === 1 ? '1 match' : `${count} matches`),
};

/** The menu's width; in a narrower box it takes the box's width. */
const MENU_WIDE = 340;
/** The tallest the menu gets, to tell whether it fits below the text. */
const MENU_TALL = 320;
/** How far a word can run after its "/" or "@" and still be a search. */
const LONGEST = 40;
/** How tall the fade at the foot of the list is; the CSS draws the same. */
const FADE = 40;

/**
 * A chip's words as they sit in the text: its spaces turn into no-break spaces and a word joiner follows each hyphen
 * or slash, so the line never breaks inside it and the chip moves to the next line whole.
 */
export function chipText(label: string) {
  return label.replace(/ /g, ' ').replace(/([-/–—])(?=.)/g, '$1⁠');
}

interface Query {
  /** Where the "/" or "@" is. */
  at: number;
  caret: number;
  sign: string;
  typed: string;
}

interface Option {
  kind: MentionKind;
  id: string;
  name: string;
  /** What its chip says. */
  label: string;
  hint?: string;
  aside?: string;
  mark: ReactNode;
  round: boolean;
  /** Where the typed letters start in the name. */
  hit: number;
}

interface Spot {
  at: number;
  left: number;
  width: number;
  /** The point it grows from, across its own width. */
  origin: number;
  below: boolean;
  top: number;
}

/** A command chip the pointer rests on: which one, and where its popover hangs in the box. */
interface Peek {
  id: string;
  left: number;
  bottom: number;
}

interface Drawn {
  query: Query;
  options: Option[];
  index: number;
  keys: boolean;
}

/** The "/" or "@" the caret is typing after, if it starts a word and is not part of a chip. */
function findQuery(text: string, caret: number, tokens: MentionToken[]): Query | null {
  if (tokens.some((token) => caret > token.start && caret < token.end)) return null;
  for (let at = caret - 1; at >= 0 && caret - at <= LONGEST; at -= 1) {
    const sign = text[at]!;
    if (/\s/.test(sign)) return null;
    if (sign !== '/' && sign !== '@') continue;
    if (at > 0 && !/\s/.test(text[at - 1]!)) return null;
    if (tokens.some((token) => at >= token.start && at < token.end)) return null;
    return { at, caret, sign, typed: text.slice(at + 1, caret) };
  }
  return null;
}

/** Where the typed letters start a word of the name, or -1. */
function hitAt(name: string, typed: string): number {
  if (!typed) return 0;
  const lower = name.toLowerCase();
  const query = typed.toLowerCase();
  for (let at = 0; at <= lower.length - query.length; at += 1) {
    if ((at === 0 || /[\s\-_.]/.test(lower[at - 1]!)) && lower.startsWith(query, at)) return at;
  }
  return -1;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('');
}

function optionsFor(query: Query, commands: MentionCommand[], people: MentionPerson[], files: MentionFile[]) {
  const options: Option[] = [];
  const add = (option: Omit<Option, 'hit'>) => {
    const hit = hitAt(option.name, query.typed);
    if (hit >= 0) options.push({ ...option, hit });
  };
  if (query.sign === '/') {
    commands.forEach((item) =>
      add({
        kind: 'command',
        id: item.id,
        name: item.name,
        label: item.name,
        hint: item.hint,
        mark: item.icon,
        round: false,
      }),
    );
    return options;
  }
  people.forEach((item) =>
    add({
      kind: 'person',
      id: item.id,
      name: item.name,
      label: `@${item.name}`,
      aside: item.team,
      mark: initials(item.name),
      round: true,
    }),
  );
  files.forEach((item) =>
    add({
      kind: 'file',
      id: item.id,
      name: item.name,
      label: item.name,
      aside: item.place,
      mark: item.icon,
      round: false,
    }),
  );
  return options;
}

/** Replaces one stretch of the text. Chips after it move along; a chip the change cuts into becomes plain text. */
function splice(value: MentionValue, start: number, end: number, insert: string, added?: MentionToken): MentionValue {
  const shift = insert.length - (end - start);
  const tokens = value.tokens.flatMap((token) =>
    token.end <= start
      ? [token]
      : token.start >= end
        ? [{ ...token, start: token.start + shift, end: token.end + shift }]
        : [],
  );
  if (added) tokens.push(added);
  tokens.sort((a, b) => a.start - b.start);
  return { text: value.text.slice(0, start) + insert + value.text.slice(end), tokens };
}

/** What a change typed into the field did, as one splice. The caret marks where the change ended. */
function edited(value: MentionValue, next: string, caret: number): MentionValue {
  const old = value.text;
  const shift = next.length - old.length;
  let end = caret - shift;
  let start = 0;
  if (end >= 0 && end <= old.length && old.slice(end) === next.slice(caret)) {
    const most = Math.min(end, caret);
    while (start < most && old[start] === next[start]) start += 1;
  } else {
    // A change that did not end at the caret, such as an undo: the plain difference.
    const most = Math.min(old.length, next.length);
    while (start < most && old[start] === next[start]) start += 1;
    let tail = 0;
    while (tail < most - start && old[old.length - 1 - tail] === next[next.length - 1 - tail]) tail += 1;
    end = old.length - tail;
  }
  return splice(value, start, end, next.slice(start, end + shift));
}

function Lit({ name, hit, length }: { name: string; hit: number; length: number }) {
  if (!length) return <>{name}</>;
  return (
    <>
      {name.slice(0, hit)}
      <b>{name.slice(hit, hit + length)}</b>
      {name.slice(hit + length)}
    </>
  );
}

/** What a command does, in a small popover over its chip. */
function CommandCard({ command }: { command: MentionCommand }) {
  return (
    <>
      <span className="mm-mark" data-kind="command">
        {command.icon}
      </span>
      <span className="mm-peek-words">
        <span className="mm-peek-name">{command.name}</span>
        <span className="mm-peek-hint">{command.hint}</span>
      </span>
    </>
  );
}

/** How far a card stays from the edge of what crops it. */
const EDGE = 8;

/** A sent command. Its card opens over it, moved left where it would hang past the window or a box that crops it. */
function CommandChip({ id, command, label }: { id: string; command: MentionCommand; label: string }) {
  const place = ({ currentTarget: chip }: SyntheticEvent<HTMLElement>) => {
    const card = chip.querySelector<HTMLElement>('.mm-peek');
    if (!card) return;
    // Shut, the card has no width: it is measured shown for a moment, before anything is drawn.
    const shut = card.offsetWidth === 0;
    if (shut) card.style.display = 'flex';
    const wide = card.offsetWidth;
    if (shut) card.style.removeProperty('display');
    let low = 0;
    let high = document.documentElement.clientWidth;
    for (let box = chip.parentElement; box && box !== document.body; box = box.parentElement) {
      if (getComputedStyle(box).overflowX === 'visible') continue;
      const edges = box.getBoundingClientRect();
      low = Math.max(low, edges.left);
      high = Math.min(high, edges.right);
    }
    const left = chip.getBoundingClientRect().left - 6;
    const over = left + wide - (high - EDGE);
    const back = Math.max(0, Math.min(over, left - (low + EDGE)));
    card.style.setProperty('--mm-back', `${Math.round(back)}px`);
  };
  return (
    <span
      className="mm-chip"
      data-kind="command"
      tabIndex={0}
      aria-describedby={id}
      onPointerEnter={place}
      onFocus={place}
    >
      {label}
      {/* Out of the reading order, so a message reads as written. The chip's description still names it. */}
      <span id={id} className="mm-peek" role="tooltip" aria-hidden>
        <CommandCard command={command} />
      </span>
    </span>
  );
}

/**
 * A sent message, its chips drawn as they were in the box. A command's chip takes the keyboard, and the pointer or
 * the keyboard on it opens what the command does.
 */
export function MentionText({ value, commands = [] }: { value: MentionValue; commands?: MentionCommand[] }) {
  const base = useId();
  const out: ReactNode[] = [];
  let from = 0;
  value.tokens.forEach((token, index) => {
    out.push(value.text.slice(from, token.start));
    const label = value.text.slice(token.start, token.end);
    const command = token.kind === 'command' ? commands.find((item) => item.id === token.id) : undefined;
    out.push(
      command ? (
        <CommandChip key={index} id={`${base}${index}`} command={command} label={label} />
      ) : (
        <span key={index} className="mm-chip" data-kind={token.kind}>
          {label}
        </span>
      ),
    );
    from = token.end;
  });
  out.push(value.text.slice(from));
  return <span className="mm-text">{out}</span>;
}

export function MentionMenu({
  value,
  onChange,
  commands,
  people,
  files,
  onSend,
  side = 'auto',
  placeholder,
  still = false,
  words: ownWords,
  ref,
}: MentionMenuProps) {
  const words = { ...WORDS, ...ownWords };
  const listId = `${useId()}menu`;
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const sign = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const mirrorBox = useRef<HTMLDivElement>(null);
  const peekBox = useRef<HTMLDivElement>(null);

  const { text, tokens } = value;
  const [sel, setSel] = useState({ start: text.length, end: text.length });
  const start = Math.min(sel.start, text.length);
  const end = Math.min(sel.end, text.length);
  /** The "/" or "@" whose menu Escape closed. */
  const [shut, setShut] = useState<number | null>(null);
  const [away, setAway] = useState(false);
  /** Where the caret goes once the text it belongs to is drawn. */
  const want = useRef<{ start: number; end: number } | null>(null);
  /** The caret before its last move, so a caret that lands inside a chip leaves it the way it was going. */
  const before = useRef(end);

  const query = start === end ? findQuery(text, end, tokens) : null;
  const options = query ? optionsFor(query, commands, people, files) : [];
  const listKey = query ? `${query.at}${query.sign}${query.typed}` : '';
  const [pointer, setPointer] = useState({ key: '', index: 0, keys: false });
  const index = pointer.key === listKey ? Math.min(pointer.index, options.length - 1) : 0;
  const keys = pointer.key === listKey && pointer.keys;
  const open = query !== null && query.at !== shut && !away && (options.length > 0 || query.typed.length > 0);
  const lit = start !== end ? tokens.find((token) => token.start === start && token.end === end) : undefined;

  const [spot, setSpot] = useState<Spot | null>(null);
  const [room, setRoom] = useState(0);
  const shown = open && spot !== null && spot.at === query.at;
  const at = query?.at;

  // What the menu showed last, so it can leave as it was.
  const kept = useRef<Drawn | null>(null);
  if (shown) kept.current = { query, options, index, keys };
  const [wasShown, setWasShown] = useState(shown);
  const [leaving, setLeaving] = useState(false);
  if (wasShown !== shown) {
    setWasShown(shown);
    setLeaving(!shown && !still);
  }
  const drawn: Drawn | null = shown ? { query, options, index, keys } : leaving ? kept.current : null;

  // The chips lie under the field, so the pointer is matched to them by where they are drawn.
  const [peek, setPeek] = useState<Peek | null>(null);
  const lastPeek = useRef<Peek | null>(null);
  if (peek) lastPeek.current = peek;
  const peekCommand = lastPeek.current && commands.find((item) => item.id === lastPeek.current?.id);
  const findPeek = (event: PointerEvent<HTMLDivElement>) => {
    const box = root.current;
    const copy = mirrorBox.current;
    if (still || !box || !copy || event.pointerType === 'touch') return;
    const frame = box.getBoundingClientRect();
    let next: Peek | null = null;
    copy.querySelectorAll<HTMLElement>('.mm-chip[data-kind="command"]').forEach((chip) => {
      for (const rect of chip.getClientRects()) {
        const over =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        if (over)
          next = { id: chip.dataset.id ?? '', left: rect.left - frame.left, bottom: frame.bottom - rect.top + 8 };
      }
    });
    setPeek((now) => (now?.id === next?.id && now?.left === next?.left && now?.bottom === next?.bottom ? now : next));
  };

  // Kept inside the box at the right.
  useLayoutEffect(() => {
    const card = peekBox.current;
    const box = root.current;
    if (!card || !box || !peek) return;
    card.style.left = `${Math.max(0, Math.min(peek.left - 4, box.offsetWidth - card.offsetWidth))}px`;
  }, [peek]);

  const [more, setMore] = useState(false);
  const measure = () => {
    const el = list.current;
    setMore(el !== null && el.scrollHeight - el.scrollTop - el.clientHeight > 1);
  };

  /** Every change goes through here, so the caret, the chips and the menu agree. */
  const commit = (next: MentionValue, from: number, to = from) => {
    const found = findQuery(next.text, to, next.tokens);
    if (!found || found.at !== shut) setShut(null);
    setSel({ start: from, end: to });
    before.current = to;
    want.current = { start: from, end: to };
    onChange(next);
  };

  const pick = (option: Option) => {
    if (!query) return;
    const label = chipText(option.label);
    const chipEnd = query.at + label.length;
    const space = text[query.caret] === ' ' ? '' : ' ';
    const added = { start: query.at, end: chipEnd, kind: option.kind, id: option.id };
    commit(splice(value, query.at, query.caret, label + space, added), chipEnd + 1);
  };

  // Right after a pick, Enter stands for something new: a second press meant for the menu does not send the message.
  const press = usePress(tokens.length);
  const send = (event: { detail: number } | null) => {
    if (!text.trim()) field.current?.focus();
    else press(event, () => onSend?.(value));
  };

  /** What a key does, from the keyboard or from a recording. True when it was used. */
  const act = (key: string, shift: boolean) => {
    if (open) {
      const count = options.length;
      if (count && (key === 'ArrowDown' || key === 'ArrowUp')) {
        setPointer({ key: listKey, index: (index + (key === 'ArrowDown' ? 1 : -1) + count) % count, keys: true });
        return true;
      }
      if (count && (key === 'Home' || key === 'End')) {
        setPointer({ key: listKey, index: key === 'Home' ? 0 : count - 1, keys: true });
        return true;
      }
      if (count && (key === 'Enter' || (key === 'Tab' && !shift))) {
        pick(options[index]!);
        return true;
      }
      // Nothing to pick: Enter does nothing rather than send a half-typed name.
      if (key === 'Enter' && !shift) return true;
      if (key === 'Escape') {
        setShut(query.at);
        return true;
      }
    }
    // Right beside a chip, the first Backspace or Delete lights the chip; the next takes it out whole.
    if (start === end && (key === 'Backspace' || key === 'Delete')) {
      const chip = tokens.find((token) => (key === 'Backspace' ? token.end : token.start) === start);
      if (chip) {
        setSel({ start: chip.start, end: chip.end });
        before.current = chip.end;
        want.current = { start: chip.start, end: chip.end };
        return true;
      }
    }
    if (key === 'Enter' && !shift && onSend) {
      send(null);
      return true;
    }
    return false;
  };

  useImperativeHandle(ref, () => ({
    type: (typed: string) => commit(splice(value, start, end, typed), start + typed.length),
    press: (key: string) => {
      if (act(key, false) || key !== 'Backspace') return;
      if (start !== end) commit(splice(value, start, end, ''), start);
      else if (start > 0) commit(splice(value, start - 1, start, ''), start - 1);
    },
  }));

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (composing(event)) return;
    // A held Enter picks once, and never sends what the pick left half written.
    if (event.key === 'Enter' && event.repeat && !event.shiftKey && (open || onSend)) {
      event.preventDefault();
      return;
    }
    if (!act(event.key, event.shiftKey)) return;
    event.preventDefault();
    // Escape closed the menu; a dialog round the box stays open.
    if (event.key === 'Escape') event.stopPropagation();
  };

  const onInput = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setPeek(null);
    const el = event.currentTarget;
    const next = edited(value, el.value, el.selectionEnd);
    const found = findQuery(next.text, el.selectionEnd, next.tokens);
    if (!found || found.at !== shut) setShut(null);
    setSel({ start: el.selectionStart, end: el.selectionEnd });
    before.current = el.selectionEnd;
    onChange(next);
  };

  // A chip is one thing: the caret never stops inside it.
  const onSelect = () => {
    const el = field.current;
    if (!el) return;
    let from = el.selectionStart;
    let to = el.selectionEnd;
    const inside = from === to ? tokens.find((token) => from > token.start && from < token.end) : undefined;
    if (inside) {
      const was = before.current;
      const edge =
        was <= inside.start
          ? inside.end
          : was >= inside.end
            ? inside.start
            : from - inside.start < inside.end - from
              ? inside.start
              : inside.end;
      el.setSelectionRange(edge, edge);
      from = edge;
      to = edge;
    }
    before.current = to;
    if (from !== sel.start || to !== sel.end) setSel({ start: from, end: to });
    const found = from === to ? findQuery(text, to, tokens) : null;
    if (!found || found.at !== shut) setShut(null);
  };

  // React hears a caret moved by a key or the mouse. The field's own event also catches one moved by a script.
  const latestSelect = useRef(onSelect);
  latestSelect.current = onSelect;
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const run = () => latestSelect.current();
    el.addEventListener('selectionchange', run);
    return () => el.removeEventListener('selectionchange', run);
  }, []);

  const onBoxClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target as HTMLElement).closest('button, textarea')) field.current?.focus();
  };

  // The caret a pick or a recording asked for, once its text is in the field.
  useLayoutEffect(() => {
    const el = field.current;
    const next = want.current;
    want.current = null;
    if (!el || !next || document.activeElement !== el) return;
    if (el.selectionStart !== next.start || el.selectionEnd !== next.end) el.setSelectionRange(next.start, next.end);
  });

  // The menu hangs from its "/" or "@". Which side it opens on is settled once, when it opens, so it never flips.
  useLayoutEffect(() => {
    const mark = sign.current;
    const box = root.current;
    const scroller = area.current;
    if (!open || at === undefined || !mark || !box || !scroller) return;
    const x = scroller.offsetLeft + mark.offsetLeft - scroller.scrollLeft;
    const width = Math.min(MENU_WIDE, box.offsetWidth);
    const left = Math.round(Math.max(0, Math.min(x - 12, box.offsetWidth - width)));
    const top = Math.round(scroller.offsetTop + mark.offsetTop - scroller.scrollTop + mark.offsetHeight + 6);
    const origin = Math.round(Math.max(0, Math.min(x - left + 4, width)));
    setSpot((last) => {
      const below =
        last?.at === at
          ? last.below
          : side === 'below' ||
            (side === 'auto' && window.innerHeight - mark.getBoundingClientRect().bottom > MENU_TALL);
      if (
        last &&
        last.at === at &&
        last.left === left &&
        last.width === width &&
        last.origin === origin &&
        last.below === below &&
        last.top === top
      )
        return last;
      return { at, left, width, origin, below, top };
    });
  }, [open, at, text, side, room]);

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const watch = new ResizeObserver(() => setRoom((count) => count + 1));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  // The row the keys are on stays in view, with its group's title when it is the first in its group, and clear of the
  // fade at the foot while rows follow it.
  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !shown) return;
    const row = el.querySelector<HTMLElement>(`[data-index="${index}"]`);
    if (row) {
      const group = row.closest<HTMLElement>('[role="group"]');
      const top = group && group.querySelector('[role="option"]') === row ? group.offsetTop : row.offsetTop;
      const last = !el.querySelector(`[data-index="${index + 1}"]`);
      const bottom = row.offsetTop + row.offsetHeight + (last ? 0 : FADE);
      if (top < el.scrollTop) el.scrollTop = top;
      else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    }
    setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 1);
  }, [index, listKey, shown]);

  // The text drawn under the field: chips where tokens are, and the "/" or "@" marked so the menu can find it.
  const mirror: ReactNode[] = [];
  let from = 0;
  const plain = (to: number) => {
    if (query && query.at >= from && query.at < to) {
      mirror.push(text.slice(from, query.at));
      mirror.push(
        <span key="sign" ref={sign}>
          {text[query.at]}
        </span>,
      );
      mirror.push(text.slice(query.at + 1, to));
    } else mirror.push(text.slice(from, to));
    from = to;
  };
  const seen = new Map<string, number>();
  tokens.forEach((token) => {
    if (token.start < from || token.end > text.length) return;
    plain(token.start);
    const name = `${token.kind}:${token.id}`;
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    mirror.push(
      <span
        key={`${name}:${count}`}
        className="mm-chip"
        data-kind={token.kind}
        data-id={token.id}
        data-lit={token === lit}
        data-after-chip={tokens.some((other) => other.end === token.start - 1)}
        data-before-chip={tokens.some((other) => other.start === token.end + 1)}
      >
        {text.slice(token.start, token.end)}
      </span>,
    );
    from = token.end;
  });
  plain(text.length);

  const row = (view: Drawn, option: Option, at: number) => {
    const on = at === view.index;
    return (
      <div
        key={option.id}
        id={`${listId}-${at}`}
        className="mm-opt"
        role="option"
        aria-selected={on}
        data-index={at}
        data-keys={on && view.keys}
        onPointerMove={() => {
          if (!on || view.keys) setPointer({ key: listKey, index: at, keys: false });
        }}
        onClick={() => pick(option)}
      >
        <span className="mm-mark" data-round={option.round}>
          {option.mark}
        </span>
        <span className="mm-name">
          <Lit name={option.name} hit={option.hit} length={view.query.typed.length} />
        </span>
        {option.hint && (
          <span className="mm-hint">
            <span aria-hidden>·</span> {option.hint}
          </span>
        )}
        {option.aside && <span className="mm-aside">{option.aside}</span>}
      </div>
    );
  };

  const groups = drawn
    ? drawn.query.sign === '/'
      ? [{ kind: 'command', title: '', rows: drawn.options }]
      : [
          { kind: 'person', title: words.people, rows: drawn.options.filter((option) => option.kind === 'person') },
          { kind: 'file', title: words.files, rows: drawn.options.filter((option) => option.kind === 'file') },
        ].filter((group) => group.rows.length > 0)
    : [];

  const said = open ? (options.length ? words.found(options.length) : words.nothing(query.typed)) : '';
  const ready = text.trim().length > 0;

  return (
    <div ref={root} className="mm" data-still={still} data-lit={lit !== undefined}>
      <div className="mm-box" onClick={onBoxClick} onPointerMove={findPeek} onPointerLeave={() => setPeek(null)}>
        <div ref={area} className="mm-field" onScroll={() => setPeek(null)}>
          <div ref={mirrorBox} className="mm-mirror" aria-hidden>
            {mirror}
            {'​'}
          </div>
          <textarea
            ref={field}
            className="mm-input"
            rows={1}
            // The field cannot leave a chip out of its spell check, and a wavy line under a name reads as a mistake.
            spellCheck={false}
            value={text}
            placeholder={placeholder ?? words.placeholder}
            aria-label={words.label}
            role="combobox"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={shown}
            aria-controls={shown ? listId : undefined}
            aria-activedescendant={shown && options.length ? `${listId}-${index}` : undefined}
            onChange={onInput}
            onSelect={onSelect}
            onKeyDown={onKeyDown}
            onFocus={() => setAway(false)}
            onBlur={() => setAway(true)}
          />
        </div>
        {onSend && (
          <div className="mm-bar">
            <button
              type="button"
              className="mm-send"
              data-ready={ready}
              data-tip={words.send}
              aria-label={words.send}
              onClick={send}
              onKeyDown={holdOnce}
            >
              <ArrowUp aria-hidden />
            </button>
          </div>
        )}
      </div>

      {drawn && spot && (
        <div
          className="mm-menu"
          data-open={shown}
          data-side={spot.below ? 'below' : 'above'}
          style={{
            left: spot.left,
            width: spot.width,
            top: spot.below ? spot.top : undefined,
            transformOrigin: `${spot.origin}px ${spot.below ? '0' : '100%'}`,
          }}
          // The menu never takes the caret out of the text.
          onMouseDown={(event) => event.preventDefault()}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && !shown) setLeaving(false);
          }}
        >
          {drawn.options.length > 0 ? (
            <>
              <div
                ref={list}
                id={listId}
                className="mm-list"
                role="listbox"
                aria-label={drawn.query.sign === '/' ? words.tools : `${words.people}, ${words.files}`}
                data-kind={drawn.query.sign === '/' ? 'command' : 'mention'}
                data-more={more}
                onScroll={measure}
              >
                {groups.map((group) =>
                  group.title ? (
                    <div key={group.kind} role="group" aria-labelledby={`${listId}-${group.kind}`}>
                      <div id={`${listId}-${group.kind}`} className="mm-title" role="presentation">
                        {group.title}
                      </div>
                      {group.rows.map((option) => row(drawn, option, drawn.options.indexOf(option)))}
                    </div>
                  ) : (
                    group.rows.map((option, at) => row(drawn, option, at))
                  ),
                )}
              </div>
              <div className="mm-foot" aria-hidden>
                <span>
                  <ArrowUp />
                  <ArrowDown />
                  {words.move}
                </span>
                <span>
                  <CornerDownLeft />
                  {words.pick}
                </span>
                <span>
                  <b>{words.esc}</b>
                  {words.close}
                </span>
              </div>
            </>
          ) : (
            <div className="mm-empty">
              <span className="mm-empty-title">{words.nothing(drawn.query.typed)}</span>
              <button
                type="button"
                className="mm-empty-clear"
                tabIndex={-1}
                onClick={() => {
                  if (query) commit(splice(value, query.at + 1, query.caret, ''), query.at + 1);
                }}
              >
                {words.clear}
              </button>
            </div>
          )}
        </div>
      )}

      {peekCommand && lastPeek.current && (
        <div
          ref={peekBox}
          className="mm-peek"
          data-open={peek !== null && !shown}
          aria-hidden
          style={{ left: lastPeek.current.left, bottom: lastPeek.current.bottom }}
        >
          <CommandCard command={peekCommand} />
        </div>
      )}

      <span className="mm-sr" role="status">
        {said}
      </span>
    </div>
  );
}
