'use client';

import { ArrowUpRight, ChevronDown } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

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
  onBook?: (id: string) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  you: 'You',
  all: (count: number) => `Show all ${count} places`,
  directions: 'Directions',
  book: 'Book a table',
  rated: 'Rated',
  newTab: '(opens in a new tab)',
  placesLabel: 'Places',
  mapLabel: (count: number) => `Map of where you are and the ${count} places`,
  /** Read once on each change. */
  saidPicked: (place: MapPlace) => `${place.name} picked, ${place.walk}. The walk there is drawn on the map.`,
  saidAll: (count: number) => `Back to all ${count} places.`,
};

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
  still = false,
  words: ownWords,
}: MapPlacesProps) {
  const words = { ...WORDS, ...ownWords };
  // Mask ids go into url(#…), which takes no colons or guillemets.
  const uid = `mp${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const chosen = places.find((place) => place.id === picked) ?? null;
  const [pointed, setPointed] = useState<string | null>(null);
  // Lit: the number white on the row and the pin. Up: the pin stands, while a place is pointed at in the list.
  const shown = chosen ? chosen.id : (pointed ?? lit);
  const up = chosen ? null : (pointed ?? lit);
  const root = useRef<HTMLDivElement>(null);

  // Said once on each change, never on the first draw.
  const [heard, setHeard] = useState({ picked, line: '' });
  if (heard.picked !== picked) {
    setHeard({ picked, line: chosen ? words.saidPicked(chosen) : words.saidAll(places.length) });
  }

  // What folds away never keeps the focus: it goes to the picked place, or, going back to all, to the one that was.
  const before = useRef(picked);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = picked;
    const focus = document.activeElement;
    if (!(focus instanceof HTMLElement) || !root.current?.contains(focus) || !focus.closest('[inert]')) return;
    root.current.querySelector<HTMLElement>(`.mp-place[data-id="${picked ?? was}"]`)?.focus({ preventScroll: true });
  }, [picked]);

  const pointAt = (id: string) => setPointed(id);
  const pointOff = (id: string) => setPointed((now) => (now === id ? null : now));
  const toggle = (id: string) => onPick?.(chosen?.id === id ? null : id);

  return (
    <div ref={root} className="mp" data-state={chosen ? 'picked' : 'list'} data-still={still}>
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
              onClick={() => toggle(place.id)}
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
                  onClick={() => toggle(place.id)}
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

      {/* The way back to every place sits where the others folded away, and opens them again. */}
      <div className="mp-fold" data-open={Boolean(chosen)} inert={!chosen}>
        <div className="mp-fold-in">
          <button type="button" className="mp-all" onClick={() => onPick?.(null)}>
            <ChevronDown aria-hidden />
            <span>{words.all(places.length)}</span>
          </button>
        </div>
      </div>

      {/* Under the picked place: how to get there, and the main thing to do. */}
      <div className="mp-fold" data-open={Boolean(chosen)} inert={!chosen}>
        <div className="mp-fold-in">
          <div className="mp-actions">
            {directionsHref ? (
              <a
                className="mp-key"
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => chosen && onDirections?.(chosen.id)}
              >
                {words.directions}
                <ArrowUpRight className="mp-out" aria-hidden />
                <span className="mp-sr">{` ${words.newTab}`}</span>
              </a>
            ) : (
              <button type="button" className="mp-key" onClick={() => chosen && onDirections?.(chosen.id)}>
                {words.directions}
                <ArrowUpRight className="mp-out" aria-hidden />
              </button>
            )}
            <button type="button" className="mp-key" data-main="true" onClick={() => chosen && onBook?.(chosen.id)}>
              {words.book}
            </button>
          </div>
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
