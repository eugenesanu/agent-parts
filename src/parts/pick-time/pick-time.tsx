'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

import { Button, CornerGlow, holdOnce, IconButton, Option, Pill, ToolRow, usePress } from '@/parts/kit/ui';

import './pick-time.css';

export interface PickDay {
  id: string;
  /** "Tue". Today's reads `words.today` instead. */
  weekday: string;
  /** "10". */
  date: string;
  /** "Tuesday 10 March", for a screen reader. */
  full: string;
  /** The free times that suit everyone, as the app writes them: "11:00". */
  slots: string[];
  today?: boolean;
}

export interface PickEvent {
  /** "Tue 10 Mar, 11:00 – 11:30". */
  when: string;
  /** "You and Dana Whitlock". */
  with: string;
  /** Where the call happens: "meet.okapi.example/q3-numbers". */
  where: string;
}

/** Choosing a time, the booking under way, or booked. */
export type PickState = 'choosing' | 'booking' | 'booked';

export interface PickTimeProps {
  /** What is being booked: "30 min with Dana Whitlock". */
  title: string;
  /** The time zone every time is in, always on screen: "your time, UTC+1". */
  zone: string;
  /** The days offered, one week of them per entry. */
  weeks: PickDay[][];
  /** The week on show. */
  week: number;
  onWeek?: (week: number) => void;
  /** The day whose times are shown. */
  day: string;
  onDay?: (day: string) => void;
  /** The time picked on that day, or null. */
  slot: string | null;
  /** Called with the time picked, or with null when the pick is pressed again. */
  onSlot?: (slot: string | null) => void;
  state: PickState;
  /** A time someone else took while the person was choosing: said in one red line until the next pick. */
  taken?: string | null;
  /** The booked meeting, shown once `state` is booked. */
  event?: PickEvent;
  /** Called once with the day and the time. Return the request and Book takes no second press until it has settled. */
  onBook?: (day: string, slot: string) => void | Promise<unknown>;
  onChange?: () => void;
  onAddToCalendar?: () => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const plural = (count: number) => `${count} ${count === 1 ? 'time' : 'times'}`;
const weekdayOf = (day: PickDay) => day.full.split(' ')[0];

const WORDS = {
  free: 'Times you’re both free',
  sent: 'Invites sent',
  booked: 'Booked',
  today: 'Today',
  earlier: 'Earlier days',
  later: 'Later days',
  noEarlier: 'No earlier days',
  noLater: 'No later days',
  book: 'Book',
  bookAt: (slot: string) => `Book ${slot}`,
  booking: 'Booking…',
  unpick: 'Press again to unpick',
  missing: 'Pick a time first',
  nothing: (day: PickDay) => `Nothing suits you both on ${weekdayOf(day)}`,
  taken: (slot: string) => `${slot} was just taken. The other times are still free.`,
  change: 'Change',
  addToCalendar: 'Add to calendar',
  when: 'When',
  with: 'With',
  where: 'Where',
  days: 'Days',
  dayLabel: (day: PickDay) =>
    day.slots.length === 0 ? `${day.full}, nothing free` : `${day.full}, ${plural(day.slots.length)} free`,
  slotsLabel: (day: PickDay) => `Free times on ${day.full}`,
  /** Read once on each change. */
  saidDay: (day: PickDay) =>
    day.slots.length === 0 ? `${day.full}: nothing suits you both.` : `${day.full}: ${plural(day.slots.length)} free.`,
  saidPicked: (slot: string) => `${slot} picked. Press Book to book it.`,
  saidBooking: (slot: string) => `Booking ${slot}.`,
  saidBooked: (event: PickEvent) => `Booked ${event.when}, with ${event.with}. Invites sent.`,
  saidTaken: (slot: string) => `${slot} was just taken. Pick another time.`,
};

/** How many times fit a row: four on a wide card, three on a narrow one (the CSS switches between the two). */
const WIDE_COLUMNS = 4;
const NARROW_COLUMNS = 3;
/** A taken time fades out in this long; then the others slide over to their new places. */
const LEAVE_MS = 140;
const SLIDE = { duration: 440, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };

/** Where each time stands now, by its time. */
function placesOf(box: HTMLElement | null) {
  const places = new Map<string, DOMRect>();
  box?.querySelectorAll<HTMLElement>('[data-time]').forEach((element) => {
    places.set(element.dataset.time ?? '', element.getBoundingClientRect());
  });
  return places;
}

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A time someone else just took, fading where it stood. Not a key: nothing can press it. */
function Ghost({ time }: { time: string | null }) {
  return (
    <span className="kit-option pt-slot" data-leaving="true" aria-hidden>
      {time}
      <svg className="kit-option-check" viewBox="0 0 24 24">
        <path d="M4 12l5 5L20 6" pathLength={1} />
      </svg>
    </span>
  );
}

export function PickTime({
  title,
  zone,
  weeks,
  week,
  onWeek,
  day,
  onDay,
  slot,
  onSlot,
  state,
  taken = null,
  event,
  onBook,
  onChange,
  onAddToCalendar,
  still = false,
  words: ownWords,
}: PickTimeProps) {
  const words = { ...WORDS, ...ownWords };
  const shown = weeks[week] ?? [];
  const chosen = weeks.flat().find((item) => item.id === day);
  const at = shown.findIndex((item) => item.id === day);
  const booked = state === 'booked' && Boolean(event);
  const busy = state === 'booking';
  const [missing, setMissing] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const slotsBox = useRef<HTMLDivElement>(null);

  // A time someone else took fades where it stood before the others close up over its place.
  const [seenTaken, setSeenTaken] = useState(taken);
  const [gone, setGone] = useState<{ day: string; time: string } | null>(null);
  if (taken !== seenTaken) {
    setSeenTaken(taken);
    setGone(taken && !still ? { day, time: taken } : null);
  }
  const times = chosen?.slots ?? [];
  const ghost = gone && gone.day === day && !times.includes(gone.time) ? gone.time : null;
  const ghostAt = ghost ? times.filter((time) => time < ghost).length : -1;
  const count = times.length + (ghost ? 1 : 0);

  // The times keep the room the busiest day needs, so another day never moves Book. It never shrinks: not for another
  // week, and not when a time is taken.
  const busiest = Math.max(1, ...weeks.flat().map((item) => item.slots.length));
  const [most, setMost] = useState(busiest);
  if (busiest > most) setMost(busiest);
  const room = {
    '--pt-rows': Math.ceil(most / WIDE_COLUMNS),
    '--pt-rows-narrow': Math.ceil(most / NARROW_COLUMNS),
    '--pt-at': Math.max(0, at),
    '--pt-count': Math.max(1, shown.length),
  } as CSSProperties;

  // The ghost leaves, then the times after it slide over to their new places. With less motion wanted, it is gone
  // before it is painted, and nothing slides.
  const before = useRef<Map<string, DOMRect> | null>(null);
  useLayoutEffect(() => {
    if (!gone) return;
    if (reducedMotion()) {
      setGone(null);
      return;
    }
    const timer = window.setTimeout(() => {
      before.current = placesOf(slotsBox.current);
      setGone(null);
    }, LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [gone]);
  useLayoutEffect(() => {
    const was = before.current;
    if (gone || !was) return;
    before.current = null;
    placesOf(slotsBox.current).forEach((now, time) => {
      const from = was.get(time);
      const element = slotsBox.current?.querySelector<HTMLElement>(`[data-time="${time}"]`);
      if (!from || !element || (from.left === now.left && from.top === now.top)) return;
      element.animate(
        [{ transform: `translate(${from.left - now.left}px, ${from.top - now.top}px)` }, { transform: 'none' }],
        SLIDE,
      );
    });
  }, [gone]);

  // Said once on a change, never on the first draw.
  const change = `${state}|${day}|${slot ?? ''}|${taken ?? ''}`;
  const [heard, setHeard] = useState({ change, line: '' });
  if (heard.change !== change) {
    const lastDay = heard.change.split('|')[1];
    let line = '';
    if (booked && event) line = words.saidBooked(event);
    else if (busy && slot) line = words.saidBooking(slot);
    else if (taken) line = words.saidTaken(taken);
    else if (slot) line = words.saidPicked(slot);
    else if (chosen && lastDay !== day) line = words.saidDay(chosen);
    setHeard({ change, line });
  }

  // The keys that leave never keep the focus. Booked: it goes to the head, the line that says what happened.
  // Back to choosing: to the time that was picked, or the first one.
  const wasBooked = useRef(booked);
  useLayoutEffect(() => {
    const focus = document.activeElement;
    if (booked && picker.current?.contains(focus)) head.current?.focus({ preventScroll: true });
    if (wasBooked.current && !booked && root.current?.contains(focus) && !picker.current?.contains(focus)) {
      const target =
        slotsBox.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ??
        slotsBox.current?.querySelector<HTMLElement>('button');
      target?.focus({ preventScroll: true });
    }
    wasBooked.current = booked;
  }, [booked]);

  // Book, then Change and Add to calendar in its place: a press meant for one never lands on the next.
  const press = usePress(state);
  // A picked time unpicks when pressed again, so the second click of a double click must not take it back.
  const pressSlot = usePress(slot);
  const book = (event: MouseEvent) => {
    if (busy) return;
    if (!slot) {
      // Never a key that does nothing: pressed early, it says what is missing and goes there.
      setMissing(true);
      slotsBox.current?.querySelector<HTMLElement>('button')?.focus();
      return;
    }
    press(event, () => onBook?.(day, slot));
  };

  // The line under Book: a time someone else took, or what is missing when Book is pressed early.
  const line = taken ? 'taken' : missing && !slot ? 'missing' : null;

  return (
    <div ref={root} className="kit-card pt" data-state={state} data-still={still} style={room} onKeyDown={holdOnce}>
      {/* Its corner glows once a time is picked and only Book is left. Booked, one wave of colour rises from where Book was. */}
      <CornerGlow on={state === 'choosing' && Boolean(slot)} />
      <span className="kit-light" data-on={booked} aria-hidden />

      <div className="pt-head">
        <div ref={head} className="pt-heading" tabIndex={-1}>
          <div className="pt-title">{title}</div>
          <div className="pt-detail">
            <span key={booked ? 'sent' : 'free'} className="pt-swap">
              {booked ? words.sent : words.free}
            </span>
            <span className="pt-dot" aria-hidden>
              {' · '}
            </span>
            <span className="pt-zone">{zone}</span>
          </div>
        </div>

        {/* The week arrows and the Booked pill share a corner: they are never there together. */}
        <div className="pt-corner">
          <ToolRow className="pt-weeks" data-on={!booked} inert={booked}>
            <WeekArrow
              way="back"
              off={week <= 0}
              tip={week <= 0 ? words.noEarlier : words.earlier}
              onPress={() => !busy && onWeek?.(week - 1)}
            />
            <WeekArrow
              way="on"
              off={week >= weeks.length - 1}
              tip={week >= weeks.length - 1 ? words.noLater : words.later}
              onPress={() => !busy && onWeek?.(week + 1)}
            />
          </ToolRow>
          {booked && (
            <Pill tone="done" className="pt-pill">
              <svg className="pt-check" viewBox="0 0 16 16" aria-hidden>
                <path d="M3.5 8.5l3 3 6-7" />
              </svg>
              {words.booked}
            </Pill>
          )}
        </div>
      </div>

      {/* Choosing: the days, the times of the day picked, and Book. */}
      <div className="pt-fold" data-open={!booked} inert={booked}>
        <div ref={picker} className="pt-fold-in">
          <div role="group" aria-label={words.days} className="pt-days" data-thumb={at >= 0} onKeyDown={arrows}>
            {shown.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className="pt-day"
                aria-pressed={item.id === day}
                aria-label={words.dayLabel(item)}
                data-empty={item.slots.length === 0}
                style={{ '--pt-i': index } as CSSProperties}
                onClick={() => {
                  if (!busy && item.id !== day) onDay?.(item.id);
                }}
              >
                <span className="pt-weekday">{item.today ? words.today : item.weekday}</span>
                <span className="pt-date">{item.date}</span>
              </button>
            ))}
          </div>

          {/* A new day's times arrive from the top. */}
          <div
            ref={slotsBox}
            key={day}
            role="group"
            aria-label={chosen ? words.slotsLabel(chosen) : undefined}
            className="pt-slots"
            onKeyDown={arrows}
          >
            {chosen && count === 0 && <p className="pt-nothing">{words.nothing(chosen)}</p>}
            {times.map((time, index) => {
              const mine = time === slot;
              return (
                <Fragment key={time}>
                  {index === ghostAt && <Ghost time={ghost} />}
                  <Option
                    picked={mine}
                    className="pt-slot kit-tip"
                    data-time={time}
                    data-tip={mine ? words.unpick : undefined}
                    style={{ '--pt-i': index } as CSSProperties}
                    onClick={(event) => {
                      if (busy) return;
                      pressSlot(event, () => {
                        setMissing(false);
                        onSlot?.(mine ? null : time);
                      });
                    }}
                  >
                    {time}
                  </Option>
                </Fragment>
              );
            })}
            {ghostAt === times.length && <Ghost time={ghost} />}
          </div>

          <div className="pt-actions">
            <Button variant="primary" className="pt-book" aria-busy={busy} onClick={book}>
              <span key={busy ? 'busy' : (slot ?? 'none')} className="pt-swap">
                {busy ? words.booking : slot ? words.bookAt(slot) : words.book}
              </span>
            </Button>
          </div>

          {/* Under Book, never over it: it opens when a time is taken or Book is pressed early, and Book stays put. */}
          <div className="pt-line-fold" data-open={Boolean(line)}>
            <div className="pt-line-in">
              {line === 'taken' && taken && (
                <p className="pt-line" data-tone="failed">
                  <svg className="pt-mark" viewBox="0 0 18 18" aria-hidden>
                    <circle className="pt-mark-disc" cx="9" cy="9" r="8" />
                    <path className="pt-mark-ink" d="M9 4.9v4.7" />
                    <path className="pt-mark-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
                  </svg>
                  <span>{words.taken(taken)}</span>
                </p>
              )}
              {line === 'missing' && (
                <p className="pt-line" data-tone="missing" role="alert">
                  {words.missing}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Booked: the meeting as facts, and what can still be done with it. */}
      <div className="pt-fold" data-open={booked} inert={!booked}>
        <div className="pt-fold-in">
          {event && (
            <>
              <div className="pt-facts">
                <div className="pt-fact">
                  <span className="pt-label">{words.when}</span>
                  <span className="pt-value">{event.when}</span>
                </div>
                <div className="pt-fact">
                  <span className="pt-label">{words.with}</span>
                  <span className="pt-value">{event.with}</span>
                </div>
                <div className="pt-fact">
                  <span className="pt-label">{words.where}</span>
                  <span className="pt-value pt-link">{event.where}</span>
                </div>
              </div>
              <div className="pt-actions pt-pair">
                <Button onClick={(event) => press(event, () => onChange?.())}>{words.change}</Button>
                <Button onClick={(event) => press(event, () => onAddToCalendar?.())}>{words.addToCalendar}</Button>
              </div>
            </>
          )}
        </div>
      </div>

      <span className="pt-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** Left and Right move along a row of buttons (the days, or the times); Home and End go to its ends. */
function arrows(event: KeyboardEvent<HTMLDivElement>) {
  const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity };
  const step = keys[event.key];
  if (step === undefined) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
  const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (from < 0) return;
  event.preventDefault();
  const to = Number.isFinite(step)
    ? (from + step + buttons.length) % buttons.length
    : step < 0
      ? 0
      : buttons.length - 1;
  buttons[to]?.focus();
}

/** One of the two week arrows. At the end of the weeks it stays, dimmed on purpose, and its name says why. */
function WeekArrow({ way, off, tip, onPress }: { way: 'back' | 'on'; off: boolean; tip: string; onPress: () => void }) {
  const Icon = way === 'back' ? ChevronLeft : ChevronRight;
  return (
    <IconButton
      label={tip}
      className="pt-arrow"
      data-way={way}
      aria-disabled={off || undefined}
      onClick={() => {
        if (!off) onPress();
      }}
    >
      <Icon aria-hidden />
    </IconButton>
  );
}
