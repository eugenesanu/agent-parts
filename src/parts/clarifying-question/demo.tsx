'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ClarifyingQuestion, Typed, type Choice, type Picked } from './clarifying-question';

import './demo.css';

type Phase = 'request' | 'thinking' | 'asking';

const REQUEST = 'Send the Q3 report to Sam.';
const QUESTION = 'Two people here are called Sam. Which one?';

const CHOICES: Choice[] = [
  { id: 'carter', title: 'Sam Carter', hint: 'Finance · emailed last week', initials: 'SC', tint: '#f5b544' },
  { id: 'okafor', title: 'Sam Okafor', hint: 'Design · no emails yet', initials: 'SO', tint: '#7cb8ff' },
];

const PEOPLE: Choice[] = [
  { id: 'haddad', title: 'Samira Haddad', hint: 'Legal', tint: '#c9a2ff' },
  { id: 'brandt', title: 'Samuel Brandt', hint: 'Sales', tint: '#6ee7a0' },
  { id: 'reyes', title: 'Samantha Reyes', hint: 'Marketing', tint: '#ff9d8a' },
  { id: 'nowak', title: 'Sasha Nowak', hint: 'Finance', tint: '#7ad7e0' },
  { id: 'raman', title: 'Priya Raman', hint: 'Finance', tint: '#f5b544' },
  { id: 'vidal', title: 'Tomás Vidal', hint: 'Design', tint: '#c9a2ff' },
  { id: 'lin', title: 'Mei Lin', hint: 'Operations', tint: '#7cb8ff' },
  { id: 'weber', title: 'Jonas Weber', hint: 'Engineering', tint: '#c9a2ff' },
  { id: 'diallo', title: 'Amara Diallo', hint: 'People', tint: '#6ee7a0' },
];

const FIRST: Picked = { id: CHOICES[0].id, title: CHOICES[0].title };

/** One state drawn still: what is on screen, and the text sitting in the search field. */
const STILLS: Record<string, { phase: Phase; picked: Picked | null; query?: string }> = {
  thinking: { phase: 'thinking', picked: null },
  asking: { phase: 'asking', picked: null },
  searching: { phase: 'asking', picked: null, query: 'sam' },
  'no-match': { phase: 'asking', picked: null, query: 'zed' },
  picked: { phase: 'asking', picked: FIRST },
};

const AUTO_SEARCH = 'sami';

export function ClarifyingQuestionDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state drawn still: "thinking", "asking", "searching", "no-match", "picked". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "pick" presses the first choice by itself, "search" types into the third row, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const stillView = STILLS[view] ?? null;
  // A card that showed the question picks from it: nothing before it plays again.
  const asked = !stillView && auto === 'pick' && from === 'asking';
  const [phase, setPhase] = useState<Phase>(stillView?.phase ?? (asked ? 'asking' : 'request'));
  const [picked, setPicked] = useState<Picked | null>(stillView?.picked ?? null);
  const [answering, setAnswering] = useState(Boolean(stillView?.picked));
  const timers = useRef<number[]>([]);
  const thread = useRef<HTMLDivElement>(null);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const pick = useCallback(
    (choice: Picked) => {
      clear();
      setPicked(choice);
      later(620, () => setAnswering(true));
    },
    [clear, later],
  );

  useEffect(() => {
    clear();
    if (stillView) {
      setPhase(stillView.phase);
      setPicked(stillView.picked);
      setAnswering(Boolean(stillView.picked));
      return clear;
    }

    setPicked(null);
    setAnswering(false);
    if (asked) {
      setPhase('asking');
      later(1500, () => pick(FIRST));
      return clear;
    }
    setPhase('request');
    later(650, () => setPhase('thinking'));
    later(2300, () => setPhase('asking'));
    if (auto === 'pick') later(6200, () => pick(FIRST));
    if (auto === 'search') {
      // A recording drives the real field: open the third row, type letter by letter, press Enter.
      const typeInto = (value: string) => {
        const input = thread.current?.querySelector<HTMLInputElement>('.cq-input');
        if (!input) return;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      later(5600, () => thread.current?.querySelector<HTMLButtonElement>('.cq-item:last-child .cq-row')?.click());
      AUTO_SEARCH.split('').forEach((_, index) => {
        later(6500 + index * 180, () => typeInto(AUTO_SEARCH.slice(0, index + 1)));
      });
      later(6500 + AUTO_SEARCH.length * 180 + 1200, () => {
        thread.current?.querySelector<HTMLFormElement>('.cq-row-form')?.requestSubmit();
      });
    }
    return clear;
  }, [stillView, asked, nonce, auto, clear, later, pick]);

  return (
    <div key={`${view}-${nonce}-${from ?? ''}`} ref={thread} className="cqd" data-still={Boolean(stillView) && frozen}>
      <div className="cqd-user">{REQUEST}</div>

      {phase !== 'request' && (
        <div className="cqd-agent">
          <div>
            {phase === 'thinking' && <span className="cqd-think">Looking up Sam</span>}
            {phase === 'asking' && (
              <ClarifyingQuestion
                question={QUESTION}
                choices={CHOICES}
                other="Someone else"
                options={PEOPLE}
                defaultQuery={stillView?.query}
                picked={picked}
                onPick={pick}
                instant={Boolean(stillView) || asked}
                still={Boolean(stillView) && frozen}
              />
            )}
            {answering && picked && (
              <p className="cqd-answer">
                <Typed text={`Sent. The Q3 report is with ${picked.title}.`} instant={Boolean(stillView)} />
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
