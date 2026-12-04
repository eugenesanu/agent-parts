'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { CalendarIcon, PencilIcon, TruckIcon } from '@/parts/kit/icons';
import { PromptBox } from '../prompt-box/prompt-box';
import { StreamedAnswer } from '../streamed-answer/streamed-answer';
import { SuggestionChips, type Suggestion } from './suggestion-chips';

import './demo.css';

/** What an empty chat offers. Each chip says little and writes a full prompt. */
const STARTERS: (Suggestion & { answer: string })[] = [
  {
    id: 'week',
    label: 'Summarise this week',
    prompt: 'Summarise this week in support: what came in, what is still open, and what needs me.',
    icon: <CalendarIcon />,
    answer:
      '**142 tickets** came in, 9 more than last week. Most were about late parcels.\n\n**11 are still open**, the oldest from Monday.\n\nOne needs you: a refund of €480 that is above what I may approve.',
  },
  {
    id: 'reply',
    label: 'Draft a reply',
    prompt: 'Draft a reply to the oldest open ticket, in a friendly tone.',
    icon: <PencilIcon />,
    answer:
      'Hi Noor,\n\nThank you for waiting. The missing shelf went out this morning and should be with you **by Thursday**.\n\nIf anything else is missing, reply here and I will sort it out the same day.',
  },
  {
    id: 'late',
    label: 'Find late orders',
    prompt: 'Find the orders that are more than three days late, with the customer for each.',
    icon: <TruckIcon />,
    answer:
      'Three orders are more than three days late:\n\n- **4398**, Ida Brandt, 5 days\n- **4411**, Tomás Rey, 4 days\n- **4420**, Lena Okafor, 4 days\n\nAll three are with the same courier.',
  },
];

/** What it offers after an answer. No icons: they follow from the text above them. */
const FOLLOW_UPS: Suggestion[] = [
  { id: 'shorter', label: 'Make it shorter', prompt: 'Make that shorter.' },
  { id: 'compare', label: 'Compare with last week', prompt: 'Compare that with last week.' },
  { id: 'share', label: 'Send it to the team', prompt: 'Draft a message to the team with this.' },
];

/** The one follow-up the demo answers for real: a card under the pointer presses it. */
const SHORTER = '**142 tickets**, mostly late parcels. **11 are still open**, and one refund of €480 needs you.';

/** What the demo says to anything it has no answer for. */
const REPLY =
  'This page only shows the chips, so I cannot answer that for real.\n\nNotice what they did: a press wrote the prompt into the box and left the sending to you.';

/** The answer arrives a few characters at a time. */
const PIECE = 5;
const EVERY = 45;

interface Frame {
  /** What is in the box. */
  text: string;
  /** What was asked, once something was sent. */
  question?: string;
  answer: string;
  arrived: number;
  /** "start": nothing sent yet. "answering": the agent works. "answered": it is done. */
  stage: 'start' | 'answering' | 'answered';
}

const START: Frame = { text: '', answer: '', arrived: 0, stage: 'start' };
const FIRST = STARTERS[0];

const STATES: Record<string, Frame> = {
  start: START,
  picked: { ...START, text: FIRST.prompt ?? FIRST.label },
  follow: {
    text: '',
    question: FIRST.prompt,
    answer: FIRST.answer,
    arrived: FIRST.answer.length,
    stage: 'answered',
  },
};

export function SuggestionChipsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "start", "picked", "follow". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "pick" presses a chip and sends it by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // Counts the answers, so a new one starts from an empty line.
  const [turn, setTurn] = useState(0);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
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

  const pump = useCallback(() => {
    const frame = now.current;
    if (frame.stage !== 'answering') return;
    if (frame.arrived >= frame.answer.length) {
      put({ ...frame, stage: 'answered' });
      return;
    }
    later(EVERY, () => {
      put({ ...now.current, arrived: Math.min(now.current.answer.length, now.current.arrived + PIECE) });
      again.current();
    });
  }, [later, put]);
  const again = useRef(pump);
  useEffect(() => {
    again.current = pump;
  }, [pump]);

  const send = useCallback(
    (question: string) => {
      clear();
      const known =
        STARTERS.find((item) => (item.prompt ?? item.label) === question)?.answer ??
        (question === FOLLOW_UPS[0].prompt ? SHORTER : undefined);
      setTurn((count) => count + 1);
      put({ text: '', question, answer: known ?? REPLY, arrived: 0, stage: 'answering' });
      later(500, pump);
    },
    [clear, later, put, pump],
  );

  const stop = useCallback(() => {
    clear();
    put({ ...now.current, stage: 'answered' });
  }, [clear, put]);

  useEffect(() => {
    clear();
    put(first);
    if (state || auto !== 'pick') return clear;
    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLElement>(selector)[index]?.click();
    // Picked up after an answer, it presses the first follow-up as soon as the card is under the pointer.
    const lead = first.stage === 'answered' ? 900 : 1400;
    later(lead, () => press('.sc-chip', 0));
    later(lead + 1800, () => press('.pb-send'));
    return clear;
  }, [first, state, nonce, auto, clear, later, put]);

  const still = Boolean(state) && frozen;
  const answered = frame.stage === 'answered';

  return (
    <div key={shot} ref={stage} className="scd" data-still={still}>
      <div className="scd-thread">
        {frame.question && (
          <div key={`question-${turn}`} className="scd-user">
            {frame.question}
          </div>
        )}
        {frame.question && (
          <div className="scd-answer">
            <StreamedAnswer
              key={`answer-${turn}`}
              text={frame.answer.slice(0, frame.arrived)}
              status={answered && frame.arrived < frame.answer.length ? 'stopped' : answered ? 'done' : 'streaming'}
              still={still}
            />
          </div>
        )}
      </div>

      {/* Chips are for an empty box. They step aside for typed text and for the agent at work. */}
      <SuggestionChips
        items={answered ? FOLLOW_UPS : STARTERS}
        title={frame.stage === 'start' ? 'Try asking' : undefined}
        open={frame.text.trim() === '' && frame.stage !== 'answering'}
        into={() => stage.current?.querySelector<HTMLElement>('.pb-input') ?? null}
        onPick={(item) => {
          const text = item.prompt ?? item.label;
          put({ ...now.current, text });
          // The caret goes to the end of the prompt, so Enter sends it and typing adds to it.
          later(0, () => {
            const box = stage.current?.querySelector<HTMLTextAreaElement>('.pb-input');
            box?.focus();
            box?.setSelectionRange(text.length, text.length);
          });
        }}
        still={still}
      />

      <PromptBox
        value={frame.text}
        onChange={(text) => put({ ...now.current, text })}
        running={frame.stage === 'answering'}
        // The plus is drawn as in a real box. This page has no files to attach.
        onAttach={() => {}}
        onSend={send}
        onStop={stop}
        still={still}
      />
    </div>
  );
}
