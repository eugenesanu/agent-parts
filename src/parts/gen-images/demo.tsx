'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  GenImages,
  type GenImage,
  type GenMaking,
  type GenStrength,
  type GenVariation,
  type GenView,
} from './gen-images';
import { INK, PAPER, Poster, type PosterSpec } from './posters';

import './demo.css';

const QUESTION = 'Make a riso poster for our open day.';
const MAKINGS: GenMaking[] = ['dots', 'steps', 'top', 'glow'];
const LINE = 'Here are four takes. Use one, or vary it.';

interface Made {
  id: string;
  label: string;
  spec: PosterSpec;
  alt: string;
}

const MADE: Made[] = [
  {
    id: 'i1',
    label: '1',
    spec: { design: 'sun', paper: PAPER.cream, inks: [INK.pink, INK.blue], drift: [1.4, -0.8], turn: 0 },
    alt: 'A pink sun going down behind blue hills, “Open day” in blue across the top.',
  },
  {
    id: 'i2',
    label: '2',
    spec: { design: 'stack', paper: PAPER.natural, inks: [INK.orange, INK.federal], drift: [1.6, 1.2], turn: 0 },
    alt: 'OPEN in orange over DAY in blue, set so tight the two inks overlap.',
  },
  {
    id: 'i3',
    label: '3',
    spec: { design: 'arcs', paper: PAPER.cool, inks: [INK.yellow, INK.teal], drift: [-1.2, 1], turn: 0 },
    alt: 'Teal arcs rising over a yellow sun, “OPEN DAY” and “14.03” along the top.',
  },
  {
    id: 'i4',
    label: '4',
    spec: { design: 'letters', paper: PAPER.butter, inks: [INK.red, INK.purple], drift: [1.8, -1.4], turn: 0 },
    alt: 'A red O and a purple P crossing, “Open day” at the foot.',
  },
];

/** Strong variations print the same picture in other inks on other paper, and turn the type. */
const STRONG: { paper: string; inks: [string, string]; tilt: number; name: string }[] = [
  { paper: PAPER.cool, inks: [INK.pink, INK.teal], tilt: -7, name: 'pink and teal' },
  { paper: PAPER.cream, inks: [INK.yellow, INK.blue], tilt: 0, name: 'yellow and blue' },
  { paper: PAPER.butter, inks: [INK.green, INK.purple], tilt: 5, name: 'green and purple' },
  { paper: PAPER.blush, inks: [INK.sunflower, INK.black], tilt: -3, name: 'gold and black' },
];
/** Subtle ones move the parts a little and swap at most one ink for its neighbour, or the paper for a warmer one. */
const SUBTLE_DRIFT: [number, number][] = [
  [-2, 2.4],
  [3, -1],
  [0.6, 3.2],
  [4, 2.6],
];
const NEAR: Record<string, string> = {
  [INK.pink]: INK.red,
  [INK.blue]: INK.federal,
  [INK.federal]: INK.blue,
  [INK.orange]: INK.red,
  [INK.yellow]: INK.sunflower,
  [INK.teal]: INK.green,
  [INK.red]: INK.orange,
  [INK.purple]: INK.federal,
};
function subtle(spec: PosterSpec, index: number): PosterSpec {
  const [first, second] = spec.inks;
  const moved = { ...spec, drift: SUBTLE_DRIFT[index], turn: (spec.turn + index + 1) % 4 };
  if (index === 1) return { ...moved, inks: [NEAR[first] ?? first, second] };
  if (index === 2) return { ...moved, paper: PAPER.blush };
  if (index === 3) return { ...moved, inks: [first, NEAR[second] ?? second] };
  return moved;
}

/** Every variation the demo can show, worked out once so each picture keeps its identity between frames. */
const VARIATIONS: Record<string, Record<GenStrength, Made[]>> = Object.fromEntries(
  MADE.map((made) => [
    made.id,
    {
      subtle: SUBTLE_DRIFT.map((_, index) => ({
        id: `${made.id}-subtle-${index + 1}`,
        label: made.label,
        spec: subtle(made.spec, index),
        alt: `Variation ${index + 1}: the same poster with small changes.`,
      })),
      strong: STRONG.map((look, index) => ({
        id: `${made.id}-strong-${index + 1}`,
        label: made.label,
        spec: {
          ...made.spec,
          paper: look.paper,
          inks: look.inks,
          tilt: look.tilt,
          drift: [made.spec.drift[1], made.spec.drift[0]] as [number, number],
          turn: (made.spec.turn + index + 1) % 4,
        },
        alt: `Variation ${index + 1}: the same poster in ${look.name}.`,
      })),
    },
  ]),
);

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** The first image is made this long after the card shows, then one every MADE_GAP. */
const FIRST_MADE = 700;
const MADE_GAP = 650;
/** Variations come quicker: they start from an image already made. */
const VARY_FIRST = 500;
const VARY_GAP = 420;
/** The second image marked to compare stays in view this long, so its check is seen, before the two move together. */
const PAIR_MS = 480;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  /** How many of the four images are made. */
  made: number;
  view: GenView;
  picked: string | null;
  chosen: string | null;
  strength: GenStrength;
  /** How many of the picked image's variations are made. */
  varMade: number;
  marked: string[];
  /** An image whose actions show as if the pointer were on it. */
  reveal: string | null;
}

const START: Frame = {
  out: 0,
  card: false,
  made: 0,
  view: 'grid',
  picked: null,
  chosen: null,
  strength: 'subtle',
  varMade: 0,
  marked: [],
  reveal: null,
};
const WHOLE: Frame = { ...START, out: LINE.length, card: true, made: 4 };
/** Alone on a tile, before any image is made. */
const BARE: Frame = { ...WHOLE, made: 0 };

const STATES: Record<string, Frame> = {
  making: { ...WHOLE, made: 2 },
  grid: { ...WHOLE, reveal: 'i2' },
  picked: { ...WHOLE, view: 'picked', picked: 'i2', chosen: 'i2', varMade: 4 },
  varying: { ...WHOLE, view: 'picked', picked: 'i2', chosen: 'i2', strength: 'strong', varMade: 2 },
  compare: { ...WHOLE, view: 'compare', marked: ['i1', 'i3'] },
  used: { ...WHOLE, view: 'used', picked: 'i2', chosen: 'i2-strong-3', strength: 'strong', varMade: 4 },
};

export function GenImagesDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "making", "grid", "picked", "varying", "compare", "used". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "make" makes the four; "vary" varies one and uses a variation; "compare" puts two under one line. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. "dots", "steps", "top" or "glow" picks how images are made. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const making = MAKINGS.find((item) => item === variant) ?? 'dots';
  const state = STATES[view] ?? null;
  // Alone on a tile, a film that is about the images already made starts with them made.
  const madeAlready = alone && (auto === 'vary' || auto === 'compare');
  const first = state ?? (alone ? (madeAlready ? WHOLE : BARE) : START);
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
  /** Bumped by each new batch of variations, so a batch that was replaced stops arriving. */
  const batch = useRef(0);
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
    batch.current += 1;
  }, []);

  const makeVariations = useCallback(
    (next: Frame) => {
      batch.current += 1;
      const token = batch.current;
      put({ ...next, varMade: 0 });
      for (let count = 1; count <= 4; count += 1) {
        later(VARY_FIRST + (count - 1) * VARY_GAP, () => {
          if (token === batch.current) put({ ...now.current, varMade: count });
        });
      }
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    // The line is typed, then the card comes under it, and the four are made one by one.
    const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = alone ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!alone) later(ready, () => put({ ...now.current, card: true }));
    let done = ready;
    if (!madeAlready) {
      for (let count = 1; count <= 4; count += 1) {
        later(ready + FIRST_MADE + (count - 1) * MADE_GAP, () => put({ ...now.current, made: count }));
      }
      done = ready + FIRST_MADE + 3 * MADE_GAP;
    }

    if (auto === 'make') later(done + 900, () => put({ ...now.current, reveal: 'i2' }));
    if (auto === 'vary') {
      // The person looks at 2, asks for strong variations, takes the third, and uses it.
      later(done + 700, () => put({ ...now.current, reveal: 'i2' }));
      later(done + 1600, () => press('.gi-tile[data-id="i2"] [data-act="vary"]'));
      later(done + 4400, () => press('.gi-strip .gi-cell:nth-child(4) .gi-face'));
      later(done + 5800, () => press('.gi-key[data-main="true"]'));
    }
    if (auto === 'compare') {
      // The person marks 1 and 3, then sweeps the line across them both ways.
      later(done + 800, () => press('.gi-corner .gi-key'));
      later(done + 1700, () => press('.gi-tile[data-id="i1"] .gi-face'));
      later(done + 2400, () => press('.gi-tile[data-id="i3"] .gi-face'));
      const sweep = done + 2400 + PAIR_MS + 1000;
      for (let step = 0; step < 7; step += 1) later(sweep + step * 70, () => slide('ArrowLeft'));
      for (let step = 0; step < 12; step += 1) later(sweep + 1300 + step * 70, () => slide('ArrowRight'));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
    function slide(key: string) {
      stage.current?.querySelector('.gi-handle')?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }
  }, [first, state, nonce, auto, alone, madeAlready, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;

  const images: GenImage[] = MADE.map((made, index) => ({
    id: made.id,
    label: made.label,
    image: <Poster spec={made.spec} />,
    alt: made.alt,
    ready: index < frame.made,
  }));
  const variations: GenVariation[] = frame.picked
    ? VARIATIONS[frame.picked][frame.strength].map((made, index) => ({
        id: made.id,
        image: <Poster spec={made.spec} />,
        alt: made.alt,
        ready: index < frame.varMade,
      }))
    : [];

  return (
    <div key={shot} ref={stage} className="gid" data-alone={alone} data-still={still}>
      {!alone && <div className="gid-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="gid-turn">
        {!alone && frame.out > 0 && (
          <p className="gid-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="gid-caret" />
                <span className="gid-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <GenImages
            title="Open day poster"
            detail="Riso print, 1080 × 1080"
            making={making}
            images={images}
            view={frame.view}
            picked={frame.picked}
            variations={variations}
            strength={frame.strength}
            chosen={frame.chosen}
            marked={frame.marked}
            defaultSplit={0.5}
            usedDetail="Added to the open day post"
            reveal={frame.reveal}
            onUse={(id) =>
              makeVariations({
                ...now.current,
                view: 'picked',
                picked: id,
                chosen: id,
                strength: 'subtle',
                marked: [],
                reveal: null,
              })
            }
            onVary={(id) =>
              makeVariations({
                ...now.current,
                view: 'picked',
                picked: id,
                chosen: id,
                strength: 'strong',
                marked: [],
                reveal: null,
              })
            }
            onStrength={(strength) => makeVariations({ ...now.current, strength, chosen: now.current.picked })}
            onChoose={(id) => put({ ...now.current, chosen: id })}
            onAll={() => {
              batch.current += 1;
              put({ ...now.current, view: 'grid', picked: null, chosen: null, varMade: 0, marked: [], reveal: null });
            }}
            onCompare={() => put({ ...now.current, view: 'pairing', marked: [], reveal: null })}
            onCancel={() => put({ ...now.current, view: 'grid', marked: [] })}
            onMark={(ids) => {
              put({ ...now.current, marked: ids });
              if (ids.length === 2) {
                later(PAIR_MS, () => {
                  if (now.current.view === 'pairing' && now.current.marked.length === 2)
                    put({ ...now.current, view: 'compare' });
                });
              }
            }}
            onUseThis={() => put({ ...now.current, view: 'used' })}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
