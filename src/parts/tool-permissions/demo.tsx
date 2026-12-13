'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ChatsIcon, GlobeIcon, MailIcon, MoneyIcon, PencilIcon, ReceiptIcon } from '@/parts/kit/icons';
import { ToolPermissions, type Answer, type Level, type ToolAsk, type ToolGroup } from './tool-permissions';

type Levels = Record<string, Level>;

const START: Levels = { web: 'allow', orders: 'allow', edit: 'ask', refund: 'ask', email: 'ask', chat: 'off' };
const ASK: ToolAsk = {
  tool: 'email',
  title: 'Email Anna Keller',
  detail: 'Your refund of €840 is on its way. Sorry again for the damaged order.',
};

/** When the agent asks, when a recording answers, and how long a changed row stays lit. */
const ASK_AT = 900;
const ANSWER_AT = 2900;
const LIT = 1400;

interface Frame {
  levels: Levels;
  asking: boolean;
}

const STATES: Record<string, Frame> = {
  resting: { levels: START, asking: false },
  asking: { levels: START, asking: true },
  allowed: { levels: { ...START, email: 'allow' }, asking: false },
};

const groups = (levels: Levels): ToolGroup[] => [
  {
    name: 'Look things up',
    tools: [
      { id: 'web', name: 'Search the web', line: 'Any public site', icon: <GlobeIcon />, level: levels.web },
      { id: 'orders', name: 'Read orders', line: 'All orders on file', icon: <ReceiptIcon />, level: levels.orders },
    ],
  },
  {
    name: 'Change things',
    tools: [
      { id: 'edit', name: 'Edit an order', line: 'Address, items, dates', icon: <PencilIcon />, level: levels.edit },
      { id: 'refund', name: 'Issue a refund', line: 'Up to €500', icon: <MoneyIcon />, level: levels.refund },
    ],
  },
  {
    name: 'Talk to people',
    tools: [
      { id: 'email', name: 'Email a customer', line: 'From support@', icon: <MailIcon />, level: levels.email },
      { id: 'chat', name: 'Post in team chat', line: '#support channel', icon: <ChatsIcon />, level: levels.chat },
    ],
  },
];

export function ToolPermissionsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
  variant,
}: {
  /** "play", or one state: "resting", "asking", "allowed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "always", "once" or "deny" answers the agent by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
  /** "tile" draws the last group only, for a gallery card: the request and the row it changes both fit. */
  variant?: string;
}) {
  const state = STATES[view] ?? null;
  const film = auto === 'always' || auto === 'once' || auto === 'deny' ? auto : null;
  const first = state ?? (from ? STATES[from] : undefined) ?? STATES.resting;
  const [frame, setFrame] = useState<Frame>(first);
  const [lit, setLit] = useState<string>();
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
    setLit(undefined);
  }
  const now = useRef(frame);
  const timers = useRef<number[]>([]);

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

  const change = useCallback(
    (id: string, level: Level) => put({ ...now.current, levels: { ...now.current.levels, [id]: level } }),
    [put],
  );

  const answer = useCallback(
    (reply: Answer) => {
      if (!now.current.asking) return;
      if (reply !== 'always') {
        put({ ...now.current, asking: false });
        return;
      }
      put({ asking: false, levels: { ...now.current.levels, [ASK.tool]: 'allow' } });
      setLit(ASK.tool);
      later(LIT, () => setLit(undefined));
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    if (!first.asking) later(ASK_AT, () => put({ ...now.current, asking: true }));
    if (film) later(ANSWER_AT, () => answer(film));
    return clear;
  }, [first, state, film, nonce, clear, later, put, answer]);

  return (
    <ToolPermissions
      key={shot}
      title="What the agent may do"
      groups={groups(frame.levels).slice(variant === 'tile' ? -1 : 0)}
      onChange={change}
      ask={frame.asking ? ASK : null}
      onAnswer={answer}
      lit={lit}
      still={Boolean(state) && frozen}
    />
  );
}
