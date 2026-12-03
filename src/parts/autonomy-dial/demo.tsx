'use client';

import { useEffect, useState } from 'react';

import { MoneyIcon, PencilIcon, SendIcon, TrashIcon } from '@/parts/kit/icons';
import { AutonomyDial, type Action, type Level } from './autonomy-dial';

const ACTIONS: Action[] = [
  { id: 'draft', icon: <PencilIcon />, name: 'Draft replies' },
  { id: 'send', icon: <SendIcon />, name: 'Send emails' },
  { id: 'refund', icon: <MoneyIcon />, name: 'Refund up to €50' },
  {
    id: 'delete',
    icon: <TrashIcon />,
    name: 'Delete records',
    limit: 'ask',
    limitNote: 'Deleting cannot be undone, so it always asks first.',
  },
];

// Deleting cannot be undone, so it asks at every level.
const LEVELS: Level[] = [
  {
    id: 'suggest',
    name: 'Suggest',
    text: 'It drafts and proposes. You do every action yourself.',
    modes: { draft: 'own', send: 'you', refund: 'you', delete: 'you' },
  },
  {
    id: 'ask-first',
    name: 'Ask first',
    text: 'It is ready to act and asks before each action.',
    modes: { draft: 'own', send: 'ask', refund: 'ask', delete: 'ask' },
  },
  {
    id: 'act-and-tell',
    name: 'Act and tell',
    text: 'It does the small things and tells you after.',
    modes: { draft: 'own', send: 'tell', refund: 'ask', delete: 'ask' },
  },
  {
    id: 'on-its-own',
    name: 'On its own',
    text: 'It acts inside your limits and still asks before what cannot be undone.',
    modes: { draft: 'own', send: 'own', refund: 'tell', delete: 'ask' },
  },
];

const STILLS: Record<string, number> = {
  ...Object.fromEntries(LEVELS.map((level, index) => [level.id, index])),
  'by-hand': 2,
};
const START_AT = 2;

export function AutonomyDialDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state drawn still: a level ("suggest", "ask-first", "act-and-tell", "on-its-own") or "by-hand". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "raise" or "lower" turns the dial one stop by itself, for a recording. */
  auto?: string;
  /** "rail" lays the knob on a rail. Anything else draws it with its scale round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const stateAt = STILLS[view];
  const still = stateAt !== undefined && frozen;
  const byHand = view === 'by-hand';
  const [level, setLevel] = useState(stateAt ?? START_AT);

  useEffect(() => {
    if (stateAt !== undefined) {
      setLevel(stateAt);
      return;
    }
    setLevel(START_AT);
    const move = auto === 'raise' ? 1 : auto === 'lower' ? -1 : 0;
    if (!move) return;
    const timer = window.setTimeout(() => setLevel(START_AT + move), 2400);
    return () => window.clearTimeout(timer);
  }, [stateAt, nonce, auto]);

  return (
    <AutonomyDial
      // A level picked on the stage turns the knob in place. Only a new play, a picture or the by-hand scene redraws it.
      key={`${nonce}-${still}-${byHand}-${variant}`}
      title="Autonomy"
      note="Billing agent"
      levels={LEVELS}
      actions={ACTIONS}
      shape={variant === 'rail' ? 'rail' : 'knob'}
      value={level}
      onChange={setLevel}
      defaultPicks={byHand ? { send: 'own' } : undefined}
      defaultOpen={byHand ? 'send' : undefined}
      still={still}
    />
  );
}

/** The same dial laid on a rail, shown as a part of its own. */
export function AutonomyRailDemo(props: Omit<Parameters<typeof AutonomyDialDemo>[0], 'variant'>) {
  return <AutonomyDialDemo {...props} variant="rail" />;
}
