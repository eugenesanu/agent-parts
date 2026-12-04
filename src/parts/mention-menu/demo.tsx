'use client';

import { useCallback, useEffect, useRef, useState, type SVGProps } from 'react';

import { CalendarIcon, ClipboardCheckIcon, DocIcon, GlobeIcon, PencilIcon, SheetIcon } from '@/parts/kit/icons';

import {
  chipText,
  MentionMenu,
  type MentionCommand,
  type MentionFile,
  type MentionKind,
  type MentionMenuHandle,
  type MentionPerson,
  type MentionValue,
} from './mention-menu';
import './demo.css';

/** A magnifier in the kit's filled style: a thick ring and its handle. */
function SearchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        d="M10.5 3.25A7.25 7.25 0 1 1 10.5 17.75A7.25 7.25 0 1 1 10.5 3.25ZM10.5 6.5A4 4 0 1 0 10.5 14.5A4 4 0 1 0 10.5 6.5Z"
      />
      <path d="M16.1 16.1L20.5 20.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

const COMMANDS: MentionCommand[] = [
  { id: 'summarize', name: 'Summarize', hint: 'Shorten a thread or file', icon: <DocIcon /> },
  { id: 'draft', name: 'Draft a reply', hint: 'Write it in your voice', icon: <PencilIcon /> },
  { id: 'search', name: 'Search', hint: 'Look across files and chats', icon: <SearchIcon /> },
  { id: 'task', name: 'Create a task', hint: 'Add it to the board', icon: <ClipboardCheckIcon /> },
  { id: 'schedule', name: 'Schedule', hint: 'Find a time that works', icon: <CalendarIcon /> },
  { id: 'translate', name: 'Translate', hint: 'Into any language', icon: <GlobeIcon /> },
];

const PEOPLE: MentionPerson[] = [
  { id: 'anna', name: 'Anna Keller', team: 'Finance' },
  { id: 'dana', name: 'Dana Whitlock', team: 'Support' },
  { id: 'marek', name: 'Marek Novak', team: 'Sales' },
  { id: 'arjun', name: 'Arjun Mehta', team: 'Design' },
];

const FILES: MentionFile[] = [
  { id: 'budget', name: 'budget-q3.xlsx', place: 'Finance / Planning', icon: <SheetIcon /> },
  { id: 'plan', name: 'annual-plan.pdf', place: 'Strategy', icon: <DocIcon /> },
  { id: 'refunds', name: 'refund-policy.docx', place: 'Support / Policies', icon: <DocIcon /> },
  { id: 'launch', name: 'launch-notes.md', place: 'Design / Launch', icon: <DocIcon /> },
];

type Piece = string | [label: string, kind: MentionKind, id: string];

/** Text with chips in it, from plain words and [label, kind, id] pieces. */
function compose(...pieces: Piece[]): MentionValue {
  let text = '';
  const tokens: MentionValue['tokens'] = [];
  pieces.forEach((piece) => {
    if (typeof piece === 'string') {
      text += piece;
      return;
    }
    const label = chipText(piece[0]);
    tokens.push({ start: text.length, end: text.length + label.length, kind: piece[1], id: piece[2] });
    text += label;
  });
  return { text, tokens };
}

const EMPTY: MentionValue = { text: '', tokens: [] };

const STATES: Record<string, MentionValue> = {
  empty: EMPTY,
  slash: compose('/'),
  filtered: compose('/s'),
  mention: compose('Share this with @'),
  picked: compose(
    ['Summarize', 'command', 'summarize'],
    ' ',
    ['budget-q3.xlsx', 'file', 'budget'],
    ' for ',
    ['@Anna Keller', 'person', 'anna'],
    ' ',
  ),
  'no-match': compose('/invoice'),
};

/** A person types: quick for words they know, slower while they look for a name. */
const QUICK = 46;
const SEARCHING = 150;

interface Frame {
  value: MentionValue;
  sent: MentionValue[];
}

/** A sent message, its chips drawn as they were in the box. */
function Said({ value }: { value: MentionValue }) {
  const out: (string | MentionValue['tokens'][number])[] = [];
  let from = 0;
  value.tokens.forEach((token) => {
    out.push(value.text.slice(from, token.start), token);
    from = token.end;
  });
  out.push(value.text.slice(from));
  return (
    <>
      {out.map((piece, index) =>
        typeof piece === 'string' ? (
          piece
        ) : (
          <span key={index} className="mmd-chip">
            {value.text.slice(piece.start, piece.end)}
          </span>
        ),
      )}
    </>
  );
}

export function MentionMenuDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "empty", "slash", "filtered", "mention", "picked", "no-match". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "slash" or "mention" types and picks by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // A card that showed the menu open goes on from there: the key that opened it is already typed.
  const opened = !state && from === auto && (auto === 'slash' || auto === 'mention') ? STATES[auto] : undefined;
  const first = state ?? opened ?? EMPTY;
  const [frame, setFrame] = useState<Frame>({ value: first, sent: [] });
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame({ value: first, sent: [] });
  }
  const menu = useRef<MentionMenuHandle>(null);
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  useEffect(() => {
    clear();
    if (state || (auto !== 'slash' && auto !== 'mention')) return clear;
    /** Types the words one letter at a time from a moment on, and says when it is done. */
    const type = (from: number, words: string, each = QUICK) => {
      [...words].forEach((letter, index) => later(from + index * each, () => menu.current?.type(letter)));
      return from + words.length * each;
    };
    let at = opened ? 0 : 700;
    if (!opened) {
      if (auto === 'mention') at = type(at, 'Ask ') + 120;
      at = type(at, auto === 'slash' ? '/' : '@');
    }
    at = type(at + 800, auto === 'slash' ? 'sum' : 'an', SEARCHING);
    later(at + 800, () => menu.current?.press('Enter'));
    type(at + 1400, auto === 'slash' ? 'the refund thread from Monday' : 'to check the March numbers');
    return clear;
  }, [state, opened, nonce, auto, clear, later]);

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} className="mmd" data-still={still} data-opened={Boolean(opened) || undefined}>
      <div className="mmd-thread">
        {frame.sent.map((message, index) => (
          <div key={index} className="mmd-user">
            <Said value={message} />
          </div>
        ))}
      </div>
      <MentionMenu
        ref={menu}
        value={frame.value}
        onChange={(value) => setFrame((current) => ({ ...current, value }))}
        commands={COMMANDS}
        people={PEOPLE}
        files={FILES}
        onSend={(value) => setFrame((current) => ({ value: EMPTY, sent: [...current.sent, value] }))}
        side="above"
        still={still}
      />
    </div>
  );
}
