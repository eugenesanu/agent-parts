'use client';

import { useEffect, useId, useRef, useState, type ComponentType } from 'react';

import { Material, delay, passAt } from './home-bento';
import { SiteLink } from './shell';
import { SHELVES } from './shelves';

import './home-shelves.css';

const AMBER = '#f5b544';
/** Dimmed out before each play, so the drawing starts again from nothing. */
const CLEAR = 350;

// Rounded, so the server and the browser, whose sines differ in the last digit, draw the same picture.
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Where a drawing is: -1 while it is cleared, 0 to 1 while it draws, 1 while it holds. It plays over and over while
 * `on`, and rests on `rest` otherwise.
 */
function usePlay(on: boolean, draw: number, hold: number, rest: number) {
  const [play, setPlay] = useState({ at: rest, round: 0 });
  useEffect(() => {
    if (!on) {
      setPlay((was) => ({ at: rest, round: was.round }));
      return;
    }
    const start = performance.now();
    const each = CLEAR + draw + hold;
    let frame = 0;
    const step = (now: number) => {
      const spent = (now - start) % each;
      const at = spent < CLEAR ? -1 : spent < CLEAR + draw ? (spent - CLEAR) / draw : 1;
      setPlay({ at, round: Math.floor((now - start) / each) });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [on, draw, hold, rest]);
  return play;
}

interface ArtProps {
  on: boolean;
}

/** A path for a box with its own radius on each corner, clockwise from the top left. */
function box(x: number, y: number, w: number, h: number, [tl, tr, br, bl]: number[]) {
  return [
    `M${x + tl} ${y}`,
    `H${x + w - tr}`,
    `Q${x + w} ${y} ${x + w} ${y + tr}`,
    `V${y + h - br}`,
    `Q${x + w} ${y + h} ${x + w - br} ${y + h}`,
    `H${x + bl}`,
    `Q${x} ${y + h} ${x} ${y + h - bl}`,
    `V${y + tl}`,
    `Q${x} ${y} ${x + tl} ${y}`,
    'Z',
  ].join(' ');
}

const ASK = Array.from({ length: 9 }, (_, index) => 164 + index * 12);
/** Lines of the answer: where each one stops. The bubble runs off the left and the foot, so the answer does too. */
const LINES = [232, 220, 236, 170, 210].map((end, row) => ({ y: 120 + row * 26, end }));
const WORDS = LINES.flatMap(({ y, end }, row) =>
  Array.from({ length: Math.floor((end - 20) / 12) + 1 }, (_, index) => ({ x: 20 + index * 12, y, row })),
);

/** Chat: a question in a small bubble, and the answer typing itself out, dot by dot, in a large one. */
function ChatArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const { at, round: lap } = usePlay(on, 1700, 1500, 0.62);
  const typed = at < 0 ? 0 : Math.round(at * WORDS.length);
  const next = WORDS[Math.min(typed, WORDS.length - 1)];
  const caretX = typed >= WORDS.length ? next.x + 12 : next.x;

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      <g key={on ? lap : 'rest'} className={on ? 'hs-rise' : undefined}>
        <path d={box(140, 14, 146, 54, [22, 22, 6, 22])} fill={`url(#${id}-face)`} filter={`url(#${id}-cap)`} />
        <path d={box(140.5, 14.5, 145, 53, [21.5, 21.5, 5.5, 21.5])} fill="none" stroke={`url(#${id}-edge)`} />
        {ASK.map((x) => (
          <circle key={x} cx={x} cy={41} r={2.4} fill="#fff" fillOpacity={0.62} />
        ))}
      </g>

      <path d={box(-24, 86, 282, 172, [6, 28, 28, 28])} fill={`url(#${id}-face)`} filter={`url(#${id}-lift)`} />
      <path d={box(-23.5, 86.5, 281, 171, [5.5, 27.5, 27.5, 27.5])} fill="none" stroke={`url(#${id}-edge)`} />
      {WORDS.map(({ x, y, row }, index) => (
        <circle
          key={`${x}-${y}`}
          className="hs-dot"
          cx={x}
          cy={y}
          r={2.4}
          fill="#fff"
          fillOpacity={index >= typed ? 0.1 : row === next.row ? 0.94 : 0.56}
        />
      ))}
      <line
        className={`hs-caret ${on && at === 1 ? 'hs-blink' : ''}`}
        x1={0}
        y1={-10}
        x2={0}
        y2={10}
        stroke="#fff"
        strokeOpacity={0.94}
        strokeWidth={3}
        strokeLinecap="round"
        style={{ transform: `translate(${caretX + 2}px, ${next.y}px)` }}
      />
    </svg>
  );
}

/** The check, corner to tip: a short leg down, a long leg up. */
const MARK = [
  [40, 112],
  [110, 182],
  [278, 14],
];
/** Rows of dots beside the middle one, the way the knob's scale fans out: smaller and fainter the further out. */
const ROWS = [
  { offset: -24, r: 1.3, lit: 0.22, dim: 0.05 },
  { offset: 24, r: 1.3, lit: 0.22, dim: 0.05 },
  { offset: -12, r: 1.8, lit: 0.5, dim: 0.08 },
  { offset: 12, r: 1.8, lit: 0.5, dim: 0.08 },
  { offset: 0, r: 2.6, lit: 0.92, dim: 0.12 },
];
const GAP = 11;
/** How much of the mark behind the tip is amber. */
const TIP = 0.1;

/** The mark moved sideways by `offset`, its corner mitred so every row keeps the same distance from the middle one. */
function shifted(offset: number) {
  const [a, b, c] = MARK;
  const unit = (from: number[], to: number[]) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  };
  const [d1x, d1y] = unit(a, b);
  const [d2x, d2y] = unit(b, c);
  const n1 = [-d1y, d1x];
  const n2 = [-d2y, d2x];
  const miter = 1 + n1[0] * n2[0] + n1[1] * n2[1];
  return [
    [a[0] + offset * n1[0], a[1] + offset * n1[1]],
    [b[0] + (offset * (n1[0] + n2[0])) / miter, b[1] + (offset * (n1[1] + n2[1])) / miter],
    [c[0] + offset * n2[0], c[1] + offset * n2[1]],
  ];
}

/** Dots every `gap` along a line, each with how far along it sits, 0 at its start to 1 at its end. */
function dotsAlong(points: number[][], gap = GAP) {
  const legs = points.slice(1).map((to, index) => {
    const from = points[index];
    return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) };
  });
  const total = legs.reduce((sum, leg) => sum + leg.length, 0);
  const count = Math.round(total / gap);
  return Array.from({ length: count + 1 }, (_, index) => {
    let along = (index / count) * total;
    const leg = legs.find((each) => {
      if (along <= each.length + 0.001) return true;
      along -= each.length;
      return false;
    })!;
    const share = along / leg.length;
    return {
      x: round(leg.from[0] + (leg.to[0] - leg.from[0]) * share),
      y: round(leg.from[1] + (leg.to[1] - leg.from[1]) * share),
      t: index / count,
    };
  });
}

const CHECK = ROWS.map((row) => ({ ...row, dots: dotsAlong(shifted(row.offset)) }));

/** Checks: a check mark drawn in rows of dots, its tip amber while it draws, a ring at the tip once it lands. */
function ChecksArt({ on }: ArtProps) {
  const { at, round: lap } = usePlay(on, 1100, 1700, 1);
  const drawn = at < 0 ? -1 : 1 - (1 - at) ** 4;
  const [tipX, tipY] = MARK[2];

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      {CHECK.map((row) =>
        row.dots.map(({ x, y, t }) => {
          const lit = t <= drawn + 0.0001;
          const tip = lit && drawn - t < TIP;
          return (
            <circle
              key={`${row.offset}-${t}`}
              className="hs-dot"
              cx={x}
              cy={y}
              r={tip ? row.r + 0.4 : row.r}
              fill={tip ? AMBER : '#fff'}
              fillOpacity={lit ? (tip ? Math.max(row.lit, 0.5) : row.lit) : row.dim}
            />
          );
        }),
      )}
      {on && at === 1 && (
        <circle
          key={lap}
          className="hs-ping"
          cx={tipX}
          cy={tipY}
          r={34}
          fill="none"
          stroke={AMBER}
          strokeOpacity={0.6}
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}

const RAD = Math.PI / 180;
const polar = (cx: number, cy: number, r: number, deg: number) => [
  round(cx + Math.cos(deg * RAD) * r),
  round(cy + Math.sin(deg * RAD) * r),
];
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Milliseconds since `on` turned true, every frame; 0 while off. */
function useClock(on: boolean) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (!on) {
      setTime(0);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      setTime(now - start);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [on]);
  return time;
}

/** Steps through `count` stops while `on`, starting at once; rests on `rest` otherwise. */
function useStop(on: boolean, count: number, every: number, rest: number) {
  const [stop, setStop] = useState({ at: rest, from: rest });
  useEffect(() => {
    if (!on) {
      setStop((was) => ({ at: rest, from: was.at }));
      return;
    }
    const next = () => setStop(({ at }) => ({ at: (at + 1) % count, from: at }));
    next();
    const timer = window.setInterval(next, every);
    return () => window.clearInterval(timer);
  }, [on, count, every, rest]);
  return stop;
}

/** The mic key, and the rings of dots that carry its sound to the right. */
const KEY = { x: 62, y: 118, r: 34 };
const WAVE_RINGS = 8;
const WAVES = Array.from({ length: WAVE_RINGS }, (_, ring) => {
  const r = 58 + ring * 22;
  const span = 36;
  const count = Math.round((r * span * 2 * RAD) / 11);
  return Array.from({ length: count + 1 }, (_, index) => {
    const deg = -span + (index * span * 2) / count;
    const [x, y] = polar(KEY.x, KEY.y, r, deg);
    return { x, y, ring, side: 1 - 0.55 * (Math.abs(deg) / span) };
  });
}).flat();

/** Voice: a mic key, its live light amber, and rings of dots that a wave of sound runs out through. */
function VoiceArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const time = useClock(on);
  const front = ((time / 1500) % 1) * (WAVE_RINGS + 3) - 1.5;

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      {WAVES.map(({ x, y, ring, side }) => {
        const fade = 1 - ring / (WAVE_RINGS + 2);
        const level = on
          ? (0.1 + 0.84 * Math.exp(-((ring - front) ** 2) / 1.1)) * side * fade
          : 0.66 * fade ** 1.6 * side;
        return (
          <circle
            key={`${x}-${y}`}
            className="hs-dot"
            cx={x}
            cy={y}
            r={round(2.3 - ring * 0.1)}
            fill="#fff"
            fillOpacity={round(Math.max(0.06, level))}
          />
        );
      })}
      <circle cx={KEY.x} cy={KEY.y} r={KEY.r} fill={`url(#${id}-face)`} filter={`url(#${id}-lift)`} />
      <circle cx={KEY.x} cy={KEY.y} r={KEY.r - 0.5} fill="none" stroke={`url(#${id}-edge)`} />
      <g
        transform={`translate(${KEY.x} ${KEY.y + 1})`}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.94}
        strokeWidth={2.4}
        strokeLinecap="round"
      >
        <rect x={-5.5} y={-14} width={11} height={17} rx={5.5} />
        <path d="M-10 -2 a10 10 0 0 0 20 0" />
        <line x1={0} y1={8} x2={0} y2={13} />
      </g>
      <circle className={on ? 'hs-live' : undefined} cx={KEY.x + 23} cy={KEY.y - 23} r={4} fill={AMBER} />
    </svg>
  );
}

const SPIN = { x: 150, y: 124 };
const SPIN_REST = -60;
const SPIN_ANGLES = Array.from({ length: 72 }, (_, index) => index * 5);
/** How far behind the head of the light, in degrees, the ring has gone dark again. */
const TRAIL = 150;

/** Working: a ring of ticks with a light running round it, and three dots thinking in the middle. */
function WorkingArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const time = useClock(on);
  const head = SPIN_REST + (time * 360) / 1500;
  const behind = (deg: number, lag = 0) => (((head - lag - deg) % 360) + 360) % 360;
  const trail = (deg: number, lag = 0) => {
    const gone = behind(deg, lag);
    return gone < TRAIL ? (1 - gone / TRAIL) ** 2 : 0;
  };

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      {[0, 1].map((row) =>
        SPIN_ANGLES.map((deg) => {
          const [x, y] = polar(SPIN.x, SPIN.y, 88 + row * 13, deg);
          return (
            <circle
              key={`${row}-${deg}`}
              className="hs-dot"
              cx={x}
              cy={y}
              r={1.9 - row * 0.5}
              fill="#fff"
              fillOpacity={round(0.06 + (0.6 - row * 0.28) * trail(deg, 10 + row * 10))}
            />
          );
        }),
      )}
      {SPIN_ANGLES.map((deg) => {
        const [x1, y1] = polar(SPIN.x, SPIN.y, 62, deg);
        const [x2, y2] = polar(SPIN.x, SPIN.y, 76, deg);
        const tip = behind(deg) < 5;
        return (
          <line
            key={deg}
            className="hs-tick"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={tip ? AMBER : '#fff'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeOpacity={tip ? 1 : round(0.1 + 0.8 * trail(deg))}
          />
        );
      })}
      <circle cx={SPIN.x} cy={SPIN.y} r={44} fill={`url(#${id}-face)`} filter={`url(#${id}-lift)`} />
      <circle cx={SPIN.x} cy={SPIN.y} r={43.5} fill="none" stroke={`url(#${id}-edge)`} />
      <circle cx={SPIN.x} cy={SPIN.y} r={28} fill={`url(#${id}-sunk)`} />
      <circle cx={SPIN.x} cy={SPIN.y} r={27.5} fill="none" stroke={`url(#${id}-lip)`} />
      {[-10, 0, 10].map((dx, index) => (
        <circle
          key={dx}
          cx={SPIN.x + dx}
          cy={SPIN.y}
          r={3}
          fill="#fff"
          fillOpacity={on ? round(0.3 + 0.64 * Math.max(0, Math.sin(time / 170 - index * 1.1))) : 0.62}
        />
      ))}
    </svg>
  );
}

const PROSE = [186, 176, 190, 150, 166, 188, 170, 120];
/** The line the answer stands on: lit, in a well, and linked to where it came from. */
const CLAIM = 4;
const PROSE_DOTS = PROSE.flatMap((end, row) => {
  const count = Math.floor((end - 22) / 11);
  return Array.from({ length: count + 1 }, (_, index) => ({
    x: 22 + index * 11,
    y: 36 + row * 24,
    row,
    share: index / count,
  }));
});
const CLAIM_Y = 36 + CLAIM * 24;
const SOURCE = { x: 214, y: 26, w: 100, h: 86 };
const LINK = dotsAlong(
  Array.from({ length: 41 }, (_, index) => {
    const t = index / 40;
    const [p0, p1, p2, p3] = [
      [180, CLAIM_Y],
      [204, CLAIM_Y],
      [190, SOURCE.y + SOURCE.h / 2],
      [SOURCE.x - 4, SOURCE.y + SOURCE.h / 2],
    ];
    const mix = (axis: number) =>
      (1 - t) ** 3 * p0[axis] + 3 * (1 - t) ** 2 * t * p1[axis] + 3 * (1 - t) * t ** 2 * p2[axis] + t ** 3 * p3[axis];
    return [mix(0), mix(1)];
  }),
  7,
);

/** Answers: lines of an answer, one claim lit in a well, a dotted link drawing out to the source it came from. */
function AnswersArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const { at } = usePlay(on, 1500, 1700, 1);
  const claimed = at < 0 ? -1 : at / 0.45;
  const linked = at < 0.45 ? -1 : (at - 0.45) / 0.35;
  const found = at >= 0.8;

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      <g className="hs-fade" opacity={at < 0 ? 0 : round(clamp01(at / 0.2))}>
        <rect x={10} y={CLAIM_Y - 14} width={172} height={28} rx={14} fill={`url(#${id}-sunk)`} />
        <rect x={10.5} y={CLAIM_Y - 13.5} width={171} height={27} rx={13.5} fill="none" stroke={`url(#${id}-lip)`} />
      </g>
      {PROSE_DOTS.map(({ x, y, row, share }) => {
        const lit = row === CLAIM && share <= claimed + 0.0001;
        return (
          <circle
            key={`${x}-${y}`}
            className="hs-dot"
            cx={x}
            cy={y}
            r={2.2}
            fill="#fff"
            fillOpacity={lit ? 0.94 : 0.2}
          />
        );
      })}
      {LINK.map(({ x, y, t }) => (
        <circle
          key={t}
          className="hs-dot"
          cx={x}
          cy={y}
          r={1.6}
          fill="#fff"
          fillOpacity={t <= linked + 0.0001 ? 0.84 : 0.1}
        />
      ))}
      <g className="hs-lift" style={{ transform: found && on ? 'translateY(-3px)' : 'none' }}>
        <path
          d={box(SOURCE.x, SOURCE.y, SOURCE.w, SOURCE.h, [20, 20, 20, 20])}
          fill={`url(#${id}-face)`}
          filter={`url(#${id}-lift)`}
        />
        <path
          d={box(SOURCE.x + 0.5, SOURCE.y + 0.5, SOURCE.w - 1, SOURCE.h - 1, [19.5, 19.5, 19.5, 19.5])}
          fill="none"
          stroke={`url(#${id}-edge)`}
        />
        <circle cx={SOURCE.x + 24} cy={SOURCE.y + 24} r={9} fill={`url(#${id}-sunk)`} />
        <circle cx={SOURCE.x + 24} cy={SOURCE.y + 24} r={8.5} fill="none" stroke={`url(#${id}-lip)`} />
        {[
          { y: SOURCE.y + 24, from: SOURCE.x + 42, end: SOURCE.x + 82 },
          { y: SOURCE.y + 50, from: SOURCE.x + 20, end: SOURCE.x + 82 },
          { y: SOURCE.y + 66, from: SOURCE.x + 20, end: SOURCE.x + 64 },
        ].flatMap(({ y, from, end }, row) =>
          Array.from({ length: Math.floor((end - from) / 10) + 1 }, (_, index) => (
            <circle
              key={`${row}-${index}`}
              className="hs-dot"
              cx={from + index * 10}
              cy={y}
              r={2}
              fill="#fff"
              fillOpacity={found ? (row === 0 ? 0.94 : 0.56) : 0.2}
            />
          )),
        )}
      </g>
    </svg>
  );
}

/** Three cards from one hand: they turn round a point well under the picture. */
const HAND = { x: 150, y: 400 };
const CARD = { x: 86, y: 44, w: 128, h: 172 };

function ResultCard({ id, front }: { id: string; front?: boolean }) {
  const { x, y, w, h } = CARD;
  const hills = Array.from({ length: 11 }, (_, index) => {
    const px = x + 18 + index * 8;
    return { x: px, y: round(y + 52 - 10 * Math.sin(((px - x - 18) / 80) * Math.PI) - 4 * Math.sin(index * 1.3)) };
  });
  return (
    <>
      <path d={box(x, y, w, h, [20, 20, 20, 20])} fill={`url(#${id}-face)`} filter={`url(#${id}-lift)`} />
      <path d={box(x + 0.5, y + 0.5, w - 1, h - 1, [19.5, 19.5, 19.5, 19.5])} fill="none" stroke={`url(#${id}-edge)`} />
      <rect x={x + 12} y={y + 12} width={w - 24} height={58} rx={11} fill={`url(#${id}-sunk)`} />
      <rect x={x + 12.5} y={y + 12.5} width={w - 25} height={57} rx={10.5} fill="none" stroke={`url(#${id}-lip)`} />
      {front && (
        <>
          <circle cx={x + w - 30} cy={y + 30} r={6} fill={AMBER} />
          {hills.map((dot) => (
            <circle key={dot.x} cx={dot.x} cy={dot.y} r={1.8} fill="#fff" fillOpacity={0.5} />
          ))}
        </>
      )}
      {[
        { y: y + 94, end: x + 104, lit: 0.84 },
        { y: y + 112, end: x + 80, lit: 0.5 },
      ].flatMap((line, row) =>
        Array.from({ length: Math.floor((line.end - x - 16) / 10) + 1 }, (_, index) => (
          <circle
            key={`${row}-${index}`}
            cx={x + 16 + index * 10}
            cy={line.y}
            r={2}
            fill="#fff"
            fillOpacity={front ? line.lit : 0.22}
          />
        )),
      )}
      {front && (
        <>
          <rect x={x + 14} y={y + 136} width={56} height={22} rx={11} fill="#fff" fillOpacity={0.94} />
          <line
            x1={x + 30}
            y1={y + 147}
            x2={x + 54}
            y2={y + 147}
            stroke="#131313"
            strokeWidth={2.4}
            strokeLinecap="round"
          />
        </>
      )}
    </>
  );
}

/** Results: three finished cards, fanned like a hand, that spread wider while the pointer is on them. */
function ResultsArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const turn = on ? 16 : 9;
  const origin = `${HAND.x}px ${HAND.y}px`;

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      {[-1, 1].map((side) => (
        <g key={side} className="hs-swing" style={{ transform: `rotate(${side * turn}deg)`, transformOrigin: origin }}>
          <ResultCard id={id} />
        </g>
      ))}
      <g className="hs-swing" style={{ transform: `translateY(${on ? -8 : 0}px)` }}>
        <ResultCard id={id} front />
      </g>
    </svg>
  );
}

const STEPS = [
  { x: 40, y: 180 },
  { x: 116, y: 130 },
  { x: 192, y: 80 },
  { x: 268, y: 30 },
];
const STEP_HALF = 22;
const BEND = 12;
/** Each rail leaves a step from its right side and climbs into the next one from below, round one soft corner. */
const RAILS = STEPS.slice(1).map((to, index) => {
  const from = STEPS[index];
  const corner = Array.from({ length: 7 }, (_, step) => {
    const deg = 90 - step * 15;
    return [to.x - BEND + Math.cos(deg * RAD) * BEND, from.y - BEND + Math.sin(deg * RAD) * BEND];
  });
  return dotsAlong([[from.x + STEP_HALF + 6, from.y], ...corner, [to.x, to.y + STEP_HALF + 6]], 8);
});

/** Workflows: steps climbing to the right. A light runs the rails, each step it reaches is done, the third waits for you. */
function WorkflowsArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const { at } = usePlay(on, 1400, 1800, 1);
  const railShare = (index: number) => (at < 0 || index > 1 ? -1 : (at - index * 0.5) / 0.5);

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      {RAILS.map((rail, index) =>
        rail.map(({ x, y, t }) => (
          <circle
            key={`${index}-${t}`}
            className="hs-dot"
            cx={x}
            cy={y}
            r={2}
            fill="#fff"
            fillOpacity={t <= railShare(index) + 0.0001 ? 0.84 : 0.12}
          />
        )),
      )}
      {STEPS.map(({ x, y }, index) => {
        const done = at >= 0 && (index === 0 || (index === 1 && at >= 0.5));
        const waits = index === 2 && at >= 1;
        return (
          <g key={index}>
            <rect
              x={x - STEP_HALF}
              y={y - STEP_HALF}
              width={STEP_HALF * 2}
              height={STEP_HALF * 2}
              rx={14}
              fill={`url(#${id}-face)`}
              filter={`url(#${id}-cap)`}
            />
            <rect
              x={x - STEP_HALF + 0.5}
              y={y - STEP_HALF + 0.5}
              width={STEP_HALF * 2 - 1}
              height={STEP_HALF * 2 - 1}
              rx={13.5}
              fill="none"
              stroke={`url(#${id}-edge)`}
            />
            <circle
              className="hs-fade"
              cx={x}
              cy={y}
              r={3}
              fill="#fff"
              fillOpacity={0.24}
              opacity={done || waits ? 0 : 1}
            />
            <path
              className="hs-draw"
              d={`M${x - 7} ${y + 0.5} L${x - 2} ${y + 5.5} L${x + 7.5} ${y - 5}`}
              pathLength={1}
              fill="none"
              stroke="#fff"
              strokeOpacity={0.94}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={1}
              strokeDashoffset={done ? 0 : 1}
            />
            {index === 2 && (
              <g className="hs-fade" opacity={waits ? 1 : 0}>
                <circle className={on ? 'hs-halo' : undefined} cx={x} cy={y} r={11} fill={AMBER} fillOpacity={0.22} />
                <circle cx={x} cy={y} r={5} fill={AMBER} />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const DIAL = { x: 150, y: 244, r: 98 };
const DIAL_ANGLES = Array.from({ length: 39 }, (_, index) => -166 + index * 4);
const DIAL_STOPS = [-130, -94, -58, -22];
/** Past this the agent acts on its own: the scale lights amber there. */
const DIAL_AMBER = -40;

/** Control: a big knob rising from the foot of the tile, its scale lit up to the mark, amber at the top of its range. */
function ControlArt({ on }: ArtProps) {
  const id = useId().replace(/:/g, '');
  const { at, from } = useStop(on, DIAL_STOPS.length, 1300, 1);
  const mark = DIAL_STOPS[at];
  const was = DIAL_STOPS[from];
  const lightOf = (deg: number) => (deg > DIAL_AMBER ? AMBER : '#fff');

  return (
    <svg viewBox="0 0 300 230" className="hs-art" aria-hidden>
      <Material id={id} />
      {[0, 1, 2].map((row) =>
        DIAL_ANGLES.map((deg) => {
          const [x, y] = polar(DIAL.x, DIAL.y, 146 + row * 14, deg);
          const lit = deg <= mark + 0.01;
          return (
            <circle
              key={`${row}-${deg}`}
              className="hs-dot"
              cx={x}
              cy={y}
              r={2 - 0.45 * row}
              fill={lit ? lightOf(deg) : '#fff'}
              fillOpacity={round(lit ? 0.62 * (1 - row / 4) ** 1.4 : 0.1 * (1 - row / 4))}
              style={delay(passAt(deg, was, mark, row + 1))}
            />
          );
        }),
      )}
      {DIAL_ANGLES.map((deg, index) => {
        const lit = deg <= mark + 0.01;
        const [x1, y1] = polar(DIAL.x, DIAL.y, 110, deg);
        const [x2, y2] = polar(DIAL.x, DIAL.y, index % 9 === 0 ? 132 : 122, deg);
        return (
          <line
            key={deg}
            className="hs-tick"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={lit ? lightOf(deg) : '#fff'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeOpacity={lit ? 0.84 : 0.12}
            style={delay(passAt(deg, was, mark))}
          />
        );
      })}
      <circle cx={DIAL.x} cy={DIAL.y} r={DIAL.r} fill={`url(#${id}-face)`} filter={`url(#${id}-lift)`} />
      <circle cx={DIAL.x} cy={DIAL.y} r={DIAL.r - 0.5} fill="none" stroke={`url(#${id}-edge)`} />
      <g className="hs-turn" style={{ transform: `rotate(${mark}deg)`, transformOrigin: `${DIAL.x}px ${DIAL.y}px` }}>
        {Array.from({ length: 90 }, (_, index) => {
          const [x1, y1] = polar(DIAL.x, DIAL.y, 82, index * 4);
          const [x2, y2] = polar(DIAL.x, DIAL.y, 90, index * 4);
          return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeOpacity={0.08} />;
        })}
        <line
          x1={DIAL.x + 58}
          y1={DIAL.y}
          x2={DIAL.x + 76}
          y2={DIAL.y}
          stroke="#fff"
          strokeOpacity={0.94}
          strokeWidth={5}
          strokeLinecap="round"
        />
      </g>
      <circle cx={DIAL.x} cy={DIAL.y} r={50} fill={`url(#${id}-sunk)`} />
      <circle cx={DIAL.x} cy={DIAL.y} r={49.5} fill="none" stroke={`url(#${id}-lip)`} />
    </svg>
  );
}

const ART: Record<string, ComponentType<ArtProps>> = {
  Chat: ChatArt,
  Voice: VoiceArt,
  Working: WorkingArt,
  Answers: AnswersArt,
  Results: ResultsArt,
  Checks: ChecksArt,
  Workflows: WorkflowsArt,
  Control: ControlArt,
};

/** Shelves with too few parts to browse wait off the grid. */
const BROWSABLE = SHELVES.filter((shelf) => shelf.items.length >= 3);

function ShelfTile({ name, count }: { name: string; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const Art = ART[name];
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // With no pointer to rest on it, a drawing plays one round when it first comes into view.
  useEffect(() => {
    const node = ref.current;
    if (!node || still() || !window.matchMedia('(hover: none)').matches) return;
    let timer = 0;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        setOn(true);
        timer = window.setTimeout(() => setOn(false), 3000);
      },
      { threshold: 0.6 },
    );
    watch.observe(node);
    return () => {
      watch.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      ref={ref}
      onPointerEnter={(event) => event.pointerType !== 'touch' && !still() && setOn(true)}
      onPointerLeave={(event) => event.pointerType !== 'touch' && setOn(false)}
      onFocus={() => !still() && setOn(true)}
      onBlur={() => setOn(false)}
    >
      <SiteLink
        href="/parts/"
        className="flex h-full flex-col overflow-hidden rounded-[24px] bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] outline-none transition-shadow duration-200 hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] focus-visible:shadow-[0_0_0_2px_rgba(255,255,255,0.5)] sm:rounded-[28px]"
      >
        <div className="px-4 pt-4 sm:px-6 sm:pt-6">
          <h3 className="text-[17px] font-medium leading-[1.25] tracking-[-0.015em] text-ink sm:text-[20px]">{name}</h3>
          <p className="mt-0.5 text-[14px] leading-[20px] text-soft sm:text-[15px]">
            {count} {count === 1 ? 'part' : 'parts'}
          </p>
        </div>
        <div className="mt-auto pt-4 sm:pt-6">{Art ? <Art on={on} /> : <div className="aspect-[300/230]" />}</div>
      </SiteLink>
    </div>
  );
}

/** Every shelf of the library as a tile with its own drawing, under the bento. */
export function HomeShelves() {
  return (
    <section className="mx-auto mt-28 max-w-[1240px] sm:mt-36">
      <h2 className="max-w-[600px] text-balance text-[28px] font-medium leading-[1.2] tracking-[-0.025em] sm:text-[34px]">
        <span className="text-ink">Browse by moment.</span>{' '}
        <span className="text-soft">From the first question to the final check.</span>
      </h2>
      <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {BROWSABLE.map((shelf) => (
          <ShelfTile key={shelf.name} name={shelf.name} count={shelf.items.length} />
        ))}
      </div>
    </section>
  );
}
