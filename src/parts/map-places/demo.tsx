'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { MapPlaces, type MapPlace } from './map-places';

import './demo.css';

const QUESTION = 'Somewhere vegetarian for lunch near the office?';
const LINE = 'Three vegetarian places a short walk away, all open now.';
const asking = (name: string) => `Asking ${name} for a table for one at 12:45.`;

/** Made-up places on the part's made-up streets. Each walk runs along them from the office, where Dana is. */
const YOU = { x: 168, y: 132 };
const PLACES: MapPlace[] = [
  {
    id: 'fennel',
    name: 'Fennel Yard',
    walk: '6 min walk',
    open: 'Open until 22:00',
    rating: '4.6',
    price: '€€',
    at: { x: 268, y: 132 },
    route: 'M168 132H268',
  },
  {
    id: 'bramble',
    name: 'Bramble Canteen',
    walk: '9 min walk',
    open: 'Open until 15:00',
    rating: '4.4',
    price: '€',
    at: { x: 64, y: 48 },
    route: 'M168 132V48H64',
  },
  {
    id: 'okra',
    name: 'The Okra Room',
    walk: '13 min walk',
    open: 'Open until 23:00',
    rating: '4.7',
    price: '€€€',
    at: { x: 350, y: 48 },
    route: 'M168 132H350V48',
  },
];
/** Later in the day: Bramble Canteen closes in 20 minutes, the card's one amber mark. */
const CLOSING = PLACES.map((place) =>
  place.id === 'bramble' ? { ...place, open: 'Closes in 20 min', closing: true } : place,
);

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** The agent's next line starts this long after Book a table is pressed. */
const REPLY_AFTER = 500;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  picked: string | null;
  /** The place drawn as pointed at, for a picture or a film. */
  lit: string | null;
  closing: boolean;
  /** The place a table was asked for, once Book a table is pressed, and how much of that line is out. */
  booked: string | null;
  after: number;
}

const START: Frame = { out: 0, card: false, picked: null, lit: null, closing: false, booked: null, after: 0 };
const WHOLE: Frame = { ...START, out: LINE.length, card: true };

const STATES: Record<string, Frame> = {
  list: WHOLE,
  hover: { ...WHOLE, lit: 'bramble' },
  picked: { ...WHOLE, picked: 'fennel' },
  closing: { ...WHOLE, closing: true },
};

/** What the agent says, typed a few letters at a time, with a caret, and the rest held unseen so lines never rewrap. */
function Said({ text, out }: { text: string; out: number }) {
  const typing = out < text.length;
  return (
    <p className="mpd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="mpd-caret" />
          <span className="mpd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

export function MapPlacesDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "list", "hover", "picked", "closing". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "find" plays the pins dropping in and the list filling; "pick" points at two places, picks one and books it. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  const first = state ?? (alone ? WHOLE : START);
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

  /** Book a table: the agent says, in its next line, that it is asking. Once is enough. */
  const book = useCallback(
    (id: string) => {
      if (alone || now.current.booked) return;
      const name = PLACES.find((place) => place.id === id)?.name ?? '';
      put({ ...now.current, booked: id, after: 0 });
      const text = asking(name);
      const beats = Math.ceil(text.length / TYPE_CHARS);
      for (let beat = 1; beat <= beats; beat += 1) {
        later(REPLY_AFTER + beat * TYPE_MS, () =>
          put({ ...now.current, after: Math.min(text.length, beat * TYPE_CHARS) }),
        );
      }
    },
    [alone, later, put],
  );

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

    // The pointer rests on Bramble Canteen, then on Fennel Yard, and picks it; then Book a table.
    if (auto === 'pick') {
      later(ready + 1300, () => put({ ...now.current, lit: 'bramble' }));
      later(ready + 2200, () => put({ ...now.current, lit: 'fennel' }));
      later(ready + 3100, () => press('.mp-place[data-id="fennel"]'));
      later(ready + 3150, () => put({ ...now.current, lit: null }));
      if (!alone) later(ready + 5000, () => press('.mp-key[data-main="true"]'));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const booked = PLACES.find((place) => place.id === frame.booked);

  return (
    <div key={shot} ref={stage} className="mpd" data-alone={alone} data-still={still}>
      {!alone && <div className="mpd-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      {(alone || frame.out > 0) && (
        <div className="mpd-turn">
          {!alone && <Said text={LINE} out={frame.out} />}
          {frame.card && (
            <MapPlaces
              title="Vegetarian lunch nearby"
              detail="3 places, walking from the office"
              places={frame.closing ? CLOSING : PLACES}
              you={YOU}
              picked={frame.picked}
              onPick={(picked) => put({ ...now.current, picked })}
              lit={frame.lit}
              onBook={book}
              still={still}
            />
          )}
        </div>
      )}
      {!alone && booked && frame.after > 0 && <Said text={asking(booked.name)} out={frame.after} />}
    </div>
  );
}
