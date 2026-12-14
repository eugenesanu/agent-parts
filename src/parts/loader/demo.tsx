'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { CalendarIcon, DocIcon, PersonCardIcon, TicketIcon } from '@/parts/kit/icons';

import { LoaderRow, type LoaderRowProps, type LoaderStatus } from './loader';

import './demo.css';

interface Tool {
  id: string;
  name: string;
  icon: ReactNode;
  reach: string;
  /** How long it takes to answer. */
  answers: number;
}

type Look = Pick<LoaderRowProps, 'tone' | 'lights' | 'size'>;

const TOOLS: Tool[] = [
  { id: 'crm', name: 'CRM', icon: <PersonCardIcon />, reach: 'Read only, 3,410 deals', answers: 3600 },
  { id: 'docs', name: 'Docs', icon: <DocIcon />, reach: 'Read only, 214 pages', answers: 2400 },
  { id: 'tickets', name: 'Tickets', icon: <TicketIcon />, reach: 'Read only, 1,380 tickets', answers: 4800 },
  { id: 'calendar', name: 'Calendar', icon: <CalendarIcon />, reach: 'Read only', answers: 3000 },
];
const ERROR = 'The sign-in window was closed.';
/** The one that can fail, and offers Try again. */
const FAILS = 'docs';
/** The one that never answers while the scene plays, so there is always a light to see. */
const RUNS_ON = 'tickets';

type Frame = Record<string, LoaderStatus>;

/** Every size, and one light or two: what each tone shows when they all stand together. */
const LOOKS: Record<string, Look> = {
  crm: { size: 'large' },
  tickets: { size: 'large', lights: 2 },
  docs: { size: 'medium' },
  calendar: { size: 'small' },
};
const TONES = [
  { tone: 'white', title: 'White' },
  { tone: 'colour', title: 'Colour' },
] as const;

/** The tools each staging shows: all four in both tones, two large ones with two lights, or three on a card. */
const SETS: Record<string, Tool[]> = {
  all: ['crm', 'tickets', 'docs', 'calendar'].map((id) => TOOLS.find((tool) => tool.id === id)!),
  two: TOOLS.slice(0, 2),
  card: TOOLS.slice(0, 3),
};

function frameOf(tools: Tool[], view: string): Frame | null {
  if (!['working', 'done', 'failed'].includes(view)) return null;
  return Object.fromEntries(
    tools.map((tool) => {
      const failed = view === 'failed' && tool.id === FAILS;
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
  /** "connect" connects them all; "retry" presses Try again. For a recording. */
  auto?: string;
  /** "all" shows every loader; "colour" and "white" show three tools on a card; "two" shows two lights, in each tone. */
  variant?: string;
  /** On a gallery card: the still the film picks up from. */
  from?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const tools = SETS[variant] ?? SETS.card!;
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
    if (auto === 'retry') {
      later(RETRY_AT, () => retry(FAILS));
      return clear;
    }
    // Left to play, the card shows one that connects, one that fails and one still at it. Where the loaders themselves
    // are on show they keep running. The film connects them all.
    for (const tool of tools) {
      if (!auto && (tools !== SETS.card || tool.id === RUNS_ON)) continue;
      later(tool.answers, () => put(tool.id, tool.id === FAILS && !auto ? 'failed' : 'done'));
    }
    return clear;
  }, [shot, picked, tools, auto, later, put, retry]);

  const row = (tool: Tool, look: Look) => (
    <LoaderRow
      key={tool.id}
      icon={tool.icon}
      name={tool.name}
      status={frame[tool.id] ?? 'working'}
      result={tool.reach}
      error={ERROR}
      onRetry={() => retry(tool.id)}
      still={picked && frozen}
      {...look}
    />
  );

  if (variant === 'all') {
    return (
      <div key={shot} className="ldd-all">
        {TONES.map(({ tone, title }) => (
          <section key={tone} className="ldd kit-card">
            <h3 className="ldd-title">{title}</h3>
            {tools.map((tool) => row(tool, { tone, ...LOOKS[tool.id] }))}
          </section>
        ))}
      </div>
    );
  }
  if (variant === 'two') {
    return (
      <div key={shot} className="ldd-two">
        {tools.map((tool, index) => row(tool, { tone: TONES[index]!.tone, lights: 2, size: 'large' }))}
      </div>
    );
  }
  return (
    <div key={shot} className="ldd kit-card">
      {tools.map((tool) => row(tool, { tone: variant === 'white' ? 'white' : 'colour' }))}
    </div>
  );
}
