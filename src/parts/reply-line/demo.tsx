'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ReplyLine, type ReplyLineQuote, type ReplyLineTurn } from './reply-line';

import './demo.css';

const ASK = 'Make a plan for moving Okapi Print Studio’s invoices to the new billing tool.';
const ANSWER =
  'Here’s a plan that keeps billing running the whole time. New invoices go out from the new tool from Monday, March 2. Open invoices move over on Friday night, with their numbers kept, so nobody is billed twice.\n\nOld invoices stay in the current tool until March 31, so customers can still pay the links they already have. After that, the current tool closes and its records are saved to the shared drive.';
const LINE = 'Old invoices stay in the current tool until March 31';
const AT = ANSWER.indexOf(LINE);
const QUOTE: ReplyLineQuote = { turn: 't1', start: AT, end: AT + LINE.length };

const FOLLOW = 'Can we keep them there until April 30? A few customers always pay late.';
const REPLIES = [
  'Yes. The current tool is paid through May, so keeping it open until April 30 costs nothing extra. I’ve moved its close to May 1 and left the rest of the plan as it was.',
  'Done. The plan now says so, and nothing else in it moved.',
];
const replyFor = (index: number) => REPLIES[Math.min(index, REPLIES.length - 1)];

const FIRST: ReplyLineTurn = { id: 't1', message: ASK, answer: ANSWER };
const SECOND: ReplyLineTurn = { id: 't2', message: FOLLOW, quote: QUOTE, answer: REPLIES[0] };

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 20;
/** When the first answer starts, and how long a new one waits after the person sends. */
const LEAD = 700;
const AFTER_SEND = 520;
/** The person types slower than the agent: one key every this many ms. */
const KEY_MS = 40;
/** A selection drawn by a recording grows a word at a time, like a drag. */
const WORD_MS = 64;

interface Frame {
  turns: ReplyLineTurn[];
  pick?: ReplyLineQuote;
  quote?: ReplyLineQuote;
  draft?: string;
  flash?: ReplyLineQuote;
}

const START: Frame = { turns: [{ ...FIRST, arrived: 0 }] };
const BOTH: Frame = { turns: [FIRST, SECOND] };

const STATES: Record<string, Frame> = {
  answer: { turns: [FIRST] },
  selected: { turns: [FIRST], pick: QUOTE },
  quoted: { turns: [FIRST], quote: QUOTE, draft: 'Can we keep them there until April 30?' },
  sent: { turns: [FIRST, { ...SECOND, arrived: 66 }] },
  jump: { ...BOTH, flash: QUOTE },
};

export function ReplyLineDemo({
  view,
  nonce,
  auto,
  frozen = false,
  variant,
  from,
}: {
  /** "play", or one state: "answer", "selected", "quoted", "sent", "jump". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "reply" picks a line, replies to it and sends; "jump" presses the quote in a sent message. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** "tile": a shorter chat, for the card on the parts page. */
  variant?: string;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // A card that showed the reply half written finishes it and sends.
  const quoted = !state && auto === 'reply' && from === 'quoted';
  const first = state ?? (quoted ? STATES.quoted : auto === 'jump' ? BOTH : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const typer = useRef<number | undefined>(undefined);
  const stage = useRef<HTMLDivElement>(null);
  const plan = useRef<string | undefined>(undefined);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    window.clearTimeout(typer.current);
  }, []);

  const press = useCallback((selector: string) => stage.current?.querySelector<HTMLElement>(selector)?.click(), []);

  /** A recording types into the real box, a key at a time, the way React hears a person. */
  const typeInto = useCallback((value: string) => {
    const box = stage.current?.querySelector<HTMLTextAreaElement>('.rl-input');
    if (!box) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }, []);

  /** A recording drags over the line, a word at a time, with the browser's own selection. */
  const select = useCallback((upTo: number) => {
    const paragraph = stage.current?.querySelector(`.rl-answer[data-turn="t1"] p[data-at="${AT}"]`);
    const text = paragraph?.firstChild;
    if (!text || text.nodeType !== Node.TEXT_NODE) return;
    document.getSelection()?.setBaseAndExtent(text, 0, text, upTo);
  }, []);

  /** The first answer is whole: a recording now replies to one line of it. */
  const film = useCallback(() => {
    const todo = plan.current;
    plan.current = undefined;
    if (todo !== 'reply') return;
    const ends = [...LINE.matchAll(/\S+/g)].map((word) => (word.index ?? 0) + word[0].length);
    ends.forEach((end, index) => later(800 + index * WORD_MS, () => select(end)));
    const picked = 800 + ends.length * WORD_MS;
    later(picked + 1000, () => press('.rl-key'));
    const typed = picked + 1700;
    FOLLOW.split('').forEach((_, index) => {
      later(typed + index * KEY_MS, () => typeInto(FOLLOW.slice(0, index + 1)));
    });
    later(typed + FOLLOW.length * KEY_MS + 700, () => press('.rl-send'));
  }, [later, press, select, typeInto]);

  /** Types the newest answer, a few characters a beat. One loop at a time: a send restarts it. */
  const type = useCallback(() => {
    const turns = now.current.turns;
    const last = turns[turns.length - 1];
    const whole = last?.answer?.length ?? 0;
    if (!last || (last.arrived ?? whole) >= whole) {
      film();
      return;
    }
    typer.current = window.setTimeout(() => {
      const list = now.current.turns;
      const newest = list[list.length - 1];
      const arrived = Math.min(whole, (newest.arrived ?? whole) + TYPE_CHARS);
      put({ ...now.current, turns: [...list.slice(0, -1), { ...newest, arrived }] });
      again.current();
    }, TYPE_MS);
  }, [film, put]);
  const again = useRef(type);
  useEffect(() => {
    again.current = type;
  }, [type]);

  const send = useCallback(
    (message: string, quote?: ReplyLineQuote) => {
      window.clearTimeout(typer.current);
      const list = now.current.turns;
      const turn: ReplyLineTurn = {
        id: `t${list.length + 1}`,
        message,
        quote,
        answer: replyFor(list.length - 1),
        arrived: 0,
      };
      put({ ...now.current, turns: [...list, turn] });
      typer.current = window.setTimeout(() => again.current(), AFTER_SEND);
    },
    [put],
  );

  useEffect(() => {
    clear();
    put(first);
    plan.current = state || quoted ? undefined : auto;
    document.getSelection()?.removeAllRanges();
    if (quoted) {
      const kept = first.draft?.length ?? 0;
      FOLLOW.slice(kept)
        .split('')
        .forEach((_, index) => later(600 + index * KEY_MS, () => typeInto(FOLLOW.slice(0, kept + index + 1))));
      later(600 + (FOLLOW.length - kept) * KEY_MS + 700, () => press('.rl-send'));
      return clear;
    }
    // A state picked on the stage stays alive: an answer it caught halfway goes on. A picture from ?state= stays put.
    if (!(state && frozen) && auto !== 'jump') {
      typer.current = window.setTimeout(() => again.current(), state ? 300 : LEAD);
    }
    if (!state && auto === 'jump') later(1400, () => press('.rl-strip'));
    return clear;
  }, [first, state, quoted, frozen, nonce, auto, clear, later, press, put, typeInto]);

  const still = Boolean(state) && frozen;

  return (
    <div ref={stage} className="rld" data-still={still} data-tile={variant === 'tile' || undefined}>
      <ReplyLine
        key={shot}
        turns={frame.turns}
        onSend={send}
        defaultPick={first.pick}
        defaultQuote={first.quote}
        defaultDraft={first.draft}
        defaultFlash={first.flash}
        still={still}
      />
    </div>
  );
}
