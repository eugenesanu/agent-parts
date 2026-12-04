'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { PickTime, type PickDay, type PickState } from './pick-time';

import './demo.css';

const QUESTION = 'Find 30 minutes with Dana this week to go over the Q3 numbers.';
const LINE = 'Here’s when you and Dana are both free. Pick one and I’ll send the invites.';

const day = (id: string, weekday: string, date: string, full: string, slots: string[], today = false): PickDay => ({
  id,
  weekday,
  date,
  full,
  slots,
  today,
});

const WEEKS: PickDay[][] = [
  [
    day('mon9', 'Mon', '9', 'Monday 9 March', ['15:30', '16:30'], true),
    day('tue10', 'Tue', '10', 'Tuesday 10 March', ['09:30', '11:00', '14:00', '15:30', '17:00']),
    day('wed11', 'Wed', '11', 'Wednesday 11 March', []),
    day('thu12', 'Thu', '12', 'Thursday 12 March', ['10:00', '13:30']),
    day('fri13', 'Fri', '13', 'Friday 13 March', ['09:00', '11:30', '14:30']),
  ],
  [
    day('mon16', 'Mon', '16', 'Monday 16 March', ['09:30', '10:30', '14:00']),
    day('tue17', 'Tue', '17', 'Tuesday 17 March', ['11:00', '15:00']),
    day('wed18', 'Wed', '18', 'Wednesday 18 March', ['09:00', '13:00', '16:00']),
    day('thu19', 'Thu', '19', 'Thursday 19 March', []),
    day('fri20', 'Fri', '20', 'Friday 20 March', ['10:00', '12:00']),
  ],
];

/** "Tue 10 Mar, 11:00 – 11:30": the app writes this; the demo works it out from the day and the time. */
function whenOf(id: string, slot: string) {
  const found = WEEKS.flat().find((item) => item.id === id);
  const [hours, minutes] = slot.split(':').map(Number);
  const end = hours * 60 + minutes + 30;
  const pad = (value: number) => String(value).padStart(2, '0');
  const short = found ? `${found.full.slice(0, 3)} ${found.date} ${found.full.split(' ')[2].slice(0, 3)}` : '';
  return `${short}, ${slot} – ${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
}

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** How long booking takes before the answer comes back. */
const BOOKING_MS = 1300;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  week: number;
  day: string;
  slot: string | null;
  state: PickState;
  /** A time that was taken by someone else, and so gone from its day. */
  taken: string | null;
}

const START: Frame = { out: 0, card: false, week: 0, day: 'mon9', slot: null, state: 'choosing', taken: null };
const WHOLE: Frame = { ...START, out: LINE.length, card: true };

const STATES: Record<string, Frame> = {
  slots: { ...WHOLE, day: 'tue10' },
  picked: { ...WHOLE, day: 'tue10', slot: '11:00' },
  booked: { ...WHOLE, day: 'tue10', slot: '11:00', state: 'booked' },
  taken: { ...WHOLE, day: 'tue10', taken: '11:00' },
};

/** The film, after the card is whole: the person opens Tuesday, picks 11:00, and presses Book. */
const OPEN_DAY_AT = 1100;
const PICK_AT = 2000;
const BOOK_AT = 3100;
/** Book, when the film starts with the time already picked. */
const BOOK_PICKED_AT = 1300;

export function PickTimeDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "slots", "picked", "booked", "taken". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "book" picks a time and books it; "taken" does the same, but the time goes to someone else first. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  // The card alone books from the time already picked, as its still shows it, so nothing jumps when it starts to play.
  const picked = alone && auto === 'book';
  const first = state ?? (picked ? STATES.picked : alone ? WHOLE : START);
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
    const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = alone ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!alone) later(ready, () => put({ ...now.current, card: true }));

    if (auto === 'book' || auto === 'taken') {
      if (!picked) {
        later(ready + OPEN_DAY_AT, () => press('.pt-day:nth-child(2)'));
        later(ready + PICK_AT, () => press('.pt-slot:nth-child(2)'));
      }
      later(ready + (picked ? BOOK_PICKED_AT : BOOK_AT), () => press('.pt-key[data-main="true"]'));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, auto, alone, picked, clear, later, put]);

  // A taken time is gone from its day; the rest stay.
  const weeks = useMemo(
    () =>
      frame.taken
        ? WEEKS.map((week) =>
            week.map((item) =>
              item.id === frame.day ? { ...item, slots: item.slots.filter((time) => time !== frame.taken) } : item,
            ),
          )
        : WEEKS,
    [frame.taken, frame.day],
  );

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;
  const booked = frame.slot ? frame.slot : '11:00';

  return (
    <div key={shot} ref={stage} className="ptd" data-alone={alone} data-still={still}>
      {!alone && <div className="ptd-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="ptd-turn">
        {!alone && frame.out > 0 && (
          <p className="ptd-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="ptd-caret" />
                <span className="ptd-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <PickTime
            title="30 min with Dana Whitlock"
            zone="your time, UTC+1"
            weeks={weeks}
            week={frame.week}
            onWeek={(week) => {
              const open = WEEKS[week]?.find((item) => item.slots.length > 0);
              put({ ...now.current, week, day: open?.id ?? now.current.day, slot: null, taken: null });
            }}
            day={frame.day}
            onDay={(id) => put({ ...now.current, day: id, slot: null, taken: null })}
            slot={frame.slot}
            onSlot={(slot) => put({ ...now.current, slot, taken: slot ? null : now.current.taken })}
            state={frame.state}
            taken={frame.taken}
            event={{ when: whenOf(frame.day, booked), with: 'You and Dana Whitlock', where: 'meet.okapi.example/q3' }}
            onBook={() => {
              put({ ...now.current, state: 'booking' });
              // In the "taken" film the time goes to someone else just before it can be booked.
              later(BOOKING_MS, () =>
                put(
                  auto === 'taken'
                    ? { ...now.current, state: 'choosing', taken: now.current.slot, slot: null }
                    : { ...now.current, state: 'booked' },
                ),
              );
            }}
            onChange={() => put({ ...now.current, state: 'choosing' })}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
