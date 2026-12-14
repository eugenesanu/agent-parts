'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BuildingIcon, ChartIcon, SheetIcon } from '@/parts/kit/icons';
import { Shimmer } from '@/parts/kit/ui';
import { SourcedAnswer, type AnswerPart, type Source } from './sourced-answer';

import './demo.css';

const QUESTION = 'How did Q3 go?';
const CHECK_ASK = 'Can you check that growth holds through Q4?';
const CHECK_REPLY = 'None of the 3 sources says how Q4 will go, so that line stays a guess.';

const SOURCES: Source[] = [
  {
    id: 'report',
    icon: <SheetIcon />,
    tint: '#6ee7a0',
    name: 'Q3 report.xlsx',
    where: 'Summary sheet, row 12',
    quote: 'Total revenue €2,412,300, up 18.2% on Q2',
    mark: '€2,412,300, up 18.2%',
  },
  {
    id: 'churn',
    icon: <ChartIcon />,
    tint: '#7cb8ff',
    name: 'Churn dashboard',
    where: 'September 2026',
    quote: 'Monthly churn 2.1%, down from 2.9% in August',
    mark: '2.1%',
  },
  {
    id: 'crm',
    icon: <BuildingIcon />,
    tint: '#c9a2ff',
    name: 'CRM',
    where: 'Deals closed in Q3',
    quote: 'Northwind Ltd, €184,000 a year, closed 14 August',
    mark: 'Northwind Ltd, €184,000 a year',
  },
];

const ANSWER: AnswerPart[] = [
  { id: 'revenue', text: 'Revenue grew 18% to €2.41M.', source: 'report' },
  ' ',
  { id: 'churn', text: 'Monthly churn fell to 2.1%.', source: 'churn' },
  ' ',
  { id: 'northwind', text: 'The largest new customer was Northwind Ltd.', source: 'crm' },
  ' ',
  { id: 'outlook', text: 'Growth should hold through Q4.' },
];

/** One state drawn still: the claim whose card is open, if any. */
const STILLS: Record<string, { phase: 'thinking' | 'answer'; open?: string }> = {
  thinking: { phase: 'thinking' },
  answer: { phase: 'answer' },
  source: { phase: 'answer', open: 'revenue' },
  'no-source': { phase: 'answer', open: 'outlook' },
};

export function SourcedAnswerDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state drawn still: "thinking", "answer", "source", "no-source". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens the first source by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const stillView = STILLS[view] ?? null;
  const start = stillView ? null : from ? (STILLS[from] ?? null) : null;
  const begin = stillView ?? start;
  const [phase, setPhase] = useState<'question' | 'thinking' | 'answer'>(begin?.phase ?? 'question');
  const [check, setCheck] = useState<'thinking' | 'done' | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const timers = useRef<number[]>([]);
  const checkTimer = useRef<number | undefined>(undefined);
  const thread = useRef<HTMLDivElement>(null);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    window.clearTimeout(checkTimer.current);
  }, []);

  // The sources are made up, so each one opens as a plain page of its passage.
  useEffect(() => {
    const made = Object.fromEntries(
      SOURCES.map((source) => [
        source.id,
        URL.createObjectURL(
          new Blob([`${source.name}\n${source.where}\n\n${source.quote}\n`], { type: 'text/plain;charset=utf-8' }),
        ),
      ]),
    );
    setLinks(made);
    return () => Object.values(made).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const sources = useMemo(() => SOURCES.map((source) => ({ ...source, href: links[source.id] })), [links]);

  const askToCheck = () => {
    setCheck('thinking');
    window.clearTimeout(checkTimer.current);
    checkTimer.current = window.setTimeout(() => setCheck('done'), 1600);
  };

  useEffect(() => {
    clear();
    setCheck(null);
    if (stillView) {
      setPhase(stillView.phase);
      return clear;
    }
    const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    if (start?.phase === 'answer') {
      setPhase('answer');
      // Picked up with the answer out: the recording goes on through the other claims, the unsourced one last.
      if (auto === 'open') {
        const claims = () => thread.current?.querySelectorAll<HTMLButtonElement>('.sa-chip') ?? [];
        const first = start.open
          ? [...claims()].findIndex((chip) => chip.getAttribute('aria-expanded') === 'true')
          : -1;
        [1, 2, 3].forEach((step) => later(1300 + (step - 1) * 1600, () => claims()[first + step]?.click()));
      }
      return clear;
    }
    setPhase('question');
    later(650, () => setPhase('thinking'));
    later(2200, () => setPhase('answer'));
    if (auto === 'open') {
      later(5200, () => thread.current?.querySelector<HTMLButtonElement>('.sa-chip')?.click());
    }
    return clear;
  }, [stillView, start, nonce, auto, clear]);

  return (
    <div key={`${view}-${nonce}-${from ?? ''}`} ref={thread} className="sad" data-still={Boolean(stillView) && frozen}>
      <div className="sad-user">{QUESTION}</div>

      {phase !== 'question' && (
        <div className="sad-agent">
          <div>
            {phase === 'thinking' && <Shimmer className="sad-think">Reading 3 sources</Shimmer>}
            {phase === 'answer' && (
              <SourcedAnswer
                parts={ANSWER}
                sources={sources}
                defaultOpen={begin?.open}
                instant={begin?.phase === 'answer'}
                still={Boolean(stillView) && frozen}
                onCheck={askToCheck}
              />
            )}
          </div>
        </div>
      )}

      {check && <div className="sad-user">{CHECK_ASK}</div>}
      {check && (
        <div className="sad-agent">
          {check === 'thinking' ? (
            <Shimmer className="sad-think">Reading 3 sources</Shimmer>
          ) : (
            <p className="sad-reply">{CHECK_REPLY}</p>
          )}
        </div>
      )}
    </div>
  );
}
