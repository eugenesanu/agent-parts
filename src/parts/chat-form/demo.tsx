'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ChatForm, type ChatFormField, type ChatFormValue } from './chat-form';

import './demo.css';

const QUESTION = 'Find us a room near the office for the team day next week.';
const LINE = 'I need a few details first. I filled in what I could.';

interface Values {
  date: string;
  guests: number;
  budget: string;
  needs: string[];
}

const NEEDS = [
  { id: 'projector', label: 'Projector' },
  { id: 'whiteboard', label: 'Whiteboard' },
  { id: 'step-free', label: 'Step-free' },
];

const people = (count: number) => (count === 1 ? 'person' : 'people');

/** Demo money: the symbol and thousands, with cents only when there are some. In an app, the app formats it. */
function money(typed: string) {
  const amount = Number(typed.replace(/[^0-9.]/g, ''));
  if (!typed.trim() || Number.isNaN(amount)) return `€${typed}`;
  const [whole, cents] = amount.toFixed(2).split('.');
  return `€${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${cents === '00' ? '' : `.${cents}`}`;
}

const fieldsOf = (values: Values, guesses: string[]): ChatFormField[] => [
  {
    id: 'date',
    kind: 'text',
    label: 'Date',
    value: values.date,
    required: true,
    wide: true,
    needed: 'Add the day you need it.',
    from: guesses.includes('date') ? 'From your calendar: the team’s free day' : undefined,
  },
  {
    id: 'guests',
    kind: 'count',
    label: 'Guests',
    value: values.guests,
    min: 1,
    max: 40,
    unit: people,
    required: true,
    from: guesses.includes('guests') ? 'From your team list' : undefined,
  },
  {
    id: 'budget',
    kind: 'text',
    label: 'Budget',
    prefix: '€',
    value: values.budget,
    inputMode: 'decimal',
    required: true,
    needed: 'Add the most you’d pay.',
    shown: money,
  },
  { id: 'needs', kind: 'chips', label: 'Needs', value: values.needs, options: NEEDS, wide: true },
];

const followUp = (values: Values) =>
  `Looking for rooms near the office for ${values.guests} ${people(values.guests)} on ${values.date}, up to ${money(values.budget)}.`;

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** The agent's next line starts this long after the form is sent. */
const REPLY_AFTER = 700;
/** The person types this fast in a film. */
const KEY_MS = 150;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  values: Values;
  /** The fields that still hold the agent's guess. */
  guesses: string[];
  state: 'asking' | 'sent';
  missing: string | null;
  /** How much of the agent's next line is out, once the form is sent. */
  after: number;
}

const ASKED: Values = { date: 'Thu 12 March', guests: 8, budget: '', needs: [] };
const FILLED: Values = { date: 'Thu 12 March', guests: 6, budget: '400', needs: ['projector', 'whiteboard'] };

const START: Frame = {
  out: 0,
  card: false,
  values: ASKED,
  guesses: ['date', 'guests'],
  state: 'asking',
  missing: null,
  after: 0,
};
const WHOLE: Frame = { ...START, out: LINE.length, card: true };

const STATES: Record<string, Frame> = {
  asking: WHOLE,
  filled: { ...WHOLE, values: FILLED, guesses: ['date'] },
  missing: { ...WHOLE, missing: 'budget' },
  sent: { ...WHOLE, values: FILLED, guesses: ['date'], state: 'sent', after: followUp(FILLED).length },
};

/** What the agent says, typed a few letters at a time, with a caret, and the rest held unseen so lines never rewrap. */
function Said({ text, out }: { text: string; out: number }) {
  const typing = out < text.length;
  return (
    <p className="fcd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="fcd-caret" />
          <span className="fcd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

export function ChatFormDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "asking", "filled", "missing", "sent". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "fill" fills the form and sends it; "missing" sends too early first. For a recording. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  const first = state ?? (alone ? WHOLE : START);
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
  const stage = useRef<HTMLDivElement>(null);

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
  }, []);

  const find = useCallback((selector: string) => stage.current?.querySelector<HTMLElement>(selector) ?? null, []);

  /** Sends the form: the card settles, then the agent's next line is typed. */
  const sent = useCallback(() => {
    put({ ...now.current, state: 'sent', missing: null, after: 0 });
    if (alone) return;
    const text = followUp(now.current.values);
    const beats = Math.ceil(text.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(REPLY_AFTER + beat * TYPE_MS, () =>
        put({ ...now.current, after: Math.min(followUp(now.current.values).length, beat * TYPE_CHARS) }),
      );
    }
  }, [alone, later, put]);

  /** The person types the budget into its field, a key at a time, with the field's own caret. */
  const typeBudget = useCallback(
    (from: number, text: string) => {
      later(from, () =>
        (find('.fc-field[data-field="budget"] input') as HTMLInputElement | null)?.focus({ preventScroll: true }),
      );
      Array.from(text).forEach((_, index) =>
        later(from + 200 + index * KEY_MS, () =>
          put({ ...now.current, missing: null, values: { ...now.current.values, budget: text.slice(0, index + 1) } }),
        ),
      );
      return from + 200 + text.length * KEY_MS;
    },
    [find, later, put],
  );

  const press = useCallback(
    (ms: number, selector: string) =>
      later(ms, () => {
        (document.activeElement as HTMLElement | null)?.blur();
        find(selector)?.click();
      }),
    [find, later],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    // The line is typed, then the card comes under it.
    const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = alone ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!alone) later(ready, () => put({ ...now.current, card: true }));

    const guests = '.fc-field[data-field="guests"] [data-step="fewer"]';
    if (auto === 'fill') {
      press(ready + 1500, guests);
      press(ready + 1850, guests);
      const typed = typeBudget(ready + 2500, '400');
      press(typed + 650, '.fc-chips [data-id="projector"]');
      press(typed + 1100, '.fc-chips [data-id="whiteboard"]');
      press(typed + 2000, '.fc-send');
    }
    if (auto === 'missing') {
      press(ready + 1500, '.fc-send');
      const typed = typeBudget(ready + 3000, '400');
      press(typed + 900, '.fc-send');
    }
    return clear;
  }, [first, state, nonce, auto, alone, clear, later, put, press, typeBudget]);

  const still = Boolean(state) && frozen;
  const fields = fieldsOf(frame.values, frame.guesses);

  return (
    <div key={shot} ref={stage} className="fcd" data-alone={alone} data-still={still}>
      {!alone && <div className="fcd-user">{QUESTION}</div>}
      {(alone || frame.out > 0) && (
        <div className="fcd-turn">
          {!alone && <Said text={LINE} out={frame.out} />}
          {frame.card && (
            <ChatForm
              title="Room for the team day"
              detail="I’ll look for rooms near the office with these."
              fields={fields}
              state={frame.state}
              missing={frame.missing}
              onMissingChange={(missing) => put({ ...now.current, missing })}
              onChange={(id: string, value: ChatFormValue) =>
                put({
                  ...now.current,
                  values: { ...now.current.values, [id]: value },
                  guesses: now.current.guesses.filter((guess) => guess !== id),
                })
              }
              onSend={sent}
              onReopen={() => {
                clear();
                put({ ...now.current, state: 'asking', after: 0 });
              }}
              still={still}
            />
          )}
        </div>
      )}
      {!alone && frame.state === 'sent' && frame.after > 0 && <Said text={followUp(frame.values)} out={frame.after} />}
    </div>
  );
}
