'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { MemoryNotice, type MemoryNoticeState } from './memory-notice';

import './demo.css';

const ASK = 'I’m vegetarian, so skip the steakhouse. Book something near the office for Thursday.';
const ANSWER =
  'No steakhouse, then. I booked Calder Yard Kitchen for Thursday at 12:30, a five-minute walk from the office. Most of their menu is vegetarian.';
const FACT = 'Dana is vegetarian';
const EDITED = 'Dana is vegetarian, eats fish';
const SOURCE = 'From this chat, just now';

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
/** The question stands alone a moment before the answer starts; the notice settles in once the answer is out. */
const LEAD = 700;
const NOTICE_AFTER = 450;
/** The person types slower than the agent: one key every this many ms. */
const KEY_MS = 55;
/** Seconds Undo stays after Forget. */
const WINDOW = 8;

interface Frame {
  /** How many characters of the answer are out. */
  out: number;
  /** The notice, once the agent has kept something. */
  notice: MemoryNoticeState | null;
  fact: string;
  open?: boolean;
  editing?: boolean;
  draft?: string;
  /** Seconds of Undo left, for a picture. */
  left?: number;
}

const START: Frame = { out: 0, notice: null, fact: FACT };
const SAVED: Frame = { out: ANSWER.length, notice: 'saved', fact: FACT };

const STATES: Record<string, Frame> = {
  saved: SAVED,
  open: { ...SAVED, open: true },
  editing: { ...SAVED, open: true, editing: true, draft: EDITED },
  edited: { ...SAVED, notice: 'edited', fact: EDITED },
  forgotten: { ...SAVED, notice: 'forgotten', left: 5 },
  restored: { ...SAVED, notice: 'restored' },
};

/** What the agent says, typed. While it types, the words still to come hold their room, so no line jumps. */
function Said({ text, out }: { text: string; out: number }) {
  const typing = out < text.length;
  return (
    <p className="mnd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="mnd-caret" />
          <span className="mnd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

export function MemoryNoticeDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "saved", "open", "editing", "edited", "forgotten", "restored". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "save" plays the answer and the notice settling in; "edit" then changes the fact; "forget" drops it and undoes. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // A card that showed the notice open drops the fact from there and takes it back.
  const opened = !state && auto === 'forget' && from === 'open';
  const first = state ?? (opened ? STATES.open : START);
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

  const press = useCallback((selector: string, words?: string) => {
    const keys = [...(stage.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
    (words ? keys.find((key) => key.textContent === words) : keys[0])?.click();
  }, []);

  /** A recording types into the real field, a key at a time, the way React hears a person. */
  const typeInto = useCallback((value: string) => {
    const box = stage.current?.querySelector<HTMLTextAreaElement>('.mn-field');
    if (!box) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }, []);

  /** The notice has settled in: a recording now opens it and changes the fact, or drops it and takes it back. */
  const film = useCallback(() => {
    const todo = plan.current;
    plan.current = undefined;
    if (todo === 'edit') {
      later(1300, () => press('.mn-notice'));
      later(2300, () => press('.mn-key', 'Edit'));
      const added = EDITED.slice(FACT.length);
      added.split('').forEach((_, index) => {
        later(2900 + index * KEY_MS, () => typeInto(FACT + added.slice(0, index + 1)));
      });
      later(2900 + added.length * KEY_MS + 700, () => {
        // A finger on the key, not the keyboard: the field lets go of focus as it is pressed.
        (document.activeElement as HTMLElement | null)?.blur();
        press('.mn-key', 'Save');
      });
    } else if (todo === 'forget') {
      later(1300, () => press('.mn-notice'));
      later(2400, () => press('.mn-key', 'Forget'));
      later(5200, () => press('.mn-undo'));
    }
  }, [later, press, typeInto]);

  /** Types the answer, a few characters a beat; once it is out, the notice settles in under it. */
  const type = useCallback(() => {
    const frame = now.current;
    if (frame.out >= ANSWER.length) {
      if (!frame.notice) {
        later(NOTICE_AFTER, () => {
          put({ ...now.current, notice: 'saved' });
          film();
        });
      }
      return;
    }
    typer.current = window.setTimeout(() => {
      put({ ...now.current, out: Math.min(ANSWER.length, now.current.out + TYPE_CHARS) });
      again.current();
    }, TYPE_MS);
  }, [film, later, put]);
  const again = useRef(type);
  useEffect(() => {
    again.current = type;
  }, [type]);

  useEffect(() => {
    clear();
    put(first);
    plan.current = state || opened ? undefined : auto;
    if (opened) {
      later(1100, () => press('.mn-key', 'Forget'));
      later(3900, () => press('.mn-undo'));
    } else if (!state) typer.current = window.setTimeout(() => again.current(), LEAD);
    return clear;
  }, [first, state, opened, nonce, auto, clear, later, press, put]);

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} ref={stage} className="mnd" data-still={still}>
      <div className="mnd-user">{ASK}</div>
      <div className="mnd-answer">
        {frame.out > 0 && <Said text={ANSWER} out={frame.out} />}
        {frame.notice && (
          <MemoryNotice
            fact={frame.fact}
            source={SOURCE}
            state={frame.notice}
            seconds={WINDOW}
            onSave={(fact) => put({ ...now.current, notice: 'edited', fact })}
            onForget={() => put({ ...now.current, notice: 'forgotten' })}
            onUndo={() => put({ ...now.current, notice: 'restored' })}
            onExpire={() => put({ ...now.current, notice: 'gone' })}
            defaultOpen={frame.open}
            defaultEditing={frame.editing}
            defaultDraft={frame.draft}
            still={still}
            stillAt={frame.left}
          />
        )}
      </div>
    </div>
  );
}
