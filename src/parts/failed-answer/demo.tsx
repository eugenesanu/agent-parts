'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { PromptBox } from '../prompt-box/prompt-box';
import { FailedAnswer, type FailReason, type FailedAnswerStatus } from './failed-answer';

import './demo.css';

const QUESTION = 'Can you sum up the Halden Freight contract before my call?';
const ANSWER = `It runs for two years from 1 March, and either side can end it with 90 days’ notice. Rates are fixed for the first year, then rise with fuel costs, capped at 4% a year.

One thing to raise on the call: storage fees have no upper limit once a shipment waits more than a week.`;
/** What Try again writes: a fresh answer to the same question. */
const AGAIN = `In short: two years from 1 March, with 90 days’ notice on either side. Rates stay fixed for the first year, then follow fuel costs, up to 4% a year.

Worth raising on the call: nothing caps storage fees once a shipment waits more than a week.`;
/** What the demo says to anything typed into the box. */
const REPLY = `This page only shows how an answer that stops early is kept, so I can’t answer that for real.

Press Replay to watch the connection drop and come back.`;

/** Where each way of stopping cuts the answer. None of them adds a full stop. */
const DROP = ANSWER.indexOf(' fuel costs');
const LIMIT_AT = ANSWER.indexOf(', capped');
const STOP_AT = ANSWER.indexOf(' for the first year');

/** How the network delivers: in uneven pieces. Sizes in characters, waits in ms. */
const SIZES = [9, 14, 6, 18, 11, 7, 16, 12];
const WAITS = [120, 90, 180, 110, 70, 150, 100, 130];
/** The question stands alone for a moment before the answer starts. */
const LEAD = 600;
/** Seconds it counts down before it tries again by itself. */
const COUNT_FROM = 4;
/** The line is out a moment after the cut, once the last words are typed: the first second counts from then. */
const LINE_LAG = 300;
const RECONNECT_MS = 1300;
/** A state picked on the stage: the connection comes back after this long. */
const OFFLINE_MS = 2600;

interface Version {
  source: string;
  /** How many characters of it have arrived. */
  arrived: number;
  status: FailedAnswerStatus;
  reason?: FailReason;
}

interface Frame {
  question: string;
  versions: Version[];
  /** Which version is shown, from 1. */
  at: number;
  retryIn: number;
  offline: boolean;
  /** How many pieces have arrived, for the uneven pace. */
  pieces: number;
}

const answer = (version: Partial<Version>): Version => ({
  source: ANSWER,
  arrived: 0,
  status: 'streaming',
  ...version,
});
const frameOf = (version: Partial<Version>, extra: Partial<Frame> = {}): Frame => ({
  question: QUESTION,
  versions: [answer(version)],
  at: 1,
  retryIn: 0,
  offline: false,
  pieces: 0,
  ...extra,
});

const START = frameOf({});

const STATES: Record<string, Frame> = {
  lost: frameOf({ arrived: DROP, status: 'cut', reason: 'lost' }, { retryIn: COUNT_FROM }),
  offline: frameOf({ arrived: DROP, status: 'cut', reason: 'lost' }, { offline: true }),
  reconnecting: frameOf({ arrived: DROP, status: 'reconnecting', reason: 'lost' }),
  limit: frameOf({ arrived: LIMIT_AT, status: 'cut', reason: 'limit' }),
  stopped: frameOf({ arrived: STOP_AT, status: 'cut', reason: 'stopped' }),
  recovered: frameOf({ arrived: ANSWER.length, status: 'done' }),
};

const latest = (frame: Frame) => frame.versions[frame.versions.length - 1];
/** The frame with its newest version changed. */
const patch = (frame: Frame, change: Partial<Version>): Frame => ({
  ...frame,
  versions: [...frame.versions.slice(0, -1), { ...latest(frame), ...change }],
});

export function FailedAnswerDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "lost", "offline", "reconnecting", "limit", "stopped", "recovered". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "retry" drops the connection and comes back by itself; "stop" presses Stop mid-answer, then Continue. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const start = from ? STATES[from] : undefined;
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
  /** Where the answer will be cut, and why, once that much has arrived. */
  const cut = useRef<{ source: string; at: number; reason: FailReason } | null>(null);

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

  const press = useCallback((selector: string, words?: string) => {
    const keys = [...(stage.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
    (words ? keys.find((key) => key.textContent === words) : keys[0])?.click();
  }, []);

  /** Waits like a network would, then lets the next piece arrive, and so on to the end or to a planned cut. */
  const pump = useCallback(() => {
    const frame = now.current;
    const version = latest(frame);
    if (version.status !== 'streaming') return;
    if (version.arrived >= version.source.length) {
      put(patch(frame, { status: 'done' }));
      return;
    }
    later(WAITS[frame.pieces % WAITS.length], () => {
      const current = now.current;
      const live = latest(current);
      if (live.status !== 'streaming') return;
      const next = Math.min(live.source.length, live.arrived + SIZES[current.pieces % SIZES.length]);
      const plan = cut.current;
      const moved = { ...current, pieces: current.pieces + 1 };
      if (plan && plan.source === live.source && live.arrived < plan.at && next >= plan.at) {
        cut.current = null;
        put(patch(moved, { arrived: plan.at, status: 'cut', reason: plan.reason }));
        if (plan.reason === 'lost') count.current(COUNT_FROM);
        return;
      }
      put(patch(moved, { arrived: next }));
      again.current();
    });
  }, [later, put]);
  const again = useRef(pump);
  useEffect(() => {
    again.current = pump;
  }, [pump]);

  /** Tries again: a moment of reconnecting, then the answer carries on from the last character that arrived. */
  const reconnect = useCallback(() => {
    clear();
    put(patch({ ...now.current, offline: false }, { status: 'reconnecting' }));
    later(RECONNECT_MS, () => {
      if (latest(now.current).status !== 'reconnecting') return;
      put(patch(now.current, { status: 'streaming', reason: undefined }));
      pump();
    });
  }, [clear, later, put, pump]);

  /** Counts down by whole seconds and tries again at nought. Each second is planned from the start. */
  const countDown = useCallback(
    (from: number) => {
      put({ ...now.current, retryIn: from });
      for (let second = 1; second <= from; second += 1) {
        later(LINE_LAG + second * 1000, () => {
          const current = now.current;
          const version = latest(current);
          if (version.status !== 'cut' || version.reason !== 'lost' || current.offline) return;
          if (second === from) reconnect();
          else put({ ...current, retryIn: from - second });
        });
      }
    },
    [later, put, reconnect],
  );
  const count = useRef(countDown);
  useEffect(() => {
    count.current = countDown;
  }, [countDown]);

  const stop = useCallback(() => {
    const frame = now.current;
    const version = latest(frame);
    if (version.status === 'done' || (version.status === 'cut' && version.reason !== 'lost')) return;
    clear();
    cut.current = null;
    put(patch({ ...frame, at: frame.versions.length, offline: false }, { status: 'cut', reason: 'stopped' }));
  }, [clear, put]);

  const resume = useCallback(() => {
    put(patch(now.current, { status: 'streaming', reason: undefined }));
    pump();
  }, [put, pump]);

  /** A fresh answer as a new version. The stopped one stays, a step back. */
  const tryAgain = useCallback(() => {
    const frame = now.current;
    const source = frame.versions.length % 2 === 1 ? AGAIN : ANSWER;
    put({ ...frame, versions: [...frame.versions, answer({ source })], at: frame.versions.length + 1 });
    later(LEAD / 2, pump);
  }, [later, put, pump]);

  /** Anything typed into the box gets the same honest reply. */
  const send = useCallback(
    (text: string) => {
      clear();
      cut.current = null;
      put({ ...START, question: text, versions: [answer({ source: REPLY })] });
      later(LEAD, pump);
    },
    [clear, later, put, pump],
  );

  // The page's own connection: offline, it waits; back online, it tries again at once.
  useEffect(() => {
    const down = () => {
      const version = latest(now.current);
      if (version.status !== 'cut' || version.reason !== 'lost') return;
      clear();
      put({ ...now.current, offline: true });
    };
    const up = () => {
      const version = latest(now.current);
      if (version.status === 'cut' && version.reason === 'lost' && now.current.offline) reconnect();
    };
    window.addEventListener('offline', down);
    window.addEventListener('online', up);
    return () => {
      window.removeEventListener('offline', down);
      window.removeEventListener('online', up);
    };
  }, [clear, put, reconnect]);

  useEffect(() => {
    clear();
    cut.current = null;
    put(first);
    // A state picked on the stage, or the one a card showed, stays alive: the countdown runs, the connection comes back.
    const alive = state ? view : start && from;
    if (alive) {
      if (state && frozen) return clear;
      if (alive === 'lost') countDown(COUNT_FROM);
      if (alive === 'offline') later(OFFLINE_MS, reconnect);
      if (alive === 'reconnecting') {
        later(RECONNECT_MS, () => {
          put(patch(now.current, { status: 'streaming', reason: undefined }));
          pump();
        });
      }
      return clear;
    }
    if (auto === 'stop') {
      // Stop clears what was planned, so the press on Continue is planned after it.
      later(LEAD + 1900, () => {
        press('.pb-send[data-kind="stop"]');
        later(2200, () => press('.fa-key', 'Continue'));
      });
    } else {
      cut.current = { source: ANSWER, at: DROP, reason: 'lost' };
    }
    later(LEAD, pump);
    return clear;
  }, [first, state, start, from, view, nonce, auto, frozen, clear, later, put, pump, press, countDown, reconnect]);

  const still = Boolean(state) && frozen;
  const shown = frame.versions[frame.at - 1] ?? latest(frame);
  const newest = frame.at === frame.versions.length;
  const live = latest(frame);
  const running =
    live.status === 'streaming' || live.status === 'reconnecting' || (live.status === 'cut' && live.reason === 'lost');

  return (
    <div key={shot} ref={stage} className="fad" data-still={still}>
      <div className="fad-thread">
        <div className="fad-user">{frame.question}</div>
        <FailedAnswer
          text={shown.source.slice(0, shown.arrived)}
          status={shown.status}
          reason={shown.reason}
          retryIn={frame.retryIn}
          offline={frame.offline}
          resetsAt="18:00"
          onRetry={newest ? reconnect : undefined}
          onContinue={newest ? resume : undefined}
          onTryAgain={newest ? tryAgain : undefined}
          onCopy={newest ? (text) => navigator.clipboard?.writeText(text).catch(() => {}) : undefined}
          version={frame.at}
          versions={frame.versions.length}
          onVersion={(at) => put({ ...now.current, at })}
          still={still}
        />
      </div>

      <div className="fad-box">
        {/* One round key: Stop while an answer or its retry is pending, Send once nothing is. */}
        <PromptBox running={running} stopStyle="replace" onSend={send} onStop={stop} still={still} />
      </div>
    </div>
  );
}
