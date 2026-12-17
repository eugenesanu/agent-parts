'use client';

import { ArrowUpRight, ChevronDown } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './map-places.css';

/** A point on the map, in its 400 by 200 box. */
export interface MapPoint {
  x: number;
  y: number;
}

export interface MapPlace {
  id: string;
  name: string;
  /** How far it is from the person, as the app writes it: "6 min walk". */
  walk: string;
  /** Whether it is open now, as the app writes it: "Open until 22:00", or "Closes in 20 min". */
  open: string;
  /** Closes soon: the open words become the card's one small amber mark. */
  closing?: boolean;
  /** "4.6". */
  rating?: string;
  /** The price level: "€€". */
  price?: string;
  /** Where its pin stands, in the map's box. */
  at: MapPoint;
  /** The walk there from the person, as an SVG path in the map's box: "M168 132H268". It ends on the pin's tip,
      coming from the side or from below, so the pin never stands on its own line. */
  route: string;
}

export type BookingStepState = 'queued' | 'running' | 'done';

export interface BookingStep {
  id: string;
  /** The step once done, and greyed before it starts: "Table confirmed". */
  name: string;
  /** Said while it is in progress: "Waiting for an answer". Leave out to say the name. */
  doing?: string;
  state: BookingStepState;
}

/** A table being booked at the picked place: when, for how many, and each step on the way to a yes. */
export interface MapBooking {
  /** When the table is for, as the app writes it: "Today at 12:45". */
  when: string;
  /** How many it is for: "1". */
  guests: string;
  steps: BookingStep[];
  /** Booked and settled: the whole card folds down to the booking, when and where. */
  done?: boolean;
  /** One quiet line under "Table booked": "Added to your calendar". */
  note?: string;
}

export interface MapPlacesProps {
  /** What was looked for: "Vegetarian lunch nearby". */
  title: string;
  /** Where the walks are measured from: "3 places, walking from the office". */
  detail?: string;
  /** In the order the agent ranks them; the first is number 1 on the map and in the list. */
  places: MapPlace[];
  /** Where the person is, in the map's box. */
  you: MapPoint;
  /** Your own streets, as SVG drawn in the 400 by 200 box. Without it the part draws a calm made-up neighbourhood. */
  ground?: ReactNode;
  /** The place picked, or null while all of them are listed. */
  picked: string | null;
  /** Called with a place's id when it is picked, and with null to go back to all of them. */
  onPick?: (id: string | null) => void;
  /** A place drawn as pointed at (its row lit, its pin standing), for a picture. A real pointer or focus wins. */
  lit?: string | null;
  /** Opens the walk in the person's maps, in a new tab. Without it, Directions calls onDirections. */
  directionsHref?: string;
  onDirections?: (id: string) => void;
  /** Return the request, and the keys take no second press until it has settled. */
  onBook?: (id: string) => void | Promise<unknown>;
  /**
   * Once Book a table is pressed: the keys under the picked place turn into this, and the place stays picked until it
   * is cleared. Booked once every step is done.
   */
  booking?: MapBooking | null;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<Omit<typeof WORDS, 'stepState'>> & { stepState?: Partial<typeof WORDS.stepState> };
}

const WORDS = {
  you: 'You',
  /** Brings back the places folded away: the picked one is already in view. */
  others: (count: number) => (count === 1 ? 'Show the other place' : `Show the other ${count} places`),
  directions: 'Directions',
  book: 'Book a table',
  confirming: 'Confirming',
  booked: 'Booked',
  bookingSteps: 'Booking',
  tableFor: (guests: string) => `Table for ${guests}`,
  bookedTitle: 'Table booked',
  when: 'When',
  where: 'Where',
  stepState: { queued: 'not started', running: 'in progress', done: 'done' } satisfies Record<BookingStepState, string>,
  rated: 'Rated',
  newTab: '(opens in a new tab)',
  placesLabel: 'Places',
  mapLabel: (count: number) => `Map of where you are and the ${count} places`,
  /** Read once on each change. */
  saidPicked: (place: MapPlace) => `${place.name} picked, ${place.walk}. The walk there is drawn on the map.`,
  saidAll: (count: number) => `Back to all ${count} places.`,
  saidBooking: (place: MapPlace, when: string) => `Asking ${place.name} for a table. ${when}.`,
  saidBooked: (place: MapPlace, when: string) => `Table booked at ${place.name}. ${when}.`,
};

/** A step's mark, as in Step states: a ring, a turning arc, then a check that draws itself. Only a change draws. */
function StepMark({ state }: { state: BookingStepState }) {
  const [first] = useState(state);
  return (
    <svg
      key={state}
      className="mp-tick"
      data-state={state}
      data-fresh={state !== first}
      viewBox="0 0 20 20"
      aria-hidden
    >
      {state === 'queued' && <circle className="mp-ring" cx="10" cy="10" r="8.25" />}
      {state === 'running' && (
        <>
          <circle className="mp-track" cx="10" cy="10" r="8.25" />
          <circle className="mp-arc" cx="10" cy="10" r="8.25" />
        </>
      )}
      {state === 'done' && (
        <>
          <circle className="mp-disc" cx="10" cy="10" r="9.25" />
          <path className="mp-draw" d="M6.6 10.3l2.3 2.3 4.5-4.9" pathLength={1} />
        </>
      )}
    </svg>
  );
}

/** A pin in a 26 by 32 box: a round head of radius 12 and a tip at the foot, on the place. */
const PIN = 'M13 31C10.4 27.2 1 21.6 1 13a12 12 0 1 1 24 0c0 8.6-9.4 14.2-12 18z';

/** The made-up neighbourhood: a river, two parks, the blocks between the streets, and two main streets that cross
    where the person is. Blocks and parks are [left, top, right, bottom]. */
const RIVER = 'M-20 84C60 64 120 104 210 92S340 70 420 92';
const SIDE_STREETS = ['M-10 48H410', 'M-10 178H410', 'M64 -10V210', 'M268 -10V210', 'M350 -10V210'];
const MAIN_STREETS = ['M-10 132H410', 'M168 -10V210'];
const PARKS: [number, number, number, number][] = [
  [278, -10, 340, 38],
  [74, 143, 157, 168],
];
const BLOCKS: [number, number, number, number][] = [
  [-10, -10, 54, 38],
  [74, -10, 111, 38],
  [117, -10, 157, 38],
  [179, -10, 258, 38],
  [360, -10, 410, 38],
  [-10, 143, 54, 168],
  [179, 143, 214, 168],
  [220, 143, 258, 168],
  [278, 143, 340, 168],
  [360, 143, 410, 168],
  [-10, 188, 54, 210],
  [74, 188, 157, 210],
  [179, 188, 258, 210],
  [278, 188, 309, 210],
  [315, 188, 340, 210],
  [360, 188, 410, 210],
];

function CalmGround({ id }: { id: string }) {
  return (
    <>
      <defs>
        <pattern id={`${id}-trees`} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle className="mp-tree" cx="4.5" cy="4.5" r="1.7" />
        </pattern>
      </defs>
      {BLOCKS.map(([left, top, right, bottom]) => (
        <rect
          key={`${left} ${top}`}
          className="mp-block"
          x={left}
          y={top}
          width={right - left}
          height={bottom - top}
          rx="3"
        />
      ))}
      {PARKS.map(([left, top, right, bottom]) => (
        <g key={`${left} ${top}`}>
          <rect className="mp-park" x={left} y={top} width={right - left} height={bottom - top} rx="4" />
          <rect x={left} y={top} width={right - left} height={bottom - top} rx="4" fill={`url(#${id}-trees)`} />
        </g>
      ))}
      <path className="mp-river" d={RIVER} />
      {SIDE_STREETS.map((d) => (
        <path key={d} className="mp-street" d={d} />
      ))}
      {MAIN_STREETS.map((d) => (
        <path key={d} className="mp-street" data-main="true" d={d} />
      ))}
    </>
  );
}

/** A filled clock, its hands cut out: when the table is. */
function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path
        fillRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 1 0 19a9.5 9.5 0 0 1 0-19ZM11.25 7.5a.75.75 0 0 1 1.5 0v3.75h3a.75.75 0 0 1 0 1.5H12a.75.75 0 0 1-.75-.75Z"
      />
    </svg>
  );
}

/** A filled place mark, its eye cut out: where the table is. */
function PlaceIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path
        fillRule="evenodd"
        d="M12 2a7.75 7.75 0 0 1 7.75 7.75c0 5.3-5.9 11.1-7.05 12.15a1 1 0 0 1-1.4 0C10.15 20.85 4.25 15.05 4.25 9.75A7.75 7.75 0 0 1 12 2Zm0 5a2.75 2.75 0 1 0 0 5.5a2.75 2.75 0 0 0 0-5.5Z"
      />
    </svg>
  );
}

/** A filled star for the rating, in the kit's filled style. */
function Star() {
  return (
    <svg className="mp-star" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" />
    </svg>
  );
}

const point = (at: MapPoint, index?: number) =>
  ({ '--mp-x': at.x, '--mp-y': at.y, ...(index === undefined ? {} : { '--mp-i': index }) }) as CSSProperties;

export function MapPlaces({
  title,
  detail,
  places,
  you,
  ground,
  picked,
  onPick,
  lit = null,
  directionsHref,
  onDirections,
  onBook,
  booking = null,
  still = false,
  words: ownWords,
}: MapPlacesProps) {
  const words = { ...WORDS, ...ownWords, stepState: { ...WORDS.stepState, ...ownWords?.stepState } };
  // Mask ids go into url(#…), which takes no colons or guillemets.
  const uid = `mp${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const chosen = places.find((place) => place.id === picked) ?? null;
  const [pointed, setPointed] = useState<string | null>(null);
  // Lit: the number white on the row and the pin. Up: the pin stands, while a place is pointed at in the list.
  const shown = chosen ? chosen.id : (pointed ?? lit);
  const up = chosen ? null : (pointed ?? lit);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const bookingNow = chosen ? booking : null;
  const booked = Boolean(bookingNow?.steps.length && bookingNow.steps.every((step) => step.state === 'done'));
  // Settled, the card is only the booking: the search, the map and the list fold away.
  const settled = Boolean(booked && bookingNow?.done);
  const summary = useRef<HTMLDivElement>(null);
  const stage = bookingNow ? (booked ? 'booked' : 'asking') : '';

  // Said once on each change, never on the first draw.
  const [heard, setHeard] = useState({ picked, stage, line: '' });
  if (heard.picked !== picked || heard.stage !== stage) {
    let line = '';
    if (heard.picked !== picked) line = chosen ? words.saidPicked(chosen) : words.saidAll(places.length);
    else if (chosen && bookingNow) line = (booked ? words.saidBooked : words.saidBooking)(chosen, bookingNow.when);
    setHeard({ picked, stage, line });
  }

  // The keys turn into the booking: a keyboard on Book a table goes on to the booking, never to the page.
  useLayoutEffect(() => {
    const focus = document.activeElement;
    if (!bookingNow || !(focus instanceof HTMLElement) || !root.current?.contains(focus) || !focus.closest('[inert]')) {
      return;
    }
    (settled ? summary : panel).current?.focus({ preventScroll: true });
  }, [bookingNow, settled]);

  // What folds away never keeps the focus: it goes to the picked place, or, going back to all, to the one that was.
  const before = useRef(picked);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = picked;
    const focus = document.activeElement;
    if (!(focus instanceof HTMLElement) || !root.current?.contains(focus) || !focus.closest('[inert]')) return;
    root.current.querySelector<HTMLElement>(`.mp-place[data-id="${picked ?? was}"]`)?.focus({ preventScroll: true });
  }, [picked]);

  // Picking a place slides its row up and opens its keys where the list was, so the second click of a double click
  // would land on one of them: book a table, or undo the pick. Directions has its own guard, as it can be opened while
  // the app is still asking for the table.
  const press = usePress(`${picked}|${stage}`);
  const leave = usePress(`${picked}|${stage}`);

  const pointAt = (id: string) => setPointed(id);
  const pointOff = (id: string) => setPointed((now) => (now === id ? null : now));
  // While a table is being booked the place stays picked.
  const toggle = (event: MouseEvent, id: string) => {
    if (!bookingNow) press(event, () => onPick?.(chosen?.id === id ? null : id));
  };

  const directions = (size?: 'small') =>
    directionsHref ? (
      <a
        className="mp-key"
        data-size={size}
        href={directionsHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => {
          if (!leave(event, () => chosen && onDirections?.(chosen.id))) event.preventDefault();
        }}
      >
        {words.directions}
        <ArrowUpRight className="mp-out" aria-hidden />
        <span className="mp-sr">{` ${words.newTab}`}</span>
      </a>
    ) : (
      <button
        type="button"
        className="mp-key"
        data-size={size}
        onClick={(event) => leave(event, () => chosen && onDirections?.(chosen.id))}
      >
        {words.directions}
        <ArrowUpRight className="mp-out" aria-hidden />
      </button>
    );

  return (
    <div
      ref={root}
      className="mp"
      data-state={chosen ? 'picked' : 'list'}
      data-booking={Boolean(bookingNow)}
      data-settled={settled}
      data-still={still}
      onKeyDown={holdOnce}
    >
      <div className="mp-fold" data-open={!settled} inert={settled}>
        <div className="mp-fold-in">
          <div className="mp-head">
            <div className="mp-title">{title}</div>
            {detail && <div className="mp-detail">{detail}</div>}
          </div>

          {/* The map says nothing the list does not, so a screen reader hears it once, by name. */}
          <div className="mp-map" role="img" aria-label={words.mapLabel(places.length)}>
            <svg className="mp-ground" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
              {ground ?? <CalmGround id={uid} />}
              {places.map((place) => {
                const on = chosen?.id === place.id;
                const mask = `${uid}-${place.id}`;
                return (
                  <g key={place.id}>
                    <mask id={mask} maskUnits="userSpaceOnUse" x="-20" y="-20" width="440" height="240">
                      <path className="mp-reveal" data-on={on} d={place.route} pathLength={1} />
                    </mask>
                    <path className="mp-route" data-on={on} d={place.route} mask={`url(#${mask})`} />
                  </g>
                );
              })}
            </svg>
            <span className="mp-you" style={point(you)}>
              <span className="mp-you-tag">{words.you}</span>
            </span>
            {places.map((place, index) => (
              <span
                key={place.id}
                className="mp-pin"
                data-lit={shown === place.id}
                data-up={up === place.id}
                data-gone={Boolean(chosen) && chosen?.id !== place.id}
                style={point(place.at, index)}
              >
                <span className="mp-pin-shadow" />
                <span
                  className="mp-pin-lift"
                  onPointerEnter={() => pointAt(place.id)}
                  onPointerLeave={() => pointOff(place.id)}
                  onClick={(event) => toggle(event, place.id)}
                >
                  <span className="mp-pin-drop">
                    <svg viewBox="0 0 26 32">
                      <path className="mp-pin-shape" d={PIN} />
                    </svg>
                    <span className="mp-pin-num">{index + 1}</span>
                  </span>
                </span>
              </span>
            ))}
          </div>

          <div role="group" aria-label={words.placesLabel} className="mp-places" onKeyDown={arrows}>
            {places.map((place, index) => {
              const open = !chosen || chosen.id === place.id;
              return (
                <div
                  key={place.id}
                  className="mp-fold mp-fill"
                  data-open={open}
                  inert={!open}
                  style={{ '--mp-i': index } as CSSProperties}
                >
                  <div className="mp-fold-in">
                    <button
                      type="button"
                      className="mp-place"
                      data-id={place.id}
                      data-lit={shown === place.id}
                      aria-pressed={chosen?.id === place.id}
                      onPointerEnter={() => pointAt(place.id)}
                      onPointerLeave={() => pointOff(place.id)}
                      onFocus={() => pointAt(place.id)}
                      onBlur={() => pointOff(place.id)}
                      onClick={(event) => toggle(event, place.id)}
                    >
                      <span className="mp-num">{index + 1}</span>
                      <span className="mp-name">{place.name}</span>
                      <span className="mp-walk">{place.walk}</span>
                      <span className="mp-facts">
                        {place.closing ? (
                          <span className="mp-mark">{place.open}</span>
                        ) : (
                          <span className="mp-fact">{place.open}</span>
                        )}
                        {place.rating && (
                          <span className="mp-fact">
                            <Star />
                            <span className="mp-sr">{`${words.rated} `}</span>
                            {place.rating}
                          </span>
                        )}
                        {place.price && <span className="mp-fact">{place.price}</span>}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Under the picked place: how to get there, and the main thing to do. */}
          <div className="mp-fold" data-open={Boolean(chosen) && !bookingNow} inert={!chosen || Boolean(bookingNow)}>
            <div className="mp-fold-in">
              <div className="mp-actions">
                {directions()}
                <button
                  type="button"
                  className="mp-key"
                  data-main="true"
                  onClick={(event) => press(event, () => chosen && onBook?.(chosen.id))}
                >
                  {words.book}
                </button>
              </div>
            </div>
          </div>

          {/* The way back to every place, at the foot: it opens the others again. */}
          <div className="mp-fold" data-open={Boolean(chosen) && !bookingNow} inert={!chosen || Boolean(bookingNow)}>
            <div className="mp-fold-in">
              <button type="button" className="mp-all" onClick={(event) => press(event, () => onPick?.(null))}>
                <ChevronDown aria-hidden />
                <span>{words.others(places.length - 1)}</span>
              </button>
            </div>
          </div>

          {/* Book a table turns into the booking itself: what was asked, and each step on the way to a yes. */}
          <div className="mp-fold" data-open={Boolean(bookingNow)} inert={!bookingNow}>
            <div className="mp-fold-in">
              {bookingNow && (
                <div ref={panel} className="mp-book" data-done={booked} tabIndex={-1}>
                  <div className="mp-book-head">
                    <span className="mp-ask">
                      {words.tableFor(bookingNow.guests)}
                      <span className="mp-ask-when">{bookingNow.when}</span>
                    </span>
                    <span className="mp-pill" data-done={booked}>
                      <span key={String(booked)} className="mp-pill-words">
                        {booked ? words.booked : words.confirming}
                      </span>
                    </span>
                  </div>
                  <ol className="mp-steps" aria-label={words.bookingSteps}>
                    {bookingNow.steps.map((step, index) => (
                      <li
                        key={step.id}
                        className="mp-step"
                        data-state={step.state}
                        data-lit={bookingNow.steps[index - 1]?.state === 'done'}
                      >
                        <StepMark state={step.state} />
                        <span className="mp-step-name">
                          {step.state === 'running' ? <Shimmer>{step.doing ?? step.name}</Shimmer> : step.name}
                          <span className="mp-sr">{`: ${words.stepState[step.state]}`}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Settled: the card is the booking alone. When and where, each after its own small picture, and the way there
          on the place's row. */}
      <div className="mp-fold" data-open={settled} inert={!settled}>
        <div className="mp-fold-in">
          {chosen && bookingNow && (
            <div ref={summary} className="mp-done" tabIndex={-1}>
              <div className="mp-done-head">
                <span className="mp-done-mark" aria-hidden>
                  <svg viewBox="0 0 20 20">
                    <path className="mp-done-check" d="M6.2 10.4l2.6 2.6 5-5.4" pathLength={1} />
                  </svg>
                </span>
                <div className="mp-done-words">
                  <div className="mp-title">{words.bookedTitle}</div>
                  {bookingNow.note && <div className="mp-detail">{bookingNow.note}</div>}
                </div>
              </div>
              <div className="mp-sum">
                <div className="mp-sum-row">
                  <span className="mp-sum-icon" aria-hidden>
                    <ClockIcon />
                  </span>
                  <span className="mp-sum-words">
                    <span className="mp-sr">{`${words.when}: `}</span>
                    {bookingNow.when}
                    <span className="mp-sum-soft">{words.tableFor(bookingNow.guests)}</span>
                  </span>
                </div>
                <div className="mp-sum-row">
                  <span className="mp-sum-icon" aria-hidden>
                    <PlaceIcon />
                  </span>
                  <span className="mp-sum-words">
                    <span className="mp-sr">{`${words.where}: `}</span>
                    {chosen.name}
                    <span className="mp-sum-soft">{chosen.walk}</span>
                  </span>
                  {directions('small')}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <span className="mp-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** Up and Down move along the places that are on show; Home and End go to the ends. */
function arrows(event: KeyboardEvent<HTMLDivElement>) {
  const keys: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity };
  const step = keys[event.key];
  if (step === undefined) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('.mp-place')].filter(
    (row) => !row.closest('[inert]'),
  );
  const from = rows.indexOf(document.activeElement as HTMLButtonElement);
  if (from < 0) return;
  event.preventDefault();
  const to = Number.isFinite(step) ? (from + step + rows.length) % rows.length : step < 0 ? 0 : rows.length - 1;
  rows[to]?.focus();
}
