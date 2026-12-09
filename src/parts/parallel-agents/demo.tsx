'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ParallelAgents, type LeftOut, type ParallelState, type Worker } from './parallel-agents';

const QUESTION = 'Halden Freight’s safety certificate ran out in March. Count them anyway?';
const CHOICES = [
  { id: 'leave', label: 'Leave them out' },
  { id: 'count', label: 'Count them' },
];

const PRICES: Worker = { id: 'prices', name: 'Prices', state: 'running', line: 'Reading 3 price lists' };
const DELIVERY: Worker = { id: 'delivery', name: 'Delivery times', state: 'running', line: 'Checking 12 routes' };
const PAPERS: Worker = {
  id: 'papers',
  name: 'Certificates',
  state: 'running',
  line: 'Checking safety papers',
  question: QUESTION,
  choices: CHOICES,
};
const REVIEWS: Worker = { id: 'reviews', name: 'Reviews', state: 'running', line: 'Reading 142 reviews' };

/** What each agent brings back. */
const BACK: Record<string, string> = {
  prices: 'Lowest quote €18,400',
  delivery: '9 to 14 days',
  reviews: '4.3 of 5 on average',
};
const PAPERS_BACK = { count: '3 checked, 1 out of date', leave: '2 of 2 in order' };
/** Who "Leave them out" leaves out. It waits under the card, where it can be brought back. */
const HALDEN: LeftOut = { id: 'halden', name: 'Halden Freight', reason: 'Safety certificate ran out in March' };

/** When each thing happens, from the start. One agent asks early; the others never wait for it. */
const ASK_AT = 1500;
const REVIEWS_AT = 2500;
const PRICES_AT = 3900;
const DELIVERY_AT = 5100;
/** A recording: when the question is answered, how long that agent then takes, and how long the merge takes. */
const ANSWER_AT = 3200;
const AFTER_ANSWER = 1500;
const MERGE = 1400;
/** Where the clock stands in the "stuck" still, and when a film that starts there answers. */
const STUCK_AT = 2500;
const ANSWER_STUCK_AT = 1200;

interface Frame {
  state: ParallelState;
  workers: Worker[];
  /** Which way the question was answered: it decides how many suppliers are left. */
  answer: 'count' | 'leave';
  /** What the answer left out of the job. */
  left: LeftOut[];
  /** A still with what each agent brought open, or with the strip under the card open. */
  summaryOpen?: boolean;
  leftOpen?: boolean;
}

const done = (worker: Worker, line: string): Worker => ({ ...worker, state: 'done', line });

const START: Frame = { state: 'running', workers: [PRICES, DELIVERY, PAPERS, REVIEWS], answer: 'count', left: [] };
const ASKING: Worker = { ...PAPERS, state: 'asking' };
/** The route data did not come back: the person sends it again or goes on without it. */
const TIMED_OUT: Worker = { ...DELIVERY, state: 'failed', line: 'Route data timed out' };
const ALL_BACK = [
  done(PRICES, BACK.prices),
  done(DELIVERY, BACK.delivery),
  done(PAPERS, PAPERS_BACK.count),
  done(REVIEWS, BACK.reviews),
];

const STATES: Record<string, Frame> = {
  running: START,
  stuck: { ...START, workers: [PRICES, DELIVERY, ASKING, done(REVIEWS, BACK.reviews)] },
  held: {
    ...START,
    workers: [done(PRICES, BACK.prices), done(DELIVERY, BACK.delivery), ASKING, done(REVIEWS, BACK.reviews)],
  },
  failed: {
    ...START,
    workers: [done(PRICES, BACK.prices), TIMED_OUT, done(PAPERS, PAPERS_BACK.count), done(REVIEWS, BACK.reviews)],
  },
  merging: { ...START, state: 'merging', workers: ALL_BACK },
  done: { ...START, state: 'done', workers: ALL_BACK },
  summary: { ...START, state: 'done', workers: ALL_BACK, summaryOpen: true },
  skipped: {
    ...START,
    state: 'done',
    workers: ALL_BACK.map((worker) =>
      worker.id === 'delivery' ? { ...DELIVERY, state: 'skipped', line: undefined } : worker,
    ),
    summaryOpen: true,
  },
  leftout: {
    state: 'done',
    workers: ALL_BACK.map((worker) => (worker.id === 'papers' ? done(PAPERS, PAPERS_BACK.leave) : worker)),
    answer: 'leave',
    left: [HALDEN],
    leftOpen: true,
  },
};

export function ParallelAgentsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "stuck", "held", "failed", "merging", "done", "summary", "skipped", "leftout". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "answer" answers the stuck agent by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const stuck = from === 'stuck';
  const first = state ?? (stuck ? STATES.stuck : START);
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

  /** The merge ends, unless something was brought back meanwhile and an agent is out again. */
  const merged = useCallback(() => {
    if (now.current.state === 'merging') put({ ...now.current, state: 'done' });
  }, [put]);

  /** Changes one agent, and once the last one is back, merges. */
  const change = useCallback(
    (id: string, patch: Partial<Worker>, answer?: Frame['answer'], left?: LeftOut[]) => {
      const frame = now.current;
      if (frame.state !== 'running') return;
      const workers = frame.workers.map((worker) => (worker.id === id ? { ...worker, ...patch } : worker));
      const allBack = workers.every((worker) => worker.state === 'done' || worker.state === 'skipped');
      put({
        state: allBack ? 'merging' : 'running',
        workers,
        answer: answer ?? frame.answer,
        left: left ?? frame.left,
      });
      if (allBack) later(MERGE, merged);
    },
    [later, put, merged],
  );

  const answer = useCallback(
    (workerId: string, choiceId: string) => {
      const worker = now.current.workers.find((other) => other.id === workerId);
      if (worker?.state !== 'asking') return;
      const way = choiceId === 'leave' ? 'leave' : 'count';
      change(
        workerId,
        { state: 'running', line: way === 'leave' ? 'Checking the other 2' : 'Checking all 3' },
        way,
        way === 'leave' ? [HALDEN] : [],
      );
      // Reads the answer when it lands: it may have been taken back meanwhile.
      later(AFTER_ANSWER, () => change(workerId, { state: 'done', line: PAPERS_BACK[now.current.answer] }));
    },
    [change, later],
  );

  /** Sent again: the agent starts over and comes back this time. */
  const retry = useCallback(
    (workerId: string) => {
      if (now.current.workers.find((other) => other.id === workerId)?.state !== 'failed') return;
      change(workerId, { state: 'running', line: DELIVERY.line });
      later(AFTER_ANSWER, () => change(workerId, { state: 'done', line: BACK[workerId] }));
    },
    [change, later],
  );

  /** Skipped: the job goes on without that agent. */
  const skip = useCallback(
    (workerId: string) => {
      if (now.current.workers.find((other) => other.id === workerId)?.state !== 'failed') return;
      change(workerId, { state: 'skipped', line: undefined });
    },
    [change],
  );

  /** Brought back: the job is open again, and the agent that asked checks the one it had left out. */
  const bringBack = useCallback(() => {
    const frame = now.current;
    if (frame.left.length === 0) return;
    const workers = frame.workers.map((worker) =>
      worker.id === 'papers' ? { ...worker, state: 'running' as const, line: 'Checking all 3' } : worker,
    );
    put({ state: 'running', workers, answer: 'count', left: [] });
    later(AFTER_ANSWER, () => change('papers', { state: 'done', line: PAPERS_BACK.count }));
  }, [change, later, put]);

  useEffect(() => {
    clear();
    put(first);
    if (state) {
      // A state picked on the stage is alive: the agents that still run in it come back, so its question can be answered.
      if (frozen) return clear;
      state.workers
        .filter((worker) => worker.state === 'running')
        .forEach((worker, index) =>
          later(1400 + index * 1200, () =>
            change(worker.id, worker.id === 'papers' ? { state: 'asking' } : { state: 'done', line: BACK[worker.id] }),
          ),
        );
      if (state.state === 'merging') later(MERGE, merged);
      return clear;
    }
    // A film that starts stuck is already past the question and the reviews; it answers a little sooner.
    const skipped = stuck ? STUCK_AT : 0;
    if (!stuck) {
      later(ASK_AT, () => change('papers', { state: 'asking' }));
      later(REVIEWS_AT, () => change('reviews', { state: 'done', line: BACK.reviews }));
    }
    later(PRICES_AT - skipped, () => change('prices', { state: 'done', line: BACK.prices }));
    later(DELIVERY_AT - skipped, () => change('delivery', { state: 'done', line: BACK.delivery }));
    if (auto === 'answer') later(stuck ? ANSWER_STUCK_AT : ANSWER_AT, () => answer('papers', 'count'));
    return clear;
  }, [first, state, stuck, nonce, auto, frozen, clear, later, put, change, answer, merged]);

  const kept = frame.answer === 'leave' ? 2 : 3;
  const skipped = frame.workers.some((worker) => worker.state === 'skipped');

  return (
    <ParallelAgents
      key={shot}
      title="Supplier shortlist"
      lead="Lead agent split the brief in 4"
      workers={frame.workers}
      state={frame.state}
      merging={`Merging ${skipped ? 3 : 4} results`}
      outcome={`Shortlist of ${kept} suppliers ready${skipped ? ', without delivery times' : ''}`}
      onAnswer={answer}
      onRetry={retry}
      onSkip={skip}
      leftOut={frame.left}
      onBringBack={bringBack}
      defaultSummaryOpen={state?.summaryOpen}
      defaultLeftOutOpen={state?.leftOpen}
      still={Boolean(state) && frozen}
    />
  );
}
