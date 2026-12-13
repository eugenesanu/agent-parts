'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ArrowUp, CornerDownLeft, TextQuote, X } from 'lucide-react';

import { composing, holdOnce, usePress } from '@/parts/kit/ui';

import './reply-line.css';

export interface ReplyLineQuote {
  /** The id of the turn whose answer the words come from. */
  turn: string;
  /** Where the words start and end in that answer, counted in characters. */
  start: number;
  end: number;
}

export interface ReplyLineTurn {
  id: string;
  /** What the person wrote. */
  message: string;
  /** The words of an earlier answer this message replies to. */
  quote?: ReplyLineQuote;
  /** The agent's answer, as plain text. A blank line starts a new paragraph. Leave out until it starts. */
  answer?: string;
  /** While the answer arrives: how many of its characters are out. Leave out once it is whole. */
  arrived?: number;
}

export type ReplyLineState = 'answer' | 'selected' | 'quoted' | 'sent' | 'jump';

export interface ReplyLineProps {
  /** The conversation, oldest first. */
  turns: ReplyLineTurn[];
  /** Called with what the person wrote and the words they replied to. Add it as a new turn. */
  onSend?: (message: string, quote?: ReplyLineQuote) => void;
  placeholder?: string;
  /** For a picture: words drawn as picked, with Reply hung over them. */
  defaultPick?: ReplyLineQuote;
  /** For a picture: words already quoted in the box, and what is typed under them. */
  defaultQuote?: ReplyLineQuote;
  defaultDraft?: string;
  /** For a picture: words lit in their answer, as when the quote in a message is pressed. */
  defaultFlash?: ReplyLineQuote;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  reply: 'Reply',
  placeholder: 'Ask, or say what to do',
  placeholderQuoted: 'Ask about these words',
  message: 'Message',
  send: 'Send',
  remove: 'Remove the quote',
  removed: 'Quote removed',
  show: 'Show these words in the answer',
  /** How an answer tells a screen reader that its lines can be picked. */
  hint: 'Arrow keys pick a sentence. Enter replies to it.',
  /** Read once by screen readers when the quote is put in the box. */
  replying: (words: string) => `Replying to: ${words}`,
  picked: (index: number, count: number, words: string) => `Sentence ${index} of ${count}: ${words}`,
};

/** How long a selection must rest before Reply shows, in ms, when it was not made with a pressed pointer. */
const SETTLE_MS = 180;
/** Room between the picked words and Reply, and between Reply and the thread's edges, in px. */
const GAP = 6;
const EDGE = 4;
/** How far Reply reaches back over the end of the words, so it reads as theirs. */
const REACH = 14;
/** How near the foot the thread must rest to keep following new words, in px. */
const FOOT = 12;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Span {
  start: number;
  end: number;
}

/** Paragraphs of an answer: a blank line starts a new one. */
function paragraphsOf(text: string): Span[] {
  const spans: Span[] = [];
  const blank = /\n\s*\n/g;
  let at = 0;
  for (let found = blank.exec(text); found; found = blank.exec(text)) {
    spans.push({ start: at, end: found.index });
    at = found.index + found[0].length;
  }
  spans.push({ start: at, end: text.length });
  return spans;
}

/** The span with the spaces at its ends left off, or null when nothing else is in it. */
function trimmed(text: string, start: number, end: number): Span | null {
  while (start < end && /\s/.test(text[start]!)) start++;
  while (end > start && /\s/.test(text[end - 1]!)) end--;
  return end > start ? { start, end } : null;
}

/** The sentences of an answer, which the keyboard steps through. */
function sentencesOf(text: string): Span[] {
  const sentences: Span[] = [];
  for (const paragraph of paragraphsOf(text)) {
    const body = text.slice(paragraph.start, paragraph.end);
    const sentence = /[^.!?…]+(?:[.!?…]+["”’)\]]*|$)/g;
    for (let found = sentence.exec(body); found; found = sentence.exec(body)) {
      const at = paragraph.start + found.index;
      const span = trimmed(text, at, at + found[0].length);
      if (span) sentences.push(span);
    }
  }
  return sentences;
}

const wordsOf = (text: string, span: Span) => text.slice(span.start, span.end).replace(/\s+/g, ' ');
const elementOf = (node: Node) => (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement);

/** Where a point of a selection falls in an answer's text, in characters. */
function offsetIn(answer: HTMLElement, node: Node, offset: number, length: number): number {
  const paragraphs = [...answer.querySelectorAll<HTMLElement>('[data-at]')];
  for (const paragraph of paragraphs) {
    if (!paragraph.contains(node)) continue;
    const before = document.createRange();
    before.setStart(paragraph, 0);
    before.setEnd(node, offset);
    return Number(paragraph.dataset.at) + before.toString().length;
  }
  // A point between paragraphs stands at the start of the next one, or at the end of the text.
  const point = document.createRange();
  point.setStart(node, offset);
  const next = paragraphs.find((paragraph) => point.comparePoint(paragraph, 0) >= 0);
  return next ? Number(next.dataset.at) : length;
}

/** An answer still arriving cannot be quoted: its words are still moving. */
const isWhole = (turn: ReplyLineTurn) =>
  turn.answer !== undefined && (turn.arrived === undefined || turn.arrived >= turn.answer.length);

type Kind = 'pick' | 'flash' | 'wash' | 'fade';
interface Lit extends Span {
  kind: Kind;
  n: number;
}
const RANK: Record<Kind, number> = { pick: 4, flash: 3, wash: 2, fade: 1 };

/** How the words were picked: a drag or a long press, the arrow keys, or the page that drew the part. */
type Via = 'pointer' | 'touch' | 'keys' | 'given';
interface Pick {
  quote: ReplyLineQuote;
  via: Via;
  n: number;
}

const sameQuote = (a: ReplyLineQuote | null | undefined, b: ReplyLineQuote | null | undefined) =>
  !!a && !!b && a.turn === b.turn && a.start === b.start && a.end === b.end;

export function ReplyLine({
  turns,
  onSend,
  placeholder,
  defaultPick,
  defaultQuote,
  defaultDraft = '',
  defaultFlash,
  still = false,
  words: ownWords,
}: ReplyLineProps) {
  const words = { ...WORDS, ...ownWords };
  const [pick, setPick] = useState<Pick | null>(defaultPick ? { quote: defaultPick, via: 'given', n: 0 } : null);
  const [quote, setQuote] = useState<ReplyLineQuote | null>(defaultQuote ?? null);
  const [draft, setDraft] = useState(defaultDraft);
  const [flash, setFlash] = useState<{ quote: ReplyLineQuote; n: number } | null>(
    defaultFlash ? { quote: defaultFlash, n: 0 } : null,
  );
  // The quote a send or a remove took out of the box: its wash fades from the answer.
  const [fade, setFade] = useState<{ quote: ReplyLineQuote; n: number } | null>(null);
  const [said, setSaid] = useState('');
  // Turns there from the start stand still; turns added later rise in.
  const [first] = useState(() => new Set(turns.map((turn) => turn.id)));

  // Reply stays a moment after its words are let go, to leave. A still picture has no leaving.
  const [lastPick, setLastPick] = useState<Pick | null>(pick);
  if (pick && pick !== lastPick) setLastPick(pick);
  const keyPick = pick ?? (still ? null : lastPick);

  // The chip keeps its words while it folds away.
  const [lastQuote, setLastQuote] = useState(quote);
  if (quote && quote !== lastQuote) setLastQuote(quote);
  const chip = quote ?? lastQuote;

  const hintId = useId();
  const chipId = useId();
  const thread = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // The browser's own selection, while Reply hangs over it.
  const range = useRef<Range | null>(null);
  const dragging = useRef(false);
  const touched = useRef(false);
  const count = useRef(0);
  const pinned = useRef(!defaultFlash);

  const turnsRef = useRef(turns);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  const textOf = (from: ReplyLineQuote) => wordsOf(turns.find((turn) => turn.id === from.turn)?.answer ?? '', from);

  /** The selection, when it lies inside one whole answer of this thread. */
  const readSelection = (): { quote: ReplyLineQuote; range: Range } | null => {
    const selection = document.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
    const picked = selection.getRangeAt(0);
    const answer = elementOf(picked.startContainer)?.closest<HTMLElement>('.rl-answer');
    if (!answer || !content.current?.contains(answer)) return null;
    const turn = turnsRef.current.find((item) => item.id === answer.dataset.turn);
    if (!turn || !isWhole(turn)) return null;
    const text = turn.answer ?? '';
    let end: number;
    if (answer.contains(picked.endContainer)) {
      end = offsetIn(answer, picked.endContainer, picked.endOffset, text.length);
    } else {
      // A triple click runs on to the start of what follows. Only that empty run may leave the answer.
      const tail = document.createRange();
      tail.setStart(answer, answer.childNodes.length);
      tail.setEnd(picked.endContainer, picked.endOffset);
      if (tail.toString().trim()) return null;
      end = text.length;
    }
    const start = offsetIn(answer, picked.startContainer, picked.startOffset, text.length);
    const span = trimmed(text, start, end);
    return span ? { quote: { turn: turn.id, ...span }, range: picked.cloneRange() } : null;
  };
  const readRef = useRef(readSelection);
  useEffect(() => {
    readRef.current = readSelection;
  });

  /** Hangs Reply just over the end of the picked words, inside the thread, growing from the corner nearest them. */
  const place = () => {
    const holder = spot.current;
    const inner = content.current;
    const box = thread.current;
    if (!holder || !inner || !box || !keyPick) return;
    let rects: DOMRect[] = [];
    if (keyPick.via === 'pointer' || keyPick.via === 'touch') {
      rects = [...(range.current?.getClientRects() ?? [])];
    } else {
      rects = [...inner.querySelectorAll('.rl-mark[data-kind="pick"]')].flatMap((mark) => [...mark.getClientRects()]);
    }
    const lines = rects.filter((rect) => rect.width > 0);
    const end = lines[lines.length - 1];
    if (!end) return;
    const frame = inner.getBoundingClientRect();
    // A scale on the page round the part: measure in the part's own pixels.
    const scale = frame.width / inner.offsetWidth || 1;
    const width = holder.offsetWidth;
    const height = holder.offsetHeight;
    const x = (end.right - frame.left) / scale;
    const top = (end.top - frame.top) / scale;
    const bottom = (end.bottom - frame.top) / scale;
    // Under a finger the phone's own menu takes the room above, and over the last line of a longer pick stand its own
    // words: in both cases Reply hangs below.
    const wraps = end.top > lines[0]!.top + 4;
    const below = keyPick.via === 'touch' || wraps || top - GAP - height < box.scrollTop + EDGE;
    const fromRight = x - REACH + width > inner.offsetWidth - EDGE;
    const left = Math.max(EDGE, fromRight ? x + REACH - width : x - REACH);
    const y = below ? bottom + GAP : top - GAP - height;
    holder.style.transform = `translate(${Math.round(left)}px, ${Math.round(y)}px)`;
    holder.dataset.below = String(below);
    holder.dataset.right = String(fromRight);
  };
  const placeRef = useRef(place);
  useEffect(() => {
    placeRef.current = place;
  });

  // Placed before it is painted, so Reply never shows anywhere but over its words.
  useLayoutEffect(() => {
    place();
    // Only a new pick moves Reply; the observer below follows words that wrap anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyPick]);

  useEffect(() => {
    const inner = content.current;
    if (!inner) return;
    const observer = new ResizeObserver(() => placeRef.current());
    observer.observe(inner);
    document.fonts?.ready.then(() => placeRef.current());
    return () => observer.disconnect();
  }, []);

  /** Notes whether the thread has more above or below, for its edge fades, and whether it rests at its foot. */
  const edges = (follow: boolean) => {
    const box = thread.current;
    if (!box) return;
    const room = box.scrollHeight - box.clientHeight;
    box.dataset.above = String(box.scrollTop > 1);
    box.dataset.below = String(box.scrollTop < room - 1);
    if (follow) pinned.current = box.scrollTop >= room - FOOT;
  };

  // A thread resting at its foot stays there while new words come in.
  useLayoutEffect(() => {
    const box = thread.current;
    if (box && pinned.current && !flash) box.scrollTop = box.scrollHeight;
    edges(false);
  });

  // Lit words out of sight are brought into view first, and light up once they are there.
  useLayoutEffect(() => {
    const box = thread.current;
    const marks = content.current?.querySelectorAll<HTMLElement>('.rl-mark[data-kind="flash"]');
    if (!flash || !box || !marks?.length) return;
    const frame = box.getBoundingClientRect();
    const scale = frame.width / box.offsetWidth || 1;
    const top = (marks[0]!.getBoundingClientRect().top - frame.top) / scale;
    const bottom = (marks[marks.length - 1]!.getBoundingClientRect().bottom - frame.top) / scale;
    const room = box.clientHeight;
    if (top >= 24 && bottom <= room - 24) return;
    const smooth = !still && !reducedMotion();
    box.scrollTo({
      top: box.scrollTop + top - Math.max(24, (room - (bottom - top)) / 2),
      behavior: smooth ? 'smooth' : 'auto',
    });
    if (smooth) marks.forEach((mark) => (mark.style.animationDelay = '280ms'));
  }, [flash, still]);

  // A selection made with a mouse, a finger or the keyboard: Reply shows once it rests, and goes when it is let go.
  useEffect(() => {
    if (still) return;
    let timer: number | undefined;
    const settle = () => {
      const found = readRef.current();
      if (found) {
        range.current = found.range;
        count.current += 1;
        setPick({ quote: found.quote, via: touched.current ? 'touch' : 'pointer', n: count.current });
      } else {
        setPick((now) => (now && (now.via === 'pointer' || now.via === 'touch') ? null : now));
      }
    };
    const onChange = () => {
      if (dragging.current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, SETTLE_MS);
    };
    const onUp = () => {
      if (!dragging.current) return;
      dragging.current = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 0);
    };
    // A press anywhere but on Reply lets go of words picked from the keyboard or drawn by the page.
    const onDown = (event: PointerEvent) => {
      if (spot.current?.contains(event.target as Node)) return;
      setPick((now) => (now && (now.via === 'keys' || now.via === 'given') ? null : now));
    };
    document.addEventListener('selectionchange', onChange);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [still]);

  // Escape puts Reply away, wherever focus is.
  const hasPick = Boolean(pick);
  useEffect(() => {
    if (!hasPick || still) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (range.current && document.getSelection()?.containsNode(content.current as Node, true)) {
        document.getSelection()?.removeAllRanges();
      }
      setPick(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hasPick, still]);

  const reply = () => {
    if (!pick) return;
    if (pick.via === 'pointer' || pick.via === 'touch') document.getSelection()?.removeAllRanges();
    setPick(null);
    setQuote(pick.quote);
    setFade(null);
    setSaid(words.replying(textOf(pick.quote)));
    field.current?.focus({ preventScroll: true });
  };

  const removeQuote = () => {
    if (quote) {
      count.current += 1;
      setFade({ quote, n: count.current });
    }
    setQuote(null);
    setSaid(words.removed);
    field.current?.focus({ preventScroll: true });
  };

  const send = () => {
    const message = draft.trim();
    // With nothing written the key puts the caret in the box instead of doing nothing.
    if (!message) {
      field.current?.focus();
      return;
    }
    if (quote) {
      count.current += 1;
      setFade({ quote, n: count.current });
    }
    setQuote(null);
    setDraft('');
    pinned.current = true;
    onSend?.(message, quote ?? undefined);
    field.current?.focus({ preventScroll: true });
  };

  // One press sends once. Just after the quote in the box changed, a press does not send: it was meant for the message
  // as it stood.
  const press = usePress(quote);

  const jump = (to: ReplyLineQuote) => {
    pinned.current = false;
    count.current += 1;
    setFlash({ quote: to, n: count.current });
  };

  const pickSentence = (turn: ReplyLineTurn, index: number) => {
    const text = turn.answer ?? '';
    const sentences = sentencesOf(text);
    const sentence = sentences[index];
    if (!sentence) return;
    count.current += 1;
    setPick({ quote: { turn: turn.id, ...sentence }, via: 'keys', n: count.current });
    setSaid(words.picked(index + 1, sentences.length, wordsOf(text, sentence)));
  };

  const onAnswerKey = (turn: ReplyLineTurn, event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || !isWhole(turn)) return;
    const sentences = sentencesOf(turn.answer ?? '');
    const at =
      pick?.via === 'keys' && pick.quote.turn === turn.id
        ? sentences.findIndex((sentence) => sentence.start === pick.quote.start)
        : -1;
    const last = sentences.length - 1;
    let to: number;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') to = at < 0 ? 0 : Math.min(at + 1, last);
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') to = at < 0 ? last : Math.max(at - 1, 0);
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = last;
    else if ((event.key === 'Enter' || event.key === ' ') && at >= 0) {
      event.preventDefault();
      reply();
      return;
    } else return;
    event.preventDefault();
    pickSentence(turn, to);
  };

  const litFor = (turn: ReplyLineTurn): Lit[] => {
    const lit: Lit[] = [];
    const add = (from: ReplyLineQuote | null | undefined, kind: Kind, n: number) => {
      if (from && from.turn === turn.id) lit.push({ start: from.start, end: from.end, kind, n });
    };
    // A selection the browser draws needs no paint of ours: its own is styled to match.
    if (pick && (pick.via === 'keys' || pick.via === 'given')) add(pick.quote, 'pick', pick.n);
    add(flash?.quote, 'flash', flash?.n ?? 0);
    add(quote, 'wash', 0);
    if (!sameQuote(fade?.quote, quote)) add(fade?.quote, 'fade', fade?.n ?? 0);
    return lit;
  };

  const onLitEnd = (kind: Kind, event: AnimationEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (kind === 'flash' && !still) setFlash(null);
    if (kind === 'fade') setFade(null);
  };

  /** One paragraph of an answer, its lit words marked and, while it arrives, the caret after the last word out. */
  const drawParagraph = (text: string, paragraph: Span, shown: number, typing: boolean, lit: Lit[]) => {
    const out = Math.min(paragraph.end, shown);
    const cuts = new Set([paragraph.start, out]);
    for (const item of lit) {
      if (item.end <= paragraph.start || item.start >= out) continue;
      cuts.add(Math.max(item.start, paragraph.start));
      cuts.add(Math.min(item.end, out));
    }
    const points = [...cuts].sort((a, b) => a - b);
    const pieces: ReactNode[] = [];
    let run: { lit: Lit | null; start: number; end: number } | null = null;
    const flush = () => {
      if (!run) return;
      const piece = text.slice(run.start, run.end);
      const on = run.lit;
      pieces.push(
        on ? (
          <mark
            key={`${on.kind}-${on.n}-${run.start}`}
            className="rl-mark"
            data-kind={on.kind}
            onAnimationEnd={(event) => onLitEnd(on.kind, event)}
          >
            {piece}
          </mark>
        ) : (
          piece
        ),
      );
    };
    for (let index = 0; index < points.length - 1; index++) {
      const [from, to] = [points[index]!, points[index + 1]!];
      const top =
        lit.filter((item) => item.start <= from && item.end >= to).sort((a, b) => RANK[b.kind] - RANK[a.kind])[0] ??
        null;
      if (run && run.lit === top) run.end = to;
      else {
        flush();
        run = { lit: top, start: from, end: to };
      }
    }
    flush();
    return (
      <p key={paragraph.start} data-at={paragraph.start}>
        {pieces}
        {typing && (
          <>
            <span className="rl-caret" aria-hidden />
            <span className="rl-untyped" aria-hidden>
              {text.slice(out, paragraph.end)}
            </span>
          </>
        )}
      </p>
    );
  };

  const drawAnswer = (turn: ReplyLineTurn) => {
    const text = turn.answer ?? '';
    const shown = Math.min(turn.arrived ?? text.length, text.length);
    if (shown <= 0) return null;
    const whole = isWhole(turn);
    const lit = litFor(turn);
    const paragraphs = paragraphsOf(text).filter((paragraph) => paragraph.start < shown || paragraph.start === 0);
    return (
      <div
        className="rl-answer"
        data-turn={turn.id}
        tabIndex={whole && !still ? 0 : undefined}
        aria-busy={!whole || undefined}
        aria-describedby={whole ? hintId : undefined}
        onKeyDown={(event) => onAnswerKey(turn, event)}
        onFocus={(event) => {
          // Reached from the keyboard, an answer picks its first sentence at once, so the way to reply shows.
          if (event.target === event.currentTarget && event.currentTarget.matches(':focus-visible') && !pick) {
            pickSentence(turn, 0);
          }
        }}
        onBlur={(event) => {
          if (spot.current?.contains(event.relatedTarget as Node)) return;
          setPick((now) => (now?.via === 'keys' ? null : now));
        }}
      >
        {paragraphs.map((paragraph, index) =>
          drawParagraph(text, paragraph, shown, !whole && index === paragraphs.length - 1, lit),
        )}
      </div>
    );
  };

  const onThreadDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!(event.target as Element).closest('.rl-answer')) return;
    dragging.current = true;
    touched.current = event.pointerType === 'touch';
  };

  const onFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift and Enter makes a new line. Enter that confirms a typed character does neither.
    if (event.key !== 'Enter' || event.shiftKey || composing(event)) return;
    event.preventDefault();
    // One still held from picking a sentence is not a send.
    if (!event.repeat) press(null, send);
  };

  const arriving = turns.some((turn) => turn.answer !== undefined && !isWhole(turn));
  const state: ReplyLineState = pick ? 'selected' : quote ? 'quoted' : flash ? 'jump' : arriving ? 'sent' : 'answer';
  const ready = draft.trim().length > 0;

  return (
    <div className="rl" data-state={state} data-still={still}>
      <div ref={thread} className="rl-thread" onScroll={() => edges(true)}>
        <div ref={content} className="rl-thread-in" onPointerDown={onThreadDown}>
          {turns.map((turn) => (
            <div key={turn.id} className="rl-turn" data-arrive={!first.has(turn.id) || undefined}>
              <div className="rl-bubble">
                {turn.quote && (
                  <button
                    type="button"
                    className="rl-strip"
                    aria-label={`${words.show}: ${textOf(turn.quote)}`}
                    onClick={() => turn.quote && jump(turn.quote)}
                  >
                    <span className="rl-rule" aria-hidden />
                    <span className="rl-strip-words">{textOf(turn.quote)}</span>
                  </button>
                )}
                {turn.message}
              </div>
              {drawAnswer(turn)}
            </div>
          ))}

          {keyPick && (
            <div ref={spot} className="rl-spot" data-glide={keyPick.via === 'keys' || undefined}>
              <button
                key={keyPick.via === 'keys' ? 'keys' : keyPick.n}
                type="button"
                className="rl-key"
                data-open={Boolean(pick)}
                tabIndex={-1}
                // Pressing Reply must not let go of the selection it is about.
                onPointerDown={(event) => event.preventDefault()}
                onClick={reply}
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget && !pick) setLastPick(null);
                }}
              >
                <TextQuote aria-hidden />
                {words.reply}
                {keyPick.via === 'keys' && <CornerDownLeft className="rl-enter" aria-hidden />}
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        className="rl-box"
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest('button, textarea')) field.current?.focus();
        }}
      >
        <div className="rl-fold" data-open={Boolean(quote)} inert={!quote}>
          <div className="rl-fold-in">
            <div className="rl-chip">
              <span className="rl-rule" aria-hidden />
              <span
                key={chip ? `${chip.turn}-${chip.start}-${chip.end}` : undefined}
                id={chipId}
                className="rl-chip-words"
              >
                {chip ? textOf(chip) : ''}
              </span>
              <button
                type="button"
                className="rl-x"
                aria-label={words.remove}
                data-tip={words.remove}
                onClick={removeQuote}
              >
                <X aria-hidden />
              </button>
            </div>
          </div>
        </div>

        <div className="rl-row">
          {/* The box grows with the text. An unseen copy of the text sits in the same cell and gives the height. */}
          <div className="rl-field">
            <div className="rl-mirror" aria-hidden>
              {draft}
              {'​'}
            </div>
            <textarea
              ref={field}
              className="rl-input"
              rows={1}
              value={draft}
              placeholder={placeholder ?? (quote ? words.placeholderQuoted : words.placeholder)}
              aria-label={words.message}
              aria-describedby={quote ? chipId : undefined}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onFieldKey}
            />
          </div>
          <button
            type="button"
            className="rl-send"
            data-ready={ready}
            aria-label={words.send}
            data-tip={words.send}
            onClick={(event) => press(event, send)}
            onKeyDown={holdOnce}
          >
            <ArrowUp aria-hidden />
          </button>
        </div>
      </div>

      <span id={hintId} className="rl-sr">
        {words.hint}
      </span>
      <span className="rl-sr" role="status">
        {said}
      </span>
    </div>
  );
}
