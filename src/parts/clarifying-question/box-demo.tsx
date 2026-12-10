'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { PromptBox } from '@/parts/prompt-box/prompt-box';
import { QuestionDock, type Picked } from './clarifying-question';
import { CHOICES, PEOPLE } from './people';

import './box-demo.css';

const REQUEST = 'Build the Q3 report from the sales sheets and send it to Sam.';
const QUESTION = 'Two people here are called Sam. Who gets the report?';
const READY = 'The report is ready. Two totals did not match, so I listed them on page 8.';

/** Each step while it runs, and once it is done. */
const STEPS = [
  ['Reading the 4 sales sheets', 'Read the 4 sales sheets'],
  ['Matching orders to invoices', 'Matched 312 orders to invoices'],
  ['Checking the totals', 'Found 2 totals that did not match'],
  ['Charting revenue by region', 'Charted revenue by region'],
  ['Writing the summary', 'Wrote the summary'],
  ['Making the PDF', 'Made the PDF, 8 pages'],
] as const;

/** "unsettled": something was typed that names nobody, or several people. The question is back in the chat, still open. */
type Phase = 'working' | 'asking' | 'unsettled' | 'sending' | 'sent';

/** Something typed that was not an answer, or that came after it, and what the agent said to it. */
interface Turn {
  you: string;
  agent: string;
}

interface Frame {
  phase: Phase;
  done: number;
  picked: Picked | null;
  /** The person's own words for it: the name of the choice, or what they typed. */
  answer: string;
  text: string;
  turns: Turn[];
}

const FIRST: Picked = { id: CHOICES[0].id, title: CHOICES[0].title };
const START: Frame = { phase: 'working', done: 2, picked: null, answer: '', text: '', turns: [] };
const ASKING: Frame = { ...START, phase: 'asking', done: STEPS.length };

const STATES: Record<string, Frame> = {
  thinking: { ...START, done: 3 },
  asking: ASKING,
  searching: { ...ASKING, text: 'Samira Haddad' },
  'no-match': { ...ASKING, phase: 'unsettled', turns: [{ you: 'zed', agent: unknown('zed', 0) }] },
  picked: { ...ASKING, phase: 'sent', picked: FIRST, answer: FIRST.title },
};

const STEP_MS = 850;
const AUTO_NAME = 'Samira';

function unknown(typed: string, count: number) {
  return count
    ? `${count} people here match “${typed}”. What is the full name?`
    : `No one here is called “${typed}”. Who should get it?`;
}

/** The question on top of the prompt box: the same five states as in the chat, with the box as the third row. */
export function QuestionOnBox({ view, auto, frozen }: { view: string; auto?: string; frozen: boolean }) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  const [open, setOpen] = useState(!state || state.phase === 'working');
  const timers = useRef<number[]>([]);
  const thread = useRef<HTMLDivElement>(null);
  const turns = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const still = Boolean(state) && frozen;

  const patch = useCallback((change: Partial<Frame>) => setFrame((now) => ({ ...now, ...change })), []);
  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);
  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const pick = useCallback(
    (picked: Picked) => {
      clear();
      pinned.current = true;
      patch({ picked, answer: picked.title, text: '' });
      // The choice holds its check for a moment, then the question leaves the box and stays in the chat.
      later(620, () => patch({ phase: 'sending' }));
      later(2600, () => patch({ phase: 'sent' }));
    },
    [clear, later, patch],
  );

  // A typed answer is in the chat at once, so the question leaves the box with it.
  const settle = useCallback(
    (picked: Picked, answer: string) => {
      clear();
      pinned.current = true;
      patch({ phase: 'sending', picked, answer, text: '' });
      later(1980, () => patch({ phase: 'sent' }));
    },
    [clear, later, patch],
  );

  const send = (typed: string) => {
    // While it works there is nothing to answer yet: what was typed waits in the box.
    if (frame.phase === 'working' || frame.phase === 'sending' || (frame.phase === 'asking' && frame.picked)) return;
    pinned.current = true;
    if (frame.phase === 'sent') {
      patch({ text: '', turns: [...frame.turns, { you: typed, agent: 'Done.' }] });
      return;
    }
    const wanted = typed.toLowerCase();
    const found = [...CHOICES, ...PEOPLE].filter((item) => item.title.toLowerCase().includes(wanted));
    if (found.length === 1) {
      settle({ id: found[0].id, title: found[0].title }, typed);
      return;
    }
    clear();
    patch({
      phase: 'unsettled',
      text: '',
      turns: [...frame.turns, { you: typed, agent: unknown(typed, found.length) }],
    });
  };

  useEffect(() => {
    if (state) return clear;
    for (let done = START.done + 1; done <= STEPS.length; done += 1) {
      later((done - START.done) * STEP_MS, () => patch({ done }));
    }
    const asks = (STEPS.length - START.done) * STEP_MS + 500;
    later(asks, () => {
      patch({ phase: 'asking' });
      setOpen(false);
    });
    if (auto === 'pick') later(asks + 1900, () => pick(FIRST));
    if (auto === 'search') {
      AUTO_NAME.split('').forEach((_, index) => {
        later(asks + 1500 + index * 120, () => patch({ text: AUTO_NAME.slice(0, index + 1) }));
      });
      later(asks + 1500 + AUTO_NAME.length * 120 + 700, () =>
        settle({ id: PEOPLE[0].id, title: PEOPLE[0].title }, AUTO_NAME),
      );
    }
    return clear;
  }, [state, auto, clear, later, patch, pick, settle]);

  // The thread keeps its end in view while the box under it grows and shrinks, until the person scrolls up.
  const atEnd = () => {
    const box = thread.current;
    return !box || box.scrollHeight - box.scrollTop - box.clientHeight < 24;
  };
  const letGo = () => requestAnimationFrame(() => (pinned.current = atEnd()));
  useLayoutEffect(() => {
    const box = thread.current;
    if (!box || !turns.current) return;
    const watch = new ResizeObserver(() => {
      if (pinned.current) box.scrollTop = box.scrollHeight;
    });
    watch.observe(box);
    watch.observe(turns.current);
    return () => watch.disconnect();
  }, []);

  const { phase, done, picked, answer, text } = frame;
  const answered = phase === 'sending' || phase === 'sent';
  // What was typed before the answer stands above it in the chat, and what came after it under it.
  const [before, setBefore] = useState(0);
  if (!answered && before !== frame.turns.length) setBefore(frame.turns.length);

  const draw = (list: Turn[], from: number) =>
    list.map((turn, index) => [
      <div key={`you-${from + index}`} className="cqb-user">
        {turn.you}
      </div>,
      <div key={`agent-${from + index}`}>
        <p className="cqb-say">{turn.agent}</p>
      </div>,
    ]);

  return (
    <div className="cqb" data-still={still}>
      <div
        ref={thread}
        className="cqb-thread"
        onWheel={letGo}
        onTouchMove={letGo}
        onScroll={() => {
          if (atEnd()) pinned.current = true;
        }}
      >
        <div ref={turns} className="cqb-turns">
          <div className="cqb-user">{REQUEST}</div>

          <div>
            {phase === 'working' ? (
              <span className="cqb-working">Building the report</span>
            ) : (
              <button
                type="button"
                className="cqb-line"
                aria-expanded={open}
                onClick={() => {
                  pinned.current = false;
                  setOpen(!open);
                }}
              >
                <span className="cqb-swap">{STEPS.length} steps done</span>
                <ChevronDown aria-hidden />
              </button>
            )}
            <div className="cqb-fold" data-open={open} inert={!open}>
              <div className="cqb-fold-in">
                <ul className="cqb-steps">
                  {STEPS.slice(0, done + 1).map(([now, past], index) => (
                    <li key={past} className="cqb-step" data-done={index < done}>
                      <span className="cqb-mark" aria-hidden>
                        <i />
                        <svg viewBox="0 0 12 12">
                          <path d="M2.4 6.4l2.4 2.4 4.8-5.3" pathLength={1} />
                        </svg>
                      </span>
                      <span key={index < done ? 'past' : 'now'} className="cqb-swap">
                        {index < done ? past : now}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {phase !== 'working' && <p className="cqb-say">{READY}</p>}
            {(answered || phase === 'unsettled') && <p className="cqb-say">{QUESTION}</p>}
          </div>

          {draw(frame.turns.slice(0, before), 0)}

          {answered && picked && (
            <>
              <div className="cqb-user">{answer}</div>
              <div>
                {phase === 'sending' ? (
                  <span className="cqb-working">Sending it</span>
                ) : (
                  <p className="cqb-say">Sent. {picked.title} has the Q3 report.</p>
                )}
              </div>
            </>
          )}

          {draw(frame.turns.slice(before), before)}
        </div>
      </div>

      <QuestionDock
        ask={phase === 'asking' ? { question: QUESTION, choices: CHOICES } : null}
        picked={picked}
        onPick={pick}
        still={still}
      >
        <PromptBox
          value={text}
          onChange={(value) => patch({ text: value })}
          onSend={send}
          placeholder={phase === 'asking' ? 'Or type another name' : undefined}
          still={still}
        />
      </QuestionDock>
    </div>
  );
}
