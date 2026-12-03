'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, FileText, Pause, Play, RotateCcw, Trash2, X } from 'lucide-react';

import { MailIcon, MoneyIcon, ReceiptIcon, SheetIcon, TrashIcon } from '@/parts/kit/icons';

import { DataTable, LeadTile, StatusText, tableView, type Sort, type Status } from './data-table';

type RunState = 'done' | 'running' | 'failed' | 'waiting';

interface Run {
  id: string;
  task: string;
  agent: string;
  state: RunState;
  day: 'Today' | 'Yesterday';
  time: string;
  /** Minutes since midnight yesterday, so Started sorts in time. */
  at: number;
  /** Seconds, or null while it runs. */
  took: number | null;
  cost: number;
}

const RUN_STATES: Record<RunState, Status> = {
  done: { label: 'Done', tone: 'green' },
  running: { label: 'Running', tone: 'soft', live: true },
  failed: { label: 'Failed', tone: 'red' },
  waiting: { label: 'Needs you', tone: 'amber' },
};

const run = (
  id: string,
  task: string,
  agent: string,
  state: RunState,
  day: Run['day'],
  time: string,
  took: number | null,
  cost: number,
): Run => {
  const [hours, minutes] = time.split(':').map(Number);
  return { id, task, agent, state, day, time, at: (day === 'Today' ? 1440 : 0) + hours * 60 + minutes, took, cost };
};

const RUNS: Run[] = [
  run('run_8f2a1c', 'Refund late orders', 'Ledger', 'running', 'Today', '10:42', null, 0.31),
  run('run_3b91e0', 'Match supplier invoices', 'Ledger', 'waiting', 'Today', '10:05', 412, 1.18),
  run('run_c47d22', 'Draft renewal emails', 'Inbox', 'done', 'Today', '09:30', 96, 0.42),
  run('run_5e0a7f', 'Tag support tickets', 'Inbox', 'done', 'Today', '09:12', 138, 0.27),
  run('run_91fd3b', 'Reconcile Stripe payouts', 'Ledger', 'failed', 'Today', '08:47', 61, 0.09),
  run('run_2ac8e4', 'Summarise sales calls', 'Atlas', 'done', 'Today', '08:15', 254, 0.88),
  run('run_e63b15', 'Clean duplicate leads', 'Scout', 'done', 'Yesterday', '18:20', 189, 0.36),
  run('run_7d4f90', 'Check contract terms', 'Atlas', 'done', 'Yesterday', '16:02', 531, 1.64),
  run('run_b08c6a', 'Update price list', 'Ledger', 'done', 'Yesterday', '14:38', 74, 0.12),
  run('run_4f71d8', 'Weekly churn report', 'Atlas', 'done', 'Yesterday', '11:00', 305, 0.95),
  run('run_d9e246', 'Translate help articles', 'Echo', 'failed', 'Yesterday', '09:44', 22, 0.04),
  run('run_6c35ab', 'Find new leads in retail', 'Scout', 'done', 'Yesterday', '08:10', 467, 1.27),
];

type Risk = 'low' | 'medium' | 'high';

interface Ask {
  id: string;
  action: string;
  detail: string;
  agent: string;
  risk: Risk;
  amount: number | null;
  /** Minutes it has waited. */
  waited: number;
  icon: 'money' | 'mail' | 'receipt' | 'trash' | 'sheet';
}

const RISKS: Record<Risk, Status> = {
  low: { label: 'Low', tone: 'soft' },
  medium: { label: 'Medium', tone: 'amber' },
  high: { label: 'High', tone: 'red' },
};

const ASKS: Ask[] = [
  {
    id: 'ask-1',
    action: 'Refund order 4821',
    detail: 'Arrived 9 days late',
    agent: 'Ledger',
    risk: 'high',
    amount: 1240,
    waited: 12,
    icon: 'money',
  },
  {
    id: 'ask-2',
    action: 'Email 340 customers',
    detail: 'Renewal reminder, December',
    agent: 'Inbox',
    risk: 'medium',
    amount: null,
    waited: 26,
    icon: 'mail',
  },
  {
    id: 'ask-3',
    action: 'Pay invoice INV-2207',
    detail: 'Halden Freight',
    agent: 'Ledger',
    risk: 'medium',
    amount: 3180,
    waited: 64,
    icon: 'receipt',
  },
  {
    id: 'ask-4',
    action: 'Delete 18 stale leads',
    detail: 'No reply in 6 months',
    agent: 'Scout',
    risk: 'low',
    amount: null,
    waited: 130,
    icon: 'trash',
  },
  {
    id: 'ask-5',
    action: 'Raise prices on 12 items',
    detail: 'Supplier costs went up 4%',
    agent: 'Atlas',
    risk: 'high',
    amount: null,
    waited: 205,
    icon: 'sheet',
  },
];

const ICONS = { money: MoneyIcon, mail: MailIcon, receipt: ReceiptIcon, trash: TrashIcon, sheet: SheetIcon };

interface Agent {
  id: string;
  name: string;
  role: string;
  runs: number;
  success: number;
  live: boolean;
}

const AGENTS: Agent[] = [
  { id: 'ledger', name: 'Ledger', role: 'Pays, refunds and reconciles', runs: 1204, success: 98.2, live: true },
  { id: 'inbox', name: 'Inbox', role: 'Answers and sorts customer mail', runs: 3518, success: 99.1, live: true },
  { id: 'atlas', name: 'Atlas', role: 'Writes reports and checks terms', runs: 412, success: 96.7, live: true },
  { id: 'scout', name: 'Scout', role: 'Finds and cleans leads', runs: 877, success: 94.3, live: false },
  { id: 'echo', name: 'Echo', role: 'Translates help articles', runs: 156, success: 91.0, live: true },
];

const usd = (value: number) => `$${value.toFixed(2)}`;
const eur = (value: number) =>
  `€${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const took = (seconds: number) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
const waited = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h`);

interface Frame {
  view: string;
  selected: string[];
  sort: Sort | null;
  runs: Run[];
  asks: Ask[];
  agents: Agent[];
  loading: boolean;
  open: string | null;
  asking: string | null;
}

const START: Frame = {
  view: 'runs',
  selected: [],
  sort: null,
  runs: RUNS,
  asks: ASKS,
  agents: AGENTS,
  loading: false,
  open: null,
  asking: null,
};

const STATES: Record<string, Frame> = {
  runs: START,
  picked: { ...START, selected: ['run_c47d22', 'run_5e0a7f', 'run_2ac8e4'] },
  asking: { ...START, selected: ['run_c47d22', 'run_5e0a7f', 'run_2ac8e4'], asking: 'delete' },
  sorted: { ...START, sort: { column: 'cost', desc: true } },
  approvals: { ...START, view: 'approvals' },
  agents: { ...START, view: 'agents' },
  open: { ...START, open: 'run_3b91e0' },
  loading: { ...START, loading: true },
  empty: { ...START, view: 'approvals', asks: [] },
};

/** The width the part is drawn at on a home card, before the card shrinks it. */
const TILE_WIDE = 640;

export function DataTableDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "runs", "picked", "asking", "sorted", "approvals", "agents", "open", "loading", "empty". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "select", "sort", "approve" or "reorder": presses a few things by itself, for a recording. */
  auto?: string;
  /** "tile" draws the part at full width and shrinks it, for a home card. */
  variant?: string;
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
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((next: Partial<Frame>) => {
    now.current = { ...now.current, ...next };
    setFrame(now.current);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, step: () => void) => {
    timers.current.push(window.setTimeout(step, ms));
  }, []);

  useEffect(() => {
    clear();
    now.current = state ?? START;
    setFrame(now.current);
    if (state && view !== 'runs') return clear;
    const all = (selector: string) => Array.from(stage.current?.querySelectorAll<HTMLElement>(selector) ?? []);
    const press = (selector: string, words?: string) =>
      all(selector)
        .find((node) => words === undefined || node.textContent?.trim().startsWith(words))
        ?.click();
    const tick = (row: number) => all('.dt-body .dt-tick')[row]?.click();

    if (auto === 'select') {
      later(900, () => tick(2));
      later(1350, () => tick(3));
      later(1800, () => tick(5));
      later(3300, () => press('.dt-bar .dt-key', 'Delete'));
      later(5300, () => press('.dt-bar .dt-key', 'Cancel'));
      later(6800, () => press('.dt-bar .dt-key', 'Clear'));
    } else if (auto === 'sort') {
      later(900, () => press('.dt-sort', 'Cost'));
      later(2400, () => press('.dt-sort', 'Cost'));
      later(4000, () => press('.dt-sort', 'Started'));
    } else if (auto === 'approve') {
      later(700, () => press('.dt-tab', 'Approvals'));
      later(1800, () => press('.dt-th-tick .dt-tick'));
      later(3300, () => press('.dt-bar .dt-key', 'Approve'));
    } else if (auto === 'reorder') {
      later(700, () => press('.dt-tab', 'Agents'));
      later(1900, () => {
        const grip = all('.dt-grip')[3];
        const rows = all('.dt-body [data-row-id]');
        if (!grip || rows.length < 4) return;
        // A little past the top row's middle, as a hand would, so it lands first.
        drag(grip, rows[0].getBoundingClientRect().top - rows[3].getBoundingClientRect().top - 12, later);
      });
    }
    return clear;
  }, [state, view, nonce, auto, clear, later]);

  const views = useMemo(
    () => [
      tableView<Run>({
        id: 'runs',
        label: 'Runs',
        noun: ['run', 'runs'],
        rows: frame.runs,
        rowId: (row) => row.id,
        columns: [
          { id: 'task', header: 'Run', cell: (row) => row.task, value: (row) => row.task, sortable: true },
          {
            id: 'agent',
            header: 'Agent',
            cell: (row) => row.agent,
            value: (row) => row.agent,
            sortable: true,
            dropBelow: 720,
          },
          {
            id: 'state',
            header: 'Status',
            cell: (row) => <StatusText {...RUN_STATES[row.state]} />,
            value: (row) => RUN_STATES[row.state].label,
            sortable: true,
          },
          {
            id: 'started',
            header: 'Started',
            cell: (row) => `${row.day}, ${row.time}`,
            value: (row) => row.at,
            sortable: true,
          },
          {
            id: 'took',
            header: 'Took',
            cell: (row) => (row.took === null ? '—' : took(row.took)),
            value: (row) => row.took ?? '',
            sortable: true,
            end: true,
            dropBelow: 800,
          },
          {
            id: 'cost',
            header: 'Cost',
            cell: (row) => usd(row.cost),
            value: (row) => row.cost,
            sortable: true,
            end: true,
          },
          {
            id: 'id',
            header: 'ID',
            cell: (row) => row.id,
            value: (row) => row.id,
            mono: true,
            copy: true,
            hidden: true,
          },
        ],
        phone: {
          line: (row) => `${row.agent} · ${row.time}`,
          end: (row) => usd(row.cost),
          status: (row) => RUN_STATES[row.state],
          group: (row) => row.day,
        },
        menu: (row) => [
          { id: 'rerun', label: 'Run again', icon: <RotateCcw /> },
          { id: 'logs', label: 'Open logs', icon: <FileText /> },
          ...(row.state === 'running' ? [] : [{ id: 'delete', label: 'Delete', icon: <Trash2 />, danger: true }]),
        ],
        bulk: [
          {
            id: 'delete',
            label: 'Delete',
            icon: <Trash2 />,
            confirm: {
              question: (count, noun) => `Delete ${count} ${noun}?`,
              note: 'Their logs go with them.',
              key: 'Delete',
            },
          },
          { id: 'rerun', label: 'Run again', icon: <RotateCcw />, primary: true },
        ],
        empty: { title: 'No runs yet', note: 'What your agents do shows up here.' },
      }),
      tableView<Ask>({
        id: 'approvals',
        label: 'Approvals',
        noun: ['request', 'requests'],
        rows: frame.asks,
        rowId: (row) => row.id,
        leading: (row) => {
          const Icon = ICONS[row.icon];
          return (
            <LeadTile>
              <Icon />
            </LeadTile>
          );
        },
        sub: (row) => row.detail,
        columns: [
          { id: 'action', header: 'Action', cell: (row) => row.action, value: (row) => row.action, sortable: true },
          {
            id: 'agent',
            header: 'Asked by',
            cell: (row) => row.agent,
            value: (row) => row.agent,
            sortable: true,
            dropBelow: 720,
          },
          {
            id: 'risk',
            header: 'Risk',
            cell: (row) => <StatusText {...RISKS[row.risk]} />,
            value: (row) => ['low', 'medium', 'high'].indexOf(row.risk),
            sortable: true,
          },
          {
            id: 'amount',
            header: 'Amount',
            cell: (row) => (row.amount === null ? '—' : eur(row.amount)),
            value: (row) => row.amount ?? '',
            sortable: true,
            end: true,
          },
          {
            id: 'waited',
            header: 'Waiting',
            cell: (row) => waited(row.waited),
            value: (row) => row.waited,
            sortable: true,
            end: true,
          },
        ],
        phone: {
          line: (row) => `${row.agent} · ${waited(row.waited)}`,
          end: (row) => (row.amount === null ? null : eur(row.amount)),
          status: (row) => ({ ...RISKS[row.risk], label: `${RISKS[row.risk].label} risk` }),
        },
        menu: () => [
          { id: 'approve', label: 'Approve', icon: <Check /> },
          { id: 'decline', label: 'Decline', icon: <X /> },
        ],
        bulk: [
          { id: 'decline', label: 'Decline', icon: <X /> },
          { id: 'approve', label: 'Approve', icon: <Check />, primary: true },
        ],
        empty: { title: 'Nothing waits for you', note: 'New asks from your agents land here.' },
      }),
      tableView<Agent>({
        id: 'agents',
        label: 'Agents',
        noun: ['agent', 'agents'],
        rows: frame.agents,
        rowId: (row) => row.id,
        reorder: true,
        leading: (row) => <LeadTile>{row.name[0]}</LeadTile>,
        sub: (row) => row.role,
        columns: [
          { id: 'name', header: 'Agent', cell: (row) => row.name, value: (row) => row.name },
          {
            id: 'runs',
            header: 'Runs',
            cell: (row) => row.runs.toLocaleString('en-GB'),
            value: (row) => row.runs,
            end: true,
          },
          {
            id: 'success',
            header: 'Success',
            cell: (row) => `${row.success.toFixed(1)}%`,
            value: (row) => row.success,
            end: true,
            dropBelow: 620,
          },
          {
            id: 'live',
            header: 'Status',
            cell: (row) => <StatusText {...(row.live ? LIVE : PAUSED)} />,
            value: (row) => (row.live ? 'Live' : 'Paused'),
          },
        ],
        phone: {
          line: (row) => `${row.runs.toLocaleString('en-GB')} runs · ${row.success.toFixed(1)}%`,
          status: (row) => (row.live ? LIVE : PAUSED),
        },
        menu: (row) => [
          row.live
            ? { id: 'pause', label: 'Pause', icon: <Pause /> }
            : { id: 'resume', label: 'Resume', icon: <Play /> },
          { id: 'remove', label: 'Remove', icon: <Trash2 />, danger: true },
        ],
        empty: { title: 'No agents', note: 'Add one to put it to work.' },
      }),
    ],
    [frame.runs, frame.asks, frame.agents],
  );

  const act = (action: string, ids: string[]) => {
    const { runs, asks, agents } = now.current;
    if (action === 'delete') put({ runs: runs.filter((row) => !ids.includes(row.id)) });
    else if (action === 'rerun')
      put({
        runs: runs.map((row) =>
          ids.includes(row.id) ? { ...row, state: 'running', day: 'Today', time: '10:48', at: 2088, took: null } : row,
        ),
      });
    else if (action === 'approve' || action === 'decline') put({ asks: asks.filter((row) => !ids.includes(row.id)) });
    else if (action === 'pause' || action === 'resume')
      put({ agents: agents.map((row) => (ids.includes(row.id) ? { ...row, live: action === 'resume' } : row)) });
    else if (action === 'remove') put({ agents: agents.filter((row) => !ids.includes(row.id)) });
  };

  const part = (
    <DataTable
      key={shot}
      views={views}
      view={frame.view}
      onView={(id) => put({ view: id })}
      selected={frame.selected}
      onSelect={(selected) => put({ selected })}
      sort={frame.sort}
      onSort={(sort) => put({ sort })}
      onBulk={act}
      onMenu={(item, id) => act(item, [id])}
      onReorder={(ids) =>
        put({
          agents: ids.flatMap((id) => now.current.agents.filter((row) => row.id === id)),
        })
      }
      loading={frame.loading}
      defaultOpen={frame.open}
      defaultAsking={frame.asking}
      still={Boolean(state) && frozen}
    />
  );

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      {variant === 'tile' ? (
        // A shorter box on a card, so the bar rises inside what the card shows.
        <div style={{ width: TILE_WIDE, zoom: 440 / TILE_WIDE, '--dt-max': '300px' } as CSSProperties}>{part}</div>
      ) : (
        part
      )}
    </div>
  );
}

const LIVE: Status = { label: 'Live', tone: 'green' };
const PAUSED: Status = { label: 'Paused', tone: 'soft' };

/** Drags a grip by dy pixels the way a hand would: a press, a steady pull, a let go. */
function drag(grip: HTMLElement, dy: number, later: (ms: number, step: () => void) => void) {
  const box = grip.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const fire = (type: string, at: number, target: EventTarget) =>
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, clientX: x, clientY: at, button: 0, pointerId: 7, isPrimary: true }),
    );
  fire('pointerdown', y, grip);
  const steps = 36;
  for (let step = 1; step <= steps; step += 1) {
    const eased = 1 - (1 - step / steps) ** 3;
    later(120 + step * 18, () => fire('pointermove', y + dy * eased, window));
  }
  later(120 + steps * 18 + 260, () => fire('pointerup', y + dy, window));
}
