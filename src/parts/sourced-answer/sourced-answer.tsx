'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUpRight, CircleDashed } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './sourced-answer.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Source {
  id: string;
  icon: ReactNode;
  /** Colour of the icon's square. */
  tint?: string;
  /** The file or system, for example "Q3 report.xlsx". */
  name: string;
  /** Where in it, for example "Summary sheet, row 12". */
  where: string;
  /** The passage the claim rests on, word for word. */
  quote: string;
  /** The part of the quote that carries the claim. It is lit up. */
  mark?: string;
  /** Where the source can be read in full. Its card links there, in a new tab. */
  href?: string;
}

export interface Claim {
  id: string;
  text: string;
  /** The id of its source. Leave out for a line the agent could not back. */
  source?: string;
}

/** An answer is plain text and claims, in reading order. */
export type AnswerPart = string | Claim;

export interface SourcedAnswerProps {
  parts: AnswerPart[];
  sources: Source[];
  /** Words in the card of a line with no source. Without it, `words.guessName`. */
  guessName?: string;
  /** Without it, `words.guessWhere`. */
  guessWhere?: string;
  /** Without it, `words.guessText`. */
  guessText?: string;
  /** Opens this claim's card from the start, pinned. */
  defaultOpen?: string;
  /** Shows the whole answer at once instead of typing it. */
  instant?: boolean;
  /** Called from the card of a line with no source, to have the agent check it. Without it the card has no button. */
  onCheck?: (claimId: string) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  guessName: 'No source',
  guessWhere: 'The agent’s own guess',
  guessText: 'Nothing it read says this. Treat it as an opinion until it is checked.',
  checked: (count: number): ReactNode => (
    <>
      Checked against {count} {count === 1 ? 'source' : 'sources'}
    </>
  ),
  unsourced: (count: number): ReactNode => (
    <>
      {count} {count === 1 ? 'line has' : 'lines have'} no source
    </>
  ),
  /** A chip's label for a screen reader. */
  chip: (number: number) => `Source ${number}`,
  open: 'Open source',
  check: 'Ask it to check',
};

const TYPE_MS = 12;
const LEAVE_MS = 220;
const CARD_WIDTH = 320;
const CARD_GAP = 8;

function lengthOf(part: AnswerPart) {
  return typeof part === 'string' ? part.length : part.text.length;
}

function Quote({ source }: { source: Source }) {
  const at = source.mark ? source.quote.indexOf(source.mark) : -1;
  if (!source.mark || at < 0) return <>{source.quote}</>;
  return (
    <>
      {source.quote.slice(0, at)}
      <mark>{source.mark}</mark>
      {source.quote.slice(at + source.mark.length)}
    </>
  );
}

export function SourcedAnswer({
  parts,
  sources,
  guessName: ownGuessName,
  guessWhere: ownGuessWhere,
  guessText: ownGuessText,
  defaultOpen,
  instant = false,
  onCheck,
  words: ownWords,
  still = false,
}: SourcedAnswerProps) {
  const words = { ...WORDS, ...ownWords };
  const guessName = ownGuessName ?? words.guessName;
  const guessWhere = ownGuessWhere ?? words.guessWhere;
  const guessText = ownGuessText ?? words.guessText;
  const whole = instant || still;
  const total = parts.reduce((sum, part) => sum + lengthOf(part), 0);
  const [count, setCount] = useState(whole ? total : 0);
  const [openId, setOpenId] = useState<string | null>(defaultOpen ?? null);
  const [pinned, setPinned] = useState(Boolean(defaultOpen));
  // The card a part opens with is there from its first frame. Only a card opened after that drops in.
  const [openedWith, setOpenedWith] = useState(defaultOpen ?? null);
  if (openedWith !== null && openId !== openedWith) setOpenedWith(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const chips = useRef(new Map<string, HTMLButtonElement>());
  const card = useRef<HTMLDivElement>(null);
  const leaving = useRef<number | undefined>(undefined);
  // The chip that takes the keyboard back when its card closes under it.
  const refocus = useRef<string | null>(null);

  useEffect(() => {
    if (whole) {
      setCount(total);
      return;
    }
    if (reducedMotion()) {
      setCount(total);
      return;
    }
    let shown = 0;
    setCount(0);
    const timer = window.setInterval(() => {
      shown += 1;
      setCount(shown);
      if (shown >= total) window.clearInterval(timer);
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [whole, total]);

  const done = count >= total;
  const claims = parts.filter((part): part is Claim => typeof part !== 'string');
  const guesses = claims.filter((claim) => !claim.source);
  // Sources are numbered in the order the answer first uses them.
  const order = claims.reduce<string[]>((list, claim) => {
    if (claim.source && !list.includes(claim.source)) list.push(claim.source);
    return list;
  }, []);
  const openClaim = claims.find((claim) => claim.id === openId) ?? null;
  const openSource = openClaim?.source ? (sources.find((source) => source.id === openClaim.source) ?? null) : null;

  const close = useCallback(() => {
    window.clearTimeout(leaving.current);
    if (card.current?.contains(document.activeElement)) refocus.current = openId;
    setPinned(false);
    setOpenId(null);
  }, [openId]);

  useEffect(() => {
    const id = refocus.current;
    refocus.current = null;
    if (id) chips.current.get(id)?.focus({ preventScroll: true });
  }, [openId]);

  const stay = () => window.clearTimeout(leaving.current);
  const leave = () => {
    if (pinned) return;
    window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(() => setOpenId(null), LEAVE_MS);
  };
  const peek = (id: string) => {
    stay();
    if (!pinned) setOpenId(id);
  };
  const pin = (id: string) => {
    stay();
    if (pinned && openId === id) {
      close();
      return;
    }
    setPinned(true);
    setOpenId(id);
  };

  // A press on a claim pins its card and a second one unpins it, so the second click of a double click is dropped. This
  // guard follows no state: the card a pointer opens on its way in must not swallow the click that pins it.
  const press = usePress();
  // The card's own key asks the agent to check, so it waits until the card has stood a moment: a card that drops in
  // under a moving pointer takes no click meant for the line beneath.
  const ask = usePress(openId);

  // The card hangs right under its chip and never leaves the answer's width.
  // Offsets, not screen boxes: a scaled or not yet shown frame (a card on the home page) reports shrunk boxes.
  useLayoutEffect(() => {
    const chip = openId ? chips.current.get(openId) : null;
    const box = root.current;
    if (!chip || !box) {
      setPlace(null);
      return;
    }
    let x = chip.offsetWidth / 2;
    let y = chip.offsetHeight;
    for (let node: HTMLElement | null = chip; node && node !== box; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    const width = Math.min(CARD_WIDTH, box.offsetWidth);
    const left = Math.max(0, Math.min(x - width / 2, box.offsetWidth - width));
    setPlace({ left, top: y + CARD_GAP });
  }, [openId]);

  useEffect(() => {
    if (!pinned) return;
    // A press on a claim is left to the claim, which pins or unpins it. Shut here as well, a pinned card would close and
    // open again under one press.
    const onDown = (event: MouseEvent) => {
      const target = event.target as Element;
      const kept = target.closest('.sa-card, .sa-claim[data-ready="true"], .sa-foot-guess');
      if (!(root.current?.contains(target) && kept)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [pinned, close]);

  useEffect(() => () => window.clearTimeout(leaving.current), []);

  let start = 0;

  return (
    <div ref={root} className="sa" data-still={still} onKeyDown={holdOnce}>
      <p className="sa-text">
        {parts.map((part, index) => {
          const from = start;
          const length = lengthOf(part);
          start += length;
          const seen = Math.max(0, Math.min(count - from, length));
          const text = typeof part === 'string' ? part : part.text;
          const typed = (
            <>
              {text.slice(0, seen)}
              {!done && count >= from && count < from + length && <span className="sa-caret" />}
              <span className="sa-untyped">{text.slice(seen)}</span>
            </>
          );
          if (typeof part === 'string') return <span key={index}>{typed}</span>;

          const open = openId === part.id;
          const ready = seen >= length;
          // The whole claim is the target, words and chip: a click on the chip reaches it by bubbling.
          return (
            <span
              key={part.id}
              className="sa-claim"
              data-open={open}
              data-guess={!part.source}
              data-ready={ready}
              onMouseEnter={() => {
                if (ready) peek(part.id);
              }}
              onMouseLeave={leave}
              onClick={(event) => {
                if (ready) press(event, () => pin(part.id));
              }}
            >
              <span className="sa-words">{typed}</span>
              <button
                type="button"
                ref={(node) => {
                  if (node) chips.current.set(part.id, node);
                  else chips.current.delete(part.id);
                }}
                className="sa-chip"
                data-guess={!part.source}
                data-shown={ready}
                tabIndex={ready ? 0 : -1}
                aria-expanded={open}
                aria-label={part.source ? words.chip(order.indexOf(part.source) + 1) : guessName}
              >
                {part.source ? order.indexOf(part.source) + 1 : guessName}
              </button>
            </span>
          );
        })}
      </p>

      {/* There, unseen, from the first word, so nothing under the answer moves once it is written. */}
      <div className="sa-foot" data-on={done}>
        <span>{words.checked(order.length)}</span>
        {guesses.length > 0 && (
          <button type="button" className="sa-foot-guess" onClick={(event) => press(event, () => pin(guesses[0]!.id))}>
            {words.unsourced(guesses.length)}
          </button>
        )}
      </div>

      {openClaim && place && (
        <div
          ref={card}
          key={openClaim.id}
          className="sa-card"
          data-instant={openClaim.id === openedWith}
          style={{ left: place.left, top: place.top }}
          role="dialog"
          aria-label={openSource ? openSource.name : guessName}
          onMouseEnter={stay}
          onMouseLeave={leave}
        >
          <div className="sa-card-head">
            <span
              className="sa-card-icon"
              style={
                {
                  '--sa-tint': openSource ? openSource.tint : 'var(--sa-amber)',
                } as CSSProperties
              }
            >
              {openSource ? openSource.icon : <CircleDashed />}
            </span>
            <div className="sa-card-names">
              <div className="sa-card-name">{openSource ? openSource.name : guessName}</div>
              <div className="sa-card-where">{openSource ? openSource.where : guessWhere}</div>
            </div>
          </div>
          <div className="sa-quote">{openSource ? <Quote source={openSource} /> : guessText}</div>
          {openSource?.href && (
            <a className="sa-card-link" href={openSource.href} target="_blank" rel="noreferrer">
              {words.open}
              <ArrowUpRight />
            </a>
          )}
          {!openSource && onCheck && (
            <button
              type="button"
              className="sa-card-link"
              onClick={(event) =>
                ask(event, () => {
                  onCheck(openClaim.id);
                  close();
                })
              }
            >
              {words.check}
              <ArrowUpRight />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
