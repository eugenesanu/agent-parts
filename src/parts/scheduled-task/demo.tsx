'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { CalendarIcon } from '@/parts/kit/icons';

import { ScheduledTask, type TaskRun, type TaskState } from './scheduled-task';

import './demo.css';

const QUESTION = 'Every Monday at 9, send me a summary of new invoices.';
const LINE = 'Here’s the task. Nothing runs until you schedule it.';
/** A no-break space keeps the time zone in one piece when the line wraps. */
const WHEN = 'Every Monday at 09:00 (your\u00a0time)';
const REPLY = 'Sure. What should change: the day, the time, or what it can read?';

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** The agent's answer to Edit starts this long after the press. */
const REPLY_AFTER = 500;
/** How long scheduling takes, and a run. */
const SCHEDULING_MS = 600;
const RUNNING_MS = 1800;

/** The films, after the card is whole. "schedule": Schedule. "pause": the switch, then Resume. "run": Run now. */
const SCHEDULE_AT = 1400;
const PAUSE_AT = 1200;
const RESUME_AT = 3400;
const RUN_AT = 1200;

/** The runs to come, before the first Monday, and after it. */
const SOON = ['Mon 2 Mar', 'Mon 9 Mar', 'Mon 16 Mar'];
const LATER = ['Mon 9 Mar', 'Mon 16 Mar', 'Mon 23 Mar'];

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  state: TaskState;
  on: boolean;
  run: TaskRun | null;
  next: string[];
  /** How much of the agent's answer to Edit is out. */
  reply: number;
  /** The facts open under Details, once scheduled. */
  details: boolean;
}

const START: Frame = {
  out: 0,
  card: false,
  state: 'confirm',
  on: true,
  run: null,
  next: SOON,
  reply: 0,
  details: false,
};
const WHOLE: Frame = { ...START, out: LINE.length, card: true };
const LIVE: Frame = { ...WHOLE, state: 'live' };

const STATES: Record<string, Frame> = {
  confirm: WHOLE,
  scheduled: LIVE,
  details: { ...LIVE, details: true },
  ran: { ...LIVE, run: { state: 'ran', when: 'Mon 2 Mar', result: '14 invoices' }, next: LATER },
  paused: { ...LIVE, on: false },
  failed: { ...LIVE, run: { state: 'failed', reason: 'Billing didn’t answer' }, next: LATER },
};

/** What the agent says, typed a few letters at a time, with a caret, and the rest held unseen so lines never rewrap. */
function Said({ text, out }: { text: string; out: number }) {
  const typing = out < text.length;
  return (
    <p className="skd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="skd-caret" />
          <span className="skd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

export function ScheduledTaskDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "confirm", "scheduled", "ran", "paused", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "schedule" schedules it; "pause" pauses it and resumes it; "run" runs it now. For a recording. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  // Pause and run start later on: the task has been scheduled and sits in the chat.
  const first = state ?? (auto === 'pause' || auto === 'run' ? LIVE : alone ? WHOLE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}`;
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

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    // The line is typed, then the card comes under it.
    const typed = first.card || alone;
    const beats = typed ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = typed ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!typed) later(ready, () => put({ ...now.current, card: true }));

    if (auto === 'schedule') later(ready + SCHEDULE_AT, () => press('.sk-key[data-main="true"]'));
    if (auto === 'pause') {
      later(ready + PAUSE_AT, () => press('.sk-toggle'));
      later(ready + RESUME_AT, () => press('.sk-actions .sk-key[data-main="true"]'));
    }
    if (auto === 'run') later(ready + RUN_AT, () => press('.sk-actions .sk-key'));
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, auto, alone, clear, later, put]);

  const reply = () => {
    if (alone || now.current.reply > 0) return;
    const beats = Math.ceil(REPLY.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(REPLY_AFTER + beat * TYPE_MS, () =>
        put({ ...now.current, reply: Math.min(REPLY.length, beat * TYPE_CHARS) }),
      );
    }
  };

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} ref={stage} className="skd" data-alone={alone} data-still={still}>
      {!alone && <div className="skd-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="skd-turn">
        {!alone && frame.out > 0 && <Said text={LINE} out={frame.out} />}
        {frame.card && (
          <ScheduledTask
            title="Monday invoice summary"
            when={WHEN}
            next={frame.next}
            sendsTo="This chat and your email"
            canRead="Billing"
            icon={<CalendarIcon />}
            state={frame.state}
            on={frame.on}
            run={frame.run}
            onSchedule={() => {
              put({ ...now.current, state: 'scheduling' });
              later(SCHEDULING_MS, () => put({ ...now.current, state: 'live' }));
            }}
            onCancel={() => put({ ...now.current, state: 'cancelled' })}
            onToggle={(on) => put({ ...now.current, on })}
            onRunNow={() => {
              put({ ...now.current, run: { state: 'running' } });
              later(RUNNING_MS, () =>
                put({ ...now.current, run: { state: 'ran', when: 'just now', result: '14 invoices' } }),
              );
            }}
            onEdit={reply}
            details={frame.details}
            onDetailsChange={(details) => put({ ...now.current, details })}
            still={still}
          />
        )}
      </div>
      {!alone && frame.reply > 0 && <Said text={REPLY} out={frame.reply} />}
    </div>
  );
}
