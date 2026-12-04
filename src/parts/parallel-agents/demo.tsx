'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ParallelAgents, type ParallelState, type Worker } from './parallel-agents';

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
}

const done = (worker: Worker, line: string): Worker => ({ ...worker, state: 'done', line });

const START: Frame = { state: 'running', workers: [PRICES, DELIVERY, PAPERS, REVIEWS], answer: 'count' };
const ASKING: Worker = { ...PAPERS, state: 'asking' };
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
  merging: { ...START, state: 'merging', workers: ALL_BACK },
  done: { ...START, state: 'done', workers: ALL_BACK },
};

export function ParallelAgentsDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "running", "stuck", "held", "merging", "done". */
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

  /** Changes one agent, and once the last one is back, merges. */
  const change = useCallback(
    (id: string, patch: Partial<Worker>, answer?: Frame['answer']) => {
      const frame = now.current;
      if (frame.state !== 'running') return;
      const workers = frame.workers.map((worker) => (worker.id === id ? { ...worker, ...patch } : worker));
      const allBack = workers.every((worker) => worker.state === 'done');
      put({ state: allBack ? 'merging' : 'running', workers, answer: answer ?? frame.answer });
      if (allBack) later(MERGE, () => put({ ...now.current, state: 'done' }));
    },
    [later, put],
  );

  const answer = useCallback(
    (workerId: string, choiceId: string) => {
      const worker = now.current.workers.find((other) => other.id === workerId);
      if (worker?.state !== 'asking') return;
      const way = choiceId === 'leave' ? 'leave' : 'count';
      change(workerId, { state: 'running', line: way === 'leave' ? 'Checking the other 2' : 'Checking all 3' }, way);
      later(AFTER_ANSWER, () => change(workerId, { state: 'done', line: PAPERS_BACK[way] }));
    },
    [change, later],
  );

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
      if (state.state === 'merging') later(MERGE, () => put({ ...now.current, state: 'done' }));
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
  }, [first, state, stuck, nonce, auto, frozen, clear, later, put, change, answer]);

  const kept = frame.answer === 'leave' ? 2 : 3;

  return (
    <ParallelAgents
      key={shot}
      title="Supplier shortlist"
      lead="Lead agent split the brief in 4"
      workers={frame.workers}
      state={frame.state}
      merging="Merging 4 results"
      outcome={`Shortlist of ${kept} suppliers ready`}
      onAnswer={answer}
      still={Boolean(state) && frozen}
    />
  );
}
