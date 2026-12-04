'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ReadBack, type ReadBackFact, type ReadBackState } from './read-back';

import './demo.css';

const LINE = 'I’m about to send €2,400.00 to Halden Freight from the operating account. Shall I?';
const FACTS: ReadBackFact[] = [
  { label: 'Amount', value: '€2,400.00' },
  { label: 'To', value: 'Halden Freight' },
  { label: 'From', value: 'Operating account' },
];
const ACT = 'Send €2,400.00';
const WHEN = '14:32';
/** A still picture of it reading: said as far as the payee, so two of the three facts are in. */
const READING_AT = LINE.indexOf('Halden Freight') + 'Halden Freight'.length;

/** What the person says back, word by word. */
const YES = ['Yes, ', 'send ', 'it'];
const NO = ['No, ', 'wait'];

/** A recording: when the person starts to answer after it has read it back, how fast the words come, and the tap. */
const ANSWER_AT = 900;
const WORD_MS = 260;
const SETTLE_MS = 600;
const TAP_AT = 1700;
/** The tap, when the film starts with the yes already heard. */
const TAP_SOON = 1200;

type Answer = 'yes' | 'no';

interface Frame {
  state: ReadBackState;
  answer: Answer | null;
  /** How many of the answer's words have been heard. */
  heard: number;
  talking: boolean;
}

const START: Frame = { state: 'reading', answer: null, heard: 0, talking: false };

const STATES: Record<string, Frame> = {
  reading: START,
  listening: { ...START, state: 'listening' },
  'heard-yes': { state: 'heard-yes', answer: 'yes', heard: YES.length, talking: false },
  held: { state: 'heard-no', answer: 'no', heard: NO.length, talking: false },
  sent: { state: 'sent', answer: 'yes', heard: YES.length, talking: false },
  cancelled: { ...START, state: 'cancelled' },
};

const heardText = ({ answer, heard }: Frame) =>
  answer ? (answer === 'yes' ? YES : NO).slice(0, heard).join('').trimEnd() : '';

export function ReadBackDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "reading", "listening", "heard-yes", "held", "sent", "cancelled". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "confirm" taps Send after a voice yes, "cancel" taps Don’t send, "no" answers no aloud. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood. The recording can arrive after the
  // line is out (at once under reduced motion), so it starts a new telling too.
  const shot = `${view}-${nonce}-${auto ?? ''}-${from ?? ''}`;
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

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** Presses a key the way a person would, by its words. */
  const press = useCallback((text: string) => {
    Array.from(stage.current?.querySelectorAll<HTMLButtonElement>('.rb-key') ?? [])
      .find((key) => key.textContent === text)
      ?.click();
  }, []);

  /** The person answers aloud, word by word, then falls quiet. */
  const say = useCallback(
    (answer: Answer, then?: () => void) => {
      const said = answer === 'yes' ? YES : NO;
      later(ANSWER_AT, () => put({ ...now.current, answer, heard: 0, talking: true }));
      said.forEach((_, index) =>
        later(ANSWER_AT + 120 + index * WORD_MS, () => put({ ...now.current, heard: index + 1 })),
      );
      later(ANSWER_AT + 120 + said.length * WORD_MS + SETTLE_MS, () => {
        if (now.current.state !== 'listening') return;
        put({ ...now.current, talking: false, state: answer === 'yes' ? 'heard-yes' : 'heard-no' });
        then?.();
      });
    },
    [later, put],
  );

  // Once it has said the action in full, it listens, and the person answers.
  const listen = useCallback(() => {
    if (now.current.state !== 'reading') return;
    put({ ...now.current, state: 'listening' });
    if (auto === 'cancel') later(TAP_AT, () => press('Don’t send'));
    else if (auto === 'no') say('no');
    else say('yes', auto === 'confirm' ? () => later(TAP_AT, () => press(ACT)) : undefined);
  }, [auto, later, press, put, say]);

  useEffect(() => {
    clear();
    put(first);
    // A card's still may already have heard the yes: then the film goes straight to the tap.
    if (!state && first.state === 'heard-yes' && auto === 'confirm') later(TAP_SOON, () => press(ACT));
    return clear;
  }, [first, state, nonce, auto, clear, put, later, press]);

  const decide = (to: ReadBackState) => {
    const at = now.current.state;
    if (at === 'reading' || at === 'sent' || at === 'cancelled') return;
    clear();
    put({ ...now.current, state: to, talking: false });
  };

  return (
    <div ref={stage} className="rbd">
      <ReadBack
        key={shot}
        line={LINE}
        facts={FACTS}
        act={ACT}
        state={frame.state}
        heard={heardText(frame)}
        talking={frame.talking}
        when={WHEN}
        onRead={listen}
        onConfirm={() => decide('sent')}
        onCancel={() => decide('cancelled')}
        stillAt={READING_AT}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
