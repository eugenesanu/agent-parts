'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { EditResend } from './edit-resend';

import './demo.css';

const MESSAGES = [
  'Write a short note to Dana asking to move our call to Friday.',
  'Write a short note to Dana asking to move our call to Friday afternoon, and say sorry for the short notice.',
  'Write a short note to Dana asking to move our call to next Monday instead.',
];
const ANSWERS = [
  'Hi Dana, could we move our call to Friday? Thursday filled up on my side. Any time after 10 works for me.',
  'Hi Dana, sorry for the short notice. Could we move our call to Friday afternoon? Any time after 2 works for me.',
  'Hi Dana, could we move our call to Monday? This week filled up faster than I planned. Any time after 10 works.',
];
const answerOf = (index: number) => ANSWERS[index % ANSWERS.length];
const WHOLE = ANSWERS.map((answer) => answer.length);

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
/** When the first answer starts, and how long a new one waits for the replaced answer to leave. */
const LEAD = 700;
const AFTER_SEND = 560;
/** The person types slower than the agent: one key every this many ms. */
const KEY_MS = 42;

interface Frame {
  /** What the person sent each time, oldest first. */
  messages: string[];
  /** How many characters of each version's answer are out. */
  arrived: number[];
  /** The version shown, from 1. */
  shown: number;
  /** The pointer rests on the message, so its actions show. */
  point?: boolean;
  editing?: boolean;
  draft?: string;
}

const START: Frame = { messages: [MESSAGES[0]], arrived: [0], shown: 1 };
const THREE: Frame = { messages: MESSAGES, arrived: WHOLE, shown: 3 };

const STATES: Record<string, Frame> = {
  thread: { messages: [MESSAGES[0]], arrived: [WHOLE[0]], shown: 1, point: true },
  editing: { messages: [MESSAGES[0]], arrived: [WHOLE[0]], shown: 1, editing: true, draft: MESSAGES[1] },
  answering: { messages: MESSAGES.slice(0, 2), arrived: [WHOLE[0], 52], shown: 2 },
  versions: THREE,
  older: { ...THREE, shown: 1 },
};

/** What the agent says, typed. While it types, the words still to come hold their room, so no line jumps. */
function Said({ text, out, typing }: { text: string; out: number; typing: boolean }) {
  return (
    <p className="erd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="erd-caret" />
          <span className="erd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

export function EditResendDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "thread", "editing", "answering", "versions", "older". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "edit" edits the message and sends it, "switch" steps back through the versions and forward again. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (auto === 'switch' ? THREE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}`;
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
    const box = stage.current?.querySelector<HTMLTextAreaElement>('.er-field');
    if (!box) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }, []);

  /** The first answer is whole: a recording now edits the message and sends it. */
  const film = useCallback(() => {
    const todo = plan.current;
    plan.current = undefined;
    if (todo !== 'edit') return;
    later(800, () => put({ ...now.current, point: true }));
    later(1600, () => press('.er-icon[data-act="edit"]'));
    const from = MESSAGES[0].slice(0, -1);
    const added = MESSAGES[1].slice(from.length);
    later(2300, () => typeInto(from));
    added.split('').forEach((_, index) => {
      later(2300 + (index + 1) * KEY_MS, () => typeInto(from + added.slice(0, index + 1)));
    });
    later(2300 + added.length * KEY_MS + 800, () => press('.er-key[data-main="true"]'));
  }, [later, press, put, typeInto]);

  /** Types the newest answer, a few characters a beat. One loop at a time: a new send restarts it. */
  const type = useCallback(() => {
    const frame = now.current;
    const last = frame.messages.length - 1;
    const whole = answerOf(last).length;
    if (frame.arrived[last] >= whole) {
      film();
      return;
    }
    typer.current = window.setTimeout(() => {
      const arrived = [...now.current.arrived];
      arrived[last] = Math.min(whole, arrived[last] + TYPE_CHARS);
      put({ ...now.current, arrived });
      again.current();
    }, TYPE_MS);
  }, [film, put]);
  const again = useRef(type);
  useEffect(() => {
    again.current = type;
  }, [type]);

  const send = useCallback(
    (message: string) => {
      window.clearTimeout(typer.current);
      const frame = now.current;
      put({
        ...frame,
        messages: [...frame.messages, message],
        arrived: [...frame.arrived, 0],
        shown: frame.messages.length + 1,
        point: false,
      });
      typer.current = window.setTimeout(() => again.current(), AFTER_SEND);
    },
    [put],
  );

  useEffect(() => {
    clear();
    put(first);
    plan.current = state ? undefined : auto;
    // A state picked on the stage stays alive: an answer it caught halfway goes on. A picture from ?state= stays put.
    if (!(state && frozen) && auto !== 'switch') {
      typer.current = window.setTimeout(() => again.current(), state ? 300 : LEAD);
    }
    if (!state && auto === 'switch') {
      const step = (to: number) => () => press(`.er-icon[data-step="${to > now.current.shown ? 1 : -1}"]`);
      later(1100, step(2));
      later(2500, step(1));
      later(4300, step(2));
      later(5700, step(3));
    }
    return clear;
  }, [first, state, frozen, nonce, auto, clear, later, press, put]);

  const still = Boolean(state) && frozen;
  const last = frame.messages.length - 1;
  const versions = frame.messages.map((message, index) => {
    const out = frame.arrived[index] ?? 0;
    const text = answerOf(index);
    const answer: ReactNode =
      out > 0 ? <Said text={text} out={out} typing={index === last && out < text.length} /> : undefined;
    return { message, answer };
  });

  return (
    <div
      key={shot}
      ref={stage}
      className="erd"
      data-still={still}
      data-point={frame.point || undefined}
      onPointerLeave={() => {
        if (!still && now.current.point) put({ ...now.current, point: false });
      }}
    >
      <EditResend
        versions={versions}
        version={frame.shown}
        onVersion={(shown) => put({ ...now.current, shown })}
        onSend={send}
        answering={frame.arrived[last] < answerOf(last).length}
        defaultEditing={frame.editing}
        defaultDraft={frame.draft}
        still={still}
      />
    </div>
  );
}
