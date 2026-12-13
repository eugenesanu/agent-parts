'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ConnectSources, type Source, type SourceStatus } from './connect-sources';
import { DocIcon, FolderIcon, PersonCardIcon, TicketIcon } from '@/parts/kit/icons';

interface Tool {
  id: string;
  name: string;
  icon: ReactNode;
  lookFor: string;
  reach: string;
  /** What the agent looks for there once it is in, one after the other. */
  targets: string[];
  reads: string[];
  never: string[];
  admin?: boolean;
  missing?: string;
}

const TOOLS: Tool[] = [
  {
    id: 'docs',
    name: 'Docs',
    icon: <DocIcon />,
    lookFor: 'Personas, roadmaps, strategy',
    reach: 'Read only, 214 pages',
    targets: ['personas', 'roadmaps', 'strategy notes'],
    reads: ['Pages in Product and Research', 'Comments on those pages'],
    never: ['Edits or posts', 'Opens private pages'],
  },
  {
    id: 'drive',
    name: 'Drive',
    icon: <FolderIcon />,
    lookFor: 'Interview notes, research decks',
    reach: 'Read only, 1,032 files',
    targets: ['interview notes', 'research decks', 'survey results'],
    reads: ['Files shared with the product team'],
    never: ['Edits, moves or deletes files', 'Shares anything'],
  },
  {
    id: 'crm',
    name: 'CRM',
    icon: <PersonCardIcon />,
    lookFor: 'Deal notes, why deals were lost',
    reach: 'Read only, 3,410 deals',
    targets: ['lost deals', 'deal notes', 'renewals'],
    reads: ['Deals, their stages and notes', 'Reasons given for lost deals'],
    never: ['Edits deals or contacts', 'Emails anyone'],
    admin: true,
    missing: "Until then it can't see why deals are lost.",
  },
  {
    id: 'tickets',
    name: 'Tickets',
    icon: <TicketIcon />,
    lookFor: 'Requests and bugs, by customer',
    reach: 'Read only, 1,380 tickets',
    targets: ['top requests', 'open bugs', 'repeat complaints'],
    reads: ['Tickets from the last 12 months', 'Their tags and customers'],
    never: ['Replies to customers', 'Closes or edits tickets'],
  },
];

const ADMIN = { name: 'Dana Moreau', initials: 'DM', role: 'Workspace admin' };
const REQUEST = 'Hi Dana, could you connect our CRM for the research agent? Read only.';
/** The first try on Tickets fails, so the failed row can be seen by pressing it. */
const FAILS = 'tickets';
const ERROR = 'The sign-in window was closed.';

/**
 * How long a connection takes, how long the reach is counted under the skeleton, when the first look takes its line,
 * late enough for the reach to be read, and how long each look lasts.
 */
const CONNECT_MS = 1600;
const COUNT_MS = 750;
const LOOK_AT = 2200;
const LOOK_MS = 2400;

interface Row {
  status: SourceStatus;
  counted: boolean;
  /** Which of the tool's targets it looks for now. */
  look?: number;
  failedOnce?: boolean;
}
type Rows = Record<string, Row>;

interface Frame {
  rows: Rows;
  open: string | null;
  continued: boolean;
}

const IDLE: Row = { status: 'idle', counted: false };
const READY: Row = { status: 'connected', counted: true };
const rows = (set: Partial<Rows> = {}): Rows => ({
  docs: IDLE,
  drive: IDLE,
  crm: IDLE,
  tickets: IDLE,
  ...set,
});

const START: Frame = { rows: rows(), open: null, continued: false };

const STATES: Record<string, Frame> = {
  empty: START,
  connecting: { ...START, rows: rows({ docs: { status: 'connecting', counted: false } }) },
  connected: { ...START, rows: rows({ docs: { ...READY, look: 0 } }) },
  asking: { ...START, rows: rows({ docs: READY, crm: { status: 'asking', counted: false } }) },
  'asked-admin': { ...START, rows: rows({ docs: READY, crm: { status: 'asked', counted: false } }) },
  failed: { ...START, rows: rows({ docs: READY, tickets: { status: 'failed', counted: false, failedOnce: true } }) },
};

export function ConnectSourcesDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "empty", "connecting", "connected", "asking", "asked-admin", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "connect", "ask" or "retry" presses the keys by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(state ?? START);
  }
  const now = useRef(frame);
  const timers = useRef<Map<string, number[]>>(new Map());

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const row = useCallback(
    (id: string, change: Partial<Row>) =>
      put({ ...now.current, rows: { ...now.current.rows, [id]: { ...now.current.rows[id], ...change } } }),
    [put],
  );

  const stop = useCallback((id?: string) => {
    for (const [owner, list] of timers.current) {
      if (id && owner !== id) continue;
      list.forEach((timer) => window.clearTimeout(timer));
      timers.current.delete(owner);
    }
  }, []);

  const later = useCallback((owner: string, ms: number, run: () => void) => {
    const list = timers.current.get(owner) ?? [];
    list.push(window.setTimeout(run, ms));
    timers.current.set(owner, list);
  }, []);

  /** Once in: the reach is counted under the skeleton, then it looks for each of its targets in turn and rests. */
  const settle = useCallback(
    (id: string) => {
      const targets = TOOLS.find((tool) => tool.id === id)?.targets ?? [];
      later(id, COUNT_MS, () => row(id, { counted: true }));
      targets.forEach((_, index) => later(id, LOOK_AT + index * LOOK_MS, () => row(id, { look: index })));
      later(id, LOOK_AT + targets.length * LOOK_MS, () => row(id, { look: undefined }));
    },
    [later, row],
  );

  const connect = useCallback(
    (id: string) => {
      stop(id);
      row(id, { status: 'connecting', counted: false, look: undefined });
      later(id, CONNECT_MS, () => {
        if (id === FAILS && !now.current.rows[id].failedOnce) {
          row(id, { status: 'failed', failedOnce: true });
          return;
        }
        row(id, { status: 'connected', counted: false });
        settle(id);
      });
    },
    [later, row, settle, stop],
  );

  const cancel = useCallback(
    (id: string) => {
      stop(id);
      row(id, { status: 'idle', counted: false, look: undefined });
    },
    [row, stop],
  );

  const disconnect = useCallback(
    (id: string) => {
      stop(id);
      put({
        ...now.current,
        open: null,
        rows: {
          ...now.current.rows,
          [id]: { ...now.current.rows[id], status: 'idle', counted: false, look: undefined },
        },
      });
    },
    [put, stop],
  );

  useEffect(() => {
    stop();
    put(state ?? START);
    if (state) {
      if (view === 'connected' && !frozen) settle('docs');
      return () => stop();
    }
    if (auto === 'connect') {
      later('auto', 900, () => connect('docs'));
      later('auto', 900 + CONNECT_MS + LOOK_AT + 1300, () => put({ ...now.current, open: 'docs' }));
    }
    if (auto === 'ask') {
      later('auto', 900, () => row('crm', { status: 'asking' }));
      later('auto', 3100, () => row('crm', { status: 'asked' }));
    }
    if (auto === 'retry') {
      later('auto', 900, () => connect('tickets'));
      later('auto', 900 + CONNECT_MS + 1500, () => connect('tickets'));
    }
    return () => stop();
  }, [state, view, nonce, auto, frozen, stop, put, later, row, connect, settle]);

  const sources: Source[] = TOOLS.map((tool) => {
    const { status, counted, look } = frame.rows[tool.id];
    return {
      id: tool.id,
      name: tool.name,
      icon: tool.icon,
      lookFor: tool.lookFor,
      reach: counted ? tool.reach : undefined,
      reads: tool.reads,
      never: tool.never,
      admin: tool.admin,
      missing: tool.missing,
      status,
      looking: look === undefined ? undefined : tool.targets[look],
      error: status === 'failed' ? ERROR : undefined,
    };
  });

  return (
    <ConnectSources
      key={shot}
      title="Connect your tools"
      sources={sources}
      admin={ADMIN}
      request={REQUEST}
      open={frame.open}
      onOpen={(id) => put({ ...now.current, open: id })}
      onConnect={connect}
      onCancel={cancel}
      onAsk={(id) => row(id, { status: 'asking' })}
      onSend={(id) => row(id, { status: 'asked' })}
      onRemind={(id) => row(id, { status: 'reminded' })}
      onDisconnect={disconnect}
      onContinue={() => put({ ...now.current, continued: true })}
      continued={frame.continued}
      still={Boolean(state) && frozen}
    />
  );
}
