'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { DocIcon, PersonCardIcon, TicketIcon } from '@/parts/kit/icons';

import { LoaderRow, type LoaderStatus } from './loader';

import './demo.css';

interface Tool {
  id: string;
  name: string;
  icon: ReactNode;
  reach: string;
  /** How long it takes to answer. */
  answers: number;
}

const TOOLS: Tool[] = [
  { id: 'crm', name: 'CRM', icon: <PersonCardIcon />, reach: 'Read only, 3,410 deals', answers: 3600 },
  { id: 'docs', name: 'Docs', icon: <DocIcon />, reach: 'Read only, 214 pages', answers: 2400 },
  { id: 'tickets', name: 'Tickets', icon: <TicketIcon />, reach: 'Read only, 1,380 tickets', answers: 4800 },
];
const ERROR = 'The sign-in window was closed.';

type Frame = Record<string, LoaderStatus>;

/** All three on a card, or the CRM on its own. The last one shown is the one that can fail. */
const SETS = { card: TOOLS, alone: TOOLS.slice(0, 1) };

function frameOf(tools: Tool[], view: string): Frame | null {
  if (!['working', 'done', 'failed'].includes(view)) return null;
  return Object.fromEntries(
    tools.map((tool, index) => {
      const failed = view === 'failed' && index === tools.length - 1;
      return [tool.id, view === 'working' ? 'working' : failed ? 'failed' : 'done'];
    }),
  );
}

/** How long one more try takes, and when the film presses for it. */
const RETRY_MS = 2400;
const RETRY_AT = 900;

export function LoaderDemo({
  view,
  nonce,
  auto,
  variant = 'colour',
  from,
  frozen = false,
}: {
  /** "play", or one state: "working", "done", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "connect" connects all three; "retry" presses Try again. For a recording. */
  auto?: string;
  /** "colour" and "white" show three tools on a card; "two" shows one large tool with two lights. */
  variant?: string;
  /** On a gallery card: the still the film picks up from. */
  from?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'two';
  const tools = alone ? SETS.alone : SETS.card;
  const held = frameOf(tools, view);
  const first = held ?? frameOf(tools, auto === 'retry' ? 'failed' : 'working')!;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${variant}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  const picked = held !== null;
  const timers = useRef<number[]>([]);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  const put = useCallback((id: string, status: LoaderStatus) => setFrame((now) => ({ ...now, [id]: status })), []);

  const retry = useCallback(
    (id: string) => {
      put(id, 'working');
      later(RETRY_MS, () => put(id, 'done'));
    },
    [later, put],
  );

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current = [];
    };
    if (picked) return clear;
    const last = tools[tools.length - 1]!;
    if (auto === 'retry') {
      later(RETRY_AT, () => retry(last.id));
      return clear;
    }
    // Left to play, the last one fails, so there is something to try again. The film connects all three.
    for (const tool of tools) {
      later(tool.answers, () => put(tool.id, tool === last && !alone && !auto ? 'failed' : 'done'));
    }
    return clear;
  }, [shot, picked, alone, tools, auto, later, put, retry]);

  return (
    <div key={shot} className={alone ? 'ldd-alone' : 'ldd kit-card'}>
      {tools.map((tool) => (
        <LoaderRow
          key={tool.id}
          icon={tool.icon}
          name={tool.name}
          status={frame[tool.id] ?? 'working'}
          result={tool.reach}
          error={ERROR}
          onRetry={() => retry(tool.id)}
          tone={variant === 'white' ? 'white' : 'colour'}
          lights={alone ? 2 : 1}
          size={alone ? 'large' : 'medium'}
          still={picked && frozen}
        />
      ))}
    </div>
  );
}
