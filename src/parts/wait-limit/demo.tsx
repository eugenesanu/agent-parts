'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import {
  CalendarIcon,
  CardsIcon,
  ChartIcon,
  ClipboardCheckIcon,
  MailIcon,
  MoneyIcon,
  PencilIcon,
  RetryIcon,
  WrenchIcon,
} from '@/parts/kit/icons';

import { WaitLimit, type WaitItem, type WaitStep } from './wait-limit';

const TITLE = 'I’m getting the shop ready for Friday.';
const TITLE_DONE = 'The shop is ready for Friday.';

/** The slow one: it loads every page of the shop, and nothing the agent does makes that faster. */
const SLOW = {
  id: 'speed',
  name: 'Page speed',
  runs: '42 pages',
  back: 'Fine',
};
/** The other eight, in the order they come back. What they find is there from the start, so the steps after can name it. */
const CHECKS: {
  id: string;
  name: string;
  runs: string;
  back: string;
  found?: string[];
}[] = [
  { id: 'stock', name: 'Stock', runs: '212 items', back: 'Fine' },
  {
    id: 'prices',
    name: 'Prices',
    runs: '212 prices',
    back: '2 issues',
    found: ['The linen shirt still shows €79, not €59.', 'Gift cards are marked down too.'],
  },
  {
    id: 'codes',
    name: 'Discounts',
    runs: '14 codes',
    back: '1 issue',
    found: ['SPRING20 works twice on one order.'],
  },
  { id: 'delivery', name: 'Delivery costs', runs: '9 countries', back: 'Fine' },
  { id: 'pictures', name: 'Pictures', runs: '640 pictures', back: 'Fine' },
  { id: 'emails', name: 'Order emails', runs: '3 tests', back: 'Fine' },
  { id: 'returns', name: 'Returns', runs: '1 page', back: 'Fine' },
  { id: 'phone', name: 'Phone layout', runs: '12 pages', back: 'Fine' },
];
const FOUND = '3 issues';

interface After {
  id: string;
  icon: ReactNode;
  says: { queued: string; running: string; done: string };
}
const AFTER: After[] = [
  {
    id: 'fix',
    icon: <WrenchIcon />,
    says: {
      queued: 'Fix the issues',
      running: 'Fixing 3 issues',
      done: 'Fixed 3 issues',
    },
  },
  {
    id: 'plan',
    icon: <CalendarIcon />,
    says: {
      queued: 'Schedule the sale',
      running: 'Scheduling the sale',
      done: 'Sale starts Friday at 09:00',
    },
  },
  {
    id: 'tell',
    icon: <MailIcon />,
    says: {
      queued: 'Write you a summary',
      running: 'Writing the summary',
      done: 'Summary is in your inbox',
    },
  },
];
/** A plan long enough to keep its end behind one line. */
const LONG: After[] = [
  AFTER[0]!,
  {
    id: 'again',
    icon: <RetryIcon />,
    says: {
      queued: 'Check those again',
      running: 'Checking those again',
      done: 'Checked those again',
    },
  },
  {
    id: 'banner',
    icon: <PencilIcon />,
    says: {
      queued: 'Write the banner',
      running: 'Writing the banner',
      done: 'Banner written',
    },
  },
  AFTER[1]!,
  {
    id: 'cards',
    icon: <CardsIcon />,
    says: {
      queued: 'Order the sale page',
      running: 'Ordering the sale page',
      done: 'Sale page ordered',
    },
  },
  {
    id: 'budget',
    icon: <MoneyIcon />,
    says: {
      queued: 'Set the ad budget',
      running: 'Setting the ad budget',
      done: 'Ad budget set',
    },
  },
  {
    id: 'watch',
    icon: <ChartIcon />,
    says: {
      queued: 'Watch the first hour',
      running: 'Watching the first hour',
      done: 'First hour watched',
    },
  },
  AFTER[2]!,
];

/** The agent waits nine minutes at most. The demo runs each second as if it were this many. */
const LIMIT = 540;
const SCALE = 30;
const TICK = 100;
/** Where the clock stands when the scene opens, and when each of the last three comes back, in ms. */
const OPENS = 290;
const BACK_EVERY = 1300;
/** How long each step after the wait takes, and a second try of the slow one. */
const STEP_MS = [2600, 1900, 1900];
const RETRY_MS = 3000;
/** A recording: when it presses, from the start, and from a still. */
const PRESS_AT = 4400;
const PRESS_PICKED_UP = 1100;

interface Frame {
  /** Seconds into the wait. */
  elapsed: number;
  /** How many of the eight are back. */
  back: number;
  slow: 'running' | 'done' | 'left';
  /** The slow one was sent again. */
  again: boolean;
  /** Which of the steps after the wait is in hand: 0 is none yet, and one past the last is all done. */
  at: number;
  open?: boolean;
  long?: boolean;
}

const START: Frame = {
  elapsed: OPENS,
  back: 6,
  slow: 'running',
  again: false,
  at: 0,
};
const WAITING: Frame = { ...START, elapsed: 373, back: 8 };
/** One past the last step: all done. */
const doneAt = (frame: Frame) => (frame.long ? LONG : AFTER).length + 1;

const STATES: Record<string, Frame> = {
  waiting: WAITING,
  open: { ...WAITING, open: true },
  left: { ...WAITING, elapsed: LIMIT, slow: 'left', at: 1 },
  back: { ...WAITING, elapsed: 470, slow: 'done', at: 1 },
  done: { ...WAITING, elapsed: LIMIT, slow: 'left', at: AFTER.length + 1 },
  long: { ...WAITING, long: true },
};

function itemsOf(frame: Frame): WaitItem[] {
  return [
    ...CHECKS.map((check, index): WaitItem => {
      const done = index < frame.back;
      return {
        id: check.id,
        name: check.name,
        // The slow one is always the last back: what it is, whatever else is still out is too.
        state: done ? 'done' : frame.slow,
        line: done ? check.back : check.runs,
        found: check.found,
      };
    }),
    {
      id: SLOW.id,
      name: SLOW.name,
      state: frame.slow,
      line: frame.slow === 'done' ? SLOW.back : SLOW.runs,
    },
  ];
}

function stepsOf(frame: Frame): WaitStep[] {
  const items = itemsOf(frame);
  const out = items.filter((item) => item.state === 'running').length;
  const back = items.filter((item) => item.state === 'done').length;
  const wait: WaitStep = {
    id: 'check',
    icon: <ClipboardCheckIcon />,
    text:
      out === 0
        ? back < items.length
          ? `${back} of ${items.length} checks done`
          : `${items.length} checks done`
        : frame.again
          ? out > 1
            ? `Trying ${out} again`
            : 'Trying it again'
          : out > 1
            ? `Running ${items.length} checks`
            : 'Waiting on 1 check',
    state: out > 0 ? 'running' : 'done',
    note: FOUND,
    wait: { items, elapsed: frame.elapsed, limit: LIMIT },
  };
  return [
    wait,
    ...(frame.long ? LONG : AFTER).map(({ id, icon, says }, index): WaitStep => {
      const state = index + 1 < frame.at ? 'done' : index + 1 === frame.at ? 'running' : 'queued';
      return { id, icon, text: says[state], state };
    }),
  ];
}

export function WaitLimitDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "waiting", "open", "left", "back", "done", "long". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" opens what it waits for by itself, "skip" presses Skip. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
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
  const clock = useRef<number>(undefined);
  const tries = useRef(0);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((patch: Partial<Frame>) => {
    now.current = { ...now.current, ...patch };
    setFrame(now.current);
  }, []);
  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  const stop = useCallback(() => window.clearInterval(clock.current), []);

  /** The steps after the wait, one after the other. */
  const walk = useCallback(
    (at: number) => {
      put({ at });
      if (at < doneAt(now.current)) later(STEP_MS[at - 1] ?? 1900, () => walk(at + 1));
    },
    [later, put],
  );
  /** The wait is over: the slow one is back, or the agent goes on without it. */
  const settle = useCallback(
    (slow: 'done' | 'left') => {
      if (now.current.slow !== 'running') return;
      stop();
      put(slow === 'done' ? { slow, back: CHECKS.length } : { slow });
      if (now.current.at === 0) walk(1);
    },
    [put, stop, walk],
  );
  /** Runs the wait's own clock. Once it is up, the agent goes on. */
  const run = useCallback(() => {
    stop();
    const began = performance.now() - (now.current.elapsed / SCALE) * 1000;
    clock.current = window.setInterval(() => {
      const elapsed = Math.min(LIMIT, ((performance.now() - began) / 1000) * SCALE);
      put({ elapsed });
      if (elapsed >= LIMIT) settle('left');
    }, TICK);
  }, [put, settle, stop]);
  /** The slow one is sent again, and comes back this time. The steps after it go on meanwhile. */
  const retry = useCallback(() => {
    put({ slow: 'running', again: true, elapsed: 0 });
    run();
    // Skipped and tried once more, only the last try brings it back.
    const mine = ++tries.current;
    later(RETRY_MS, () => {
      if (tries.current === mine) settle('done');
    });
  }, [later, put, run, settle]);

  useEffect(() => {
    const clear = () => {
      stop();
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current = [];
    };
    clear();
    now.current = first;
    setFrame(first);
    // A state picked on the stage holds its clock, and its keys work.
    if (state) return clear;
    run();
    for (let back = first.back + 1; back <= CHECKS.length; back++)
      later((back - first.back) * BACK_EVERY, () => {
        // Once the wait is over, or sent again, nothing comes back on the old clock.
        if (now.current.slow === 'running' && !now.current.again) put({ back });
      });
    const press = (selector: string) => stage.current?.querySelector<HTMLElement>(selector)?.click();
    const at = from ? PRESS_PICKED_UP : PRESS_AT;
    if (auto === 'skip') later(at, () => press('.wl-key'));
    if (auto === 'open' && !first.open) {
      later(at, () => press('.wl-line'));
      later(at + 1400, () => press('button.wl-item-row'));
    }
    return clear;
  }, [first, state, from, nonce, auto, later, put, run, stop]);

  return (
    <div ref={stage} style={{ display: 'contents' }}>
      <WaitLimit
        key={shot}
        title={frame.at >= doneAt(frame) && frame.slow !== 'running' ? TITLE_DONE : TITLE}
        steps={stepsOf(frame)}
        onSkip={() => settle('left')}
        onRetry={retry}
        defaultOpen={Boolean(first.open)}
        still={Boolean(state) && frozen}
      />
    </div>
  );
}
