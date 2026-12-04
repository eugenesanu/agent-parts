'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { PackageIcon, TruckIcon, WarehouseIcon } from '@/parts/kit/icons';
import { ToolCall, type Field, type Status } from './tool-call';

import './demo.css';

const QUESTION = 'Can order 4471 still arrive by Friday?';
const ANSWER =
  'Yes. All three items are in stock in Rotterdam. Havn Cargo gets them to Gothenburg on Friday for €12.10, and Nordpost Express a day sooner for €18.40.';

interface Call {
  id: string;
  icon: ReactNode;
  says: Record<Status, string>;
  detail: string;
  reason: string;
  sent: Field[];
  got: Field[];
  tool: string;
  took: number;
  /** When it starts, in ms after the agent starts, and when it is back. */
  from: number;
  to: number;
}

const CALLS: Call[] = [
  {
    id: 'order',
    icon: <PackageIcon />,
    says: { running: 'Looking up order 4471', done: 'Found order 4471', failed: 'Could not find order 4471' },
    detail: '3 items',
    reason: 'The order service did not answer.',
    sent: [{ label: 'Order', value: '4471' }],
    got: [
      { label: 'Customer', value: 'Mara Lindqvist' },
      { label: 'Ship to', value: 'Gothenburg, Sweden' },
      { label: 'Items', value: '3' },
    ],
    tool: 'orders.get',
    took: 0.4,
    from: 0,
    to: 900,
  },
  {
    id: 'stock',
    icon: <WarehouseIcon />,
    says: {
      running: 'Checking stock in Rotterdam',
      done: 'Checked stock in Rotterdam',
      failed: 'Could not check stock in Rotterdam',
    },
    detail: 'All in stock',
    reason: 'The warehouse system did not answer.',
    sent: [
      { label: 'Warehouse', value: 'Rotterdam' },
      { label: 'Order', value: '4471' },
    ],
    got: [
      { label: 'Oak desk 140', value: '12 in stock' },
      { label: 'Desk lamp', value: '40 in stock' },
      { label: 'Cable tray', value: '3 in stock' },
    ],
    tool: 'inventory.check',
    took: 0.6,
    from: 1050,
    to: 2350,
  },
  {
    id: 'rates',
    icon: <TruckIcon />,
    says: { running: 'Getting courier rates', done: 'Got courier rates', failed: 'Could not get courier rates' },
    detail: '3 rates',
    reason: 'The courier service did not answer within 10 seconds.',
    sent: [
      { label: 'From', value: 'Rotterdam' },
      { label: 'To', value: 'Gothenburg' },
      { label: 'Weight', value: '31 kg' },
    ],
    got: [
      { label: 'Nordpost Express', value: 'Thursday, €18.40' },
      { label: 'Havn Cargo', value: 'Friday, €12.10' },
      { label: 'Nordpost Standard', value: 'Monday, €7.90' },
    ],
    tool: 'courier.rates',
    took: 1.2,
    from: 2500,
    to: 4100,
  },
];
const LAST = CALLS.length - 1;
/** The question stands alone for a moment before the agent starts. */
const LEAD = 600;
/** How long one more try takes. */
const RETRY = 1500;

interface Frame {
  /** Where each call stands. Null until it has started. */
  calls: (Status | null)[];
  answered: boolean;
  /** The call that starts open. */
  open?: string;
}

const START: Frame = { calls: [null, null, null], answered: false };

const STATES: Record<string, Frame> = {
  running: { calls: ['done', 'running', null], answered: false },
  done: { calls: ['done', 'done', 'done'], answered: true },
  open: { calls: ['done', 'done', 'done'], answered: true, open: 'stock' },
  failed: { calls: ['done', 'done', 'failed'], answered: false },
};

/** The answer, typed out. The words still to come hold their room, so no line jumps as it fills. */
function Typed({ text, instant }: { text: string; instant: boolean }) {
  const [shown, setShown] = useState(instant ? text.length : 0);
  const done = shown >= text.length;

  useEffect(() => {
    if (instant || done) return;
    const timer = window.setInterval(() => setShown((count) => Math.min(text.length, count + 2)), 22);
    return () => window.clearInterval(timer);
  }, [text, instant, done]);

  return (
    <p className="tcd-answer">
      {text.slice(0, shown)}
      {shown < text.length && <span className="tcd-caret" />}
      <span className="tcd-untyped" aria-hidden>
        {text.slice(shown)}
      </span>
    </p>
  );
}

export function ToolCallDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "done", "open", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens the second row by itself. "retry" lets the last tool fail, then presses Try again. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const start = state ? undefined : from ? STATES[from] : undefined;
  const first = state ?? start ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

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

  const set = useCallback(
    (index: number, status: Status) => {
      put({ ...now.current, calls: now.current.calls.map((old, at) => (at === index ? status : old)) });
    },
    [put],
  );

  const answer = useCallback(() => put({ ...now.current, answered: true }), [put]);

  const retry = useCallback(() => {
    set(LAST, 'running');
    later(RETRY, () => {
      set(LAST, 'done');
      later(300, answer);
    });
  }, [set, later, answer]);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    const press = (selector: string, index = 0) =>
      stage.current?.querySelectorAll<HTMLButtonElement>(selector)[index]?.click();
    if (start?.answered) {
      // Picked up with every call back and one open: the recording closes it and opens the next.
      const open = CALLS.findIndex((call) => call.id === start.open);
      if (auto === 'open' && open >= 0 && open < LAST) {
        later(1300, () => press('.tc-line', open));
        later(2100, () => press('.tc-line', open + 1));
      }
      return clear;
    }
    const fails = auto === 'retry';
    CALLS.forEach((call, index) => {
      later(LEAD + call.from, () => set(index, 'running'));
      later(LEAD + call.to, () => set(index, fails && index === LAST ? 'failed' : 'done'));
    });
    const end = LEAD + CALLS[LAST].to;
    if (fails) later(end + 1900, () => press('.tc-retry'));
    else later(end + 300, answer);
    if (auto === 'open') later(LEAD + CALLS[1].to + 500, () => press('.tc-line', 1));
    return clear;
  }, [first, start, state, nonce, auto, clear, later, put, set, answer]);

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} ref={stage} className="tcd" data-still={still}>
      <div className="tcd-user">{QUESTION}</div>

      {frame.calls[0] && (
        <div className="tcd-body">
          <div className="tcd-calls">
            {CALLS.map((call, index) => {
              const status = frame.calls[index];
              if (!status) return null;
              return (
                <ToolCall
                  key={call.id}
                  status={status}
                  icon={call.icon}
                  says={call.says}
                  detail={call.detail}
                  reason={call.reason}
                  sent={call.sent}
                  got={call.got}
                  tool={call.tool}
                  took={call.took}
                  defaultOpen={first.open === call.id}
                  onRetry={retry}
                  still={still}
                />
              );
            })}
          </div>
          {frame.answered && <Typed text={ANSWER} instant={Boolean(state) || Boolean(start?.answered)} />}
        </div>
      )}
    </div>
  );
}
