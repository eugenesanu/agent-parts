'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { WhileAway, type AwayChange, type AwayTier, type AwayDecision } from './while-away';
import { BoltIcon, HandIcon, UndoIcon } from '@/parts/kit/icons';

const SAM = 'Personas doc edited by Sam';

const ON_ITS_OWN: AwayChange[] = [
  { id: 'spec-onboarding', what: 'Added Ops lead to Spec: Onboarding', cause: SAM, when: 'Sun 21:08' },
  { id: 'spec-handover', what: 'Added Ops lead to Spec: Shift handover', cause: SAM, when: 'Sun 21:07' },
  {
    id: 'notes',
    what: 'Filed 3 interview notes under Research',
    cause: 'Notes added to Drive by Priya',
    when: 'Sun 16:30',
  },
  { id: 'tags', what: 'Tagged 5 new tickets “onboarding”', cause: 'Tickets opened by customers', when: 'Sun 11:02' },
  {
    id: 'faq',
    what: 'Linked the pricing FAQ to Spec: Billing',
    cause: 'Pricing doc edited by Lena',
    when: 'Sat 18:40',
  },
  { id: 'links', what: 'Fixed 2 broken links in the help center', cause: 'Weekly link check', when: 'Sat 09:00' },
  { id: 'call', what: 'Wrote up the call with Halden Freight', cause: 'Call ended', when: 'Fri 18:10' },
  { id: 'drafts', what: 'Moved 2 stale drafts to Archive', cause: 'No edits in 90 days', when: 'Fri 17:55' },
  { id: 'release', what: 'Updated the release notes draft', cause: 'Ticket closed by Tom', when: 'Fri 17:30' },
  {
    id: 'quotes',
    what: 'Added 4 quotes to Persona: Research lead',
    cause: 'Interview notes edited by Sam',
    when: 'Fri 17:12',
  },
  { id: 'owners', what: 'Set Priya as owner of 3 research docs', cause: 'Team page edited by Mia', when: 'Fri 16:48' },
  {
    id: 'glossary',
    what: 'Added “shift handover” to the glossary',
    cause: 'Spec: Shift handover created',
    when: 'Fri 16:20',
  },
  { id: 'digest', what: 'Sent the Friday research digest', cause: 'Every Friday at 16:00', when: 'Fri 16:00' },
  { id: 'dupes', what: 'Merged 2 duplicate tickets', cause: 'Same customer, same day', when: 'Fri 15:41' },
];

const CAN_UNDO: AwayChange[] = [
  { id: 'tickets', what: 'Moved 4 tickets to the Ops board', cause: 'Triage rule changed by Lena', when: 'Sat 14:12' },
  { id: 'rename', what: 'Renamed “Q3 plan” to “Q3 roadmap”', cause: 'Roadmap doc renamed by Tom', when: 'Fri 17:40' },
];

const WAITS: AwayChange[] = [
  { id: 'send', what: 'Email the Ops lead persona to Sales', cause: SAM, when: 'Sun 21:09' },
];

interface Frame {
  read: boolean;
  open: string | null;
  undone: string[];
  decision: AwayDecision | null;
  seen: boolean;
  quiet: boolean;
}

const START: Frame = { read: false, open: null, undone: [], decision: null, seen: false, quiet: false };
const SUMMARY: Frame = { ...START, read: true };

const STATES: Record<string, Frame> = {
  summary: SUMMARY,
  open: { ...SUMMARY, open: 'undo' },
  undone: { ...SUMMARY, open: 'undo', undone: ['tickets'] },
  waiting: { ...SUMMARY, open: 'waits' },
  'caught-up': { ...SUMMARY, seen: true, decision: 'approved' },
  quiet: { ...SUMMARY, quiet: true },
};

/** How long the agent takes to put the summary together. */
const READ_MS = 900;
/** When a film that starts on the summary opens a list. */
const OPEN_AFTER = 1000;

function tiersOf(frame: Frame): AwayTier[] {
  if (frame.quiet) return [];
  return [
    { id: 'own', kind: 'done', name: 'Did on its own', icon: <BoltIcon />, changes: ON_ITS_OWN },
    {
      id: 'undo',
      kind: 'undoable',
      name: 'Can still be undone',
      icon: <UndoIcon />,
      changes: CAN_UNDO.map((change) => ({ ...change, undone: frame.undone.includes(change.id) })),
    },
    {
      id: 'waits',
      kind: 'waiting',
      name: 'Waits for you',
      icon: <HandIcon />,
      changes: WAITS.map((change) => ({ ...change, decision: frame.decision ?? undefined })),
    },
  ];
}

export function WhileAwayDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "summary", "open", "undone", "waiting", "caught-up", "quiet". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens a list by itself, "undo" also takes a change back, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  const timers = useRef<number[]>([]);

  const stop = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);
  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  const patch = useCallback((change: Partial<Frame>) => setFrame((now) => ({ ...now, ...change })), []);
  const undo = useCallback(
    (id: string) =>
      setFrame((now) => ({
        ...now,
        undone: now.undone.includes(id) ? now.undone.filter((item) => item !== id) : [...now.undone, id],
      })),
    [],
  );

  useEffect(() => {
    stop();
    if (state) return () => stop();
    setFrame(first);
    if (!first.read) later(READ_MS, () => patch({ read: true }));
    if (first.open || first.quiet || first.seen) return () => stop();
    const opens = first.read ? OPEN_AFTER : READ_MS + 1300;
    if (auto === 'open' || auto === 'undo') later(opens, () => patch({ open: 'undo' }));
    if (auto === 'undo') later(opens + 1300, () => undo('tickets'));
    return () => stop();
  }, [first, state, view, nonce, auto, stop, later, patch, undo]);

  return (
    <WhileAway
      key={shot}
      title="While you were away"
      away="3 days"
      summary="Personas changed: Ops lead was added. 2 specs now cite it."
      since="Friday"
      tiers={tiersOf(frame)}
      open={frame.open}
      onOpen={(open) => patch({ open })}
      onUndo={undo}
      onDecide={(_, decision) => patch({ decision })}
      seen={frame.seen}
      onSeen={() => patch({ seen: true })}
      read={frame.read}
      still={Boolean(state) && frozen}
    />
  );
}
