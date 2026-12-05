'use client';

// Made-up posters for the demo, painted as riso prints: two inks printed one after the other on tinted paper, darker
// where they overlap (multiply), the second ink a little off register, halftone dots, and paper grain from two small
// repeating patterns. Nothing here moves, so the blend and the patterns cost nothing after the first paint.

import { memo, useId, type ReactNode } from 'react';

export type PosterDesign = 'sun' | 'stack' | 'arcs' | 'letters';

export interface PosterSpec {
  design: PosterDesign;
  paper: string;
  /** The two inks, in the order they are printed. */
  inks: [string, string];
  /** How far the second ink landed from the first, in poster units (the poster is 200 across). */
  drift: [number, number];
  /** 0 to 3: where the parts of the picture sit. Variations move it. */
  turn: number;
  /** Degrees the type is turned, for the strong variations. */
  tilt?: number;
}

export const INK = {
  pink: '#ff48b0',
  blue: '#0078bf',
  federal: '#3d5588',
  orange: '#ff6c2f',
  yellow: '#ffe800',
  teal: '#00838a',
  red: '#ff665e',
  purple: '#765ba7',
  green: '#00a95c',
  sunflower: '#ffb511',
  black: '#2e2a27',
};

export const PAPER = {
  cream: '#f3ece0',
  natural: '#efe9dc',
  cool: '#e9ede6',
  butter: '#f4e9cc',
  blush: '#f5e3dc',
};

const FIBRE = '#2a211a';
const TYPE = { fontFamily: 'inherit', fontWeight: 800 } as const;

function PosterArt({ spec }: { spec: PosterSpec }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const a = spec.inks[0];
  const ref = (name: string) => `url(#${id}-${name})`;

  return (
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden style={{ isolation: 'isolate' }}>
      <defs>
        <Dots id={`${id}-a1`} ink={a} r={1.15} turn={30} />
        <Dots id={`${id}-a2`} ink={a} r={0.8} turn={30} />
        <Dots id={`${id}-a3`} ink={a} r={0.45} turn={30} />
        {/* Paper grain: specks of paper where the ink missed, and darker fibres. Two sizes that never line up. */}
        <pattern id={`${id}-fleck`} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1.2" cy="2.1" r="0.5" fill={spec.paper} fillOpacity="0.6" />
          <circle cx="4.7" cy="0.9" r="0.38" fill={FIBRE} fillOpacity="0.14" />
          <circle cx="3.2" cy="5.4" r="0.55" fill={spec.paper} fillOpacity="0.45" />
          <circle cx="6.1" cy="3.9" r="0.32" fill={FIBRE} fillOpacity="0.12" />
          <circle cx="0.5" cy="6.3" r="0.4" fill={spec.paper} fillOpacity="0.4" />
        </pattern>
        <pattern id={`${id}-tooth`} width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(17)">
          <circle cx="2.5" cy="8.2" r="0.45" fill={spec.paper} fillOpacity="0.55" />
          <circle cx="7.9" cy="3.1" r="0.62" fill={spec.paper} fillOpacity="0.35" />
          <circle cx="9.6" cy="9.4" r="0.36" fill={FIBRE} fillOpacity="0.12" />
          <circle cx="5.2" cy="5.8" r="0.3" fill={FIBRE} fillOpacity="0.1" />
        </pattern>
      </defs>

      <rect width="200" height="200" fill={spec.paper} />
      {DESIGNS[spec.design](spec, ref)}
      <rect width="200" height="200" fill={ref('fleck')} />
      <rect width="200" height="200" fill={ref('tooth')} />
    </svg>
  );
}

export const Poster = memo(PosterArt);

function Dots({ id, ink, r, turn }: { id: string; ink: string; r: number; turn: number }) {
  return (
    <pattern id={id} width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform={`rotate(${turn})`}>
      <circle cx="1.7" cy="1.7" r={r} fill={ink} />
    </pattern>
  );
}

/** One ink's layer: it darkens what is printed under it, as ink on ink does. */
function Ink({ drift, children }: { drift?: [number, number]; children: ReactNode }) {
  return (
    <g style={{ mixBlendMode: 'multiply' }} transform={drift ? `translate(${drift[0]} ${drift[1]})` : undefined}>
      {children}
    </g>
  );
}

type Ref = (name: string) => string;

const DESIGNS: Record<PosterDesign, (spec: PosterSpec, ref: Ref) => ReactNode> = {
  /** A pink sun going down behind blue hills. */
  sun: (spec, ref) => {
    const [sx, sy] = [
      [128, 84],
      [102, 94],
      [148, 70],
      [116, 102],
    ][spec.turn % 4]!;
    return (
      <>
        <Ink>
          <circle cx={sx} cy={sy} r="66" fill={ref('a3')} />
          <circle cx={sx} cy={sy} r="57" fill={ref('a2')} />
          <circle cx={sx} cy={sy} r="45" fill={spec.inks[0]} />
          <path d="M0 168C46 148 92 156 128 170S182 188 200 174V200H0Z" fill={spec.inks[0]} />
        </Ink>
        <Ink drift={spec.drift}>
          <path d="M0 126C36 110 74 108 108 124S168 148 200 118V200H0Z" fill={spec.inks[1]} />
          <g transform={`rotate(${spec.tilt ?? 0} 100 40)`}>
            <text x="14" y="36" fontSize="27" letterSpacing="-1" fill={spec.inks[1]} style={TYPE}>
              Open day
            </text>
            <text x="15" y="49" fontSize="7.6" fill={spec.inks[1]} style={{ ...TYPE, fontWeight: 600 }}>
              Sat 14 March · 10:00–16:00
            </text>
          </g>
        </Ink>
        <text x="14" y="142" fontSize="7.6" fill={spec.paper} style={{ ...TYPE, fontWeight: 700 }}>
          Okapi Print Studio
        </text>
      </>
    );
  },

  /** OPEN over DAY, so tight the two inks print over each other where they touch. */
  stack: (spec, ref) => {
    const [cx, cy] = [
      [156, 34],
      [154, 176],
      [44, 176],
      [104, 178],
    ][spec.turn % 4]!;
    const tilt = spec.tilt ?? 0;
    return (
      <>
        <Ink>
          <g transform={`rotate(${tilt} 100 100)`}>
            <text
              x="10"
              y="92"
              fontSize="86"
              textLength="180"
              lengthAdjust="spacingAndGlyphs"
              fill={spec.inks[0]}
              style={{ ...TYPE, fontWeight: 900 }}
            >
              OPEN
            </text>
          </g>
          <rect x="-4" y="158" width="208" height="14" fill={ref('a3')} />
          <rect x="-4" y="172" width="208" height="14" fill={ref('a2')} />
          <rect x="-4" y="186" width="208" height="18" fill={ref('a1')} />
        </Ink>
        <Ink drift={spec.drift}>
          <g transform={`rotate(${tilt} 100 100)`}>
            <text
              x="10"
              y="148"
              fontSize="86"
              textLength="180"
              lengthAdjust="spacingAndGlyphs"
              fill={spec.inks[1]}
              style={{ ...TYPE, fontWeight: 900 }}
            >
              DAY
            </text>
          </g>
          <text x="12" y="20" fontSize="7.6" fill={spec.inks[1]} style={{ ...TYPE, fontWeight: 700 }}>
            Okapi Print Studio
          </text>
          <circle cx={cx} cy={cy} r="19" fill={spec.inks[1]} />
        </Ink>
        <text
          x={cx! + spec.drift[0]}
          y={cy! + spec.drift[1] + 3.6}
          fontSize="10.5"
          textAnchor="middle"
          fill={spec.paper}
          style={TYPE}
        >
          14.3
        </text>
      </>
    );
  },

  /** Teal arcs rising over a yellow sun. */
  arcs: (spec, ref) => {
    const cx = [100, 76, 124, 100][spec.turn % 4]!;
    const disc = [58, 50, 64, 46][spec.turn % 4];
    return (
      <>
        <Ink>
          <rect x="-4" y="64" width="208" height="12" fill={ref('a3')} />
          <rect x="-4" y="76" width="208" height="12" fill={ref('a2')} />
          <circle cx={cx} cy="132" r={disc} fill={spec.inks[0]} />
          <rect x="-4" y="176" width="208" height="28" fill={spec.inks[0]} />
        </Ink>
        <Ink drift={spec.drift}>
          {[30, 50, 70, 90, 110].map((radius) => (
            <path
              key={radius}
              d={`M${cx - radius} 204A${radius} ${radius} 0 0 1 ${cx + radius} 204`}
              fill="none"
              stroke={spec.inks[1]}
              strokeWidth="10"
            />
          ))}
          <g transform={`rotate(${spec.tilt ?? 0} 100 30)`}>
            <text x="14" y="32" fontSize="21" letterSpacing="-0.6" fill={spec.inks[1]} style={TYPE}>
              OPEN DAY
            </text>
            <text x="186" y="32" fontSize="21" textAnchor="end" fill={spec.inks[1]} style={TYPE}>
              14.03
            </text>
            <text x="15" y="45" fontSize="7.6" fill={spec.inks[1]} style={{ ...TYPE, fontWeight: 600 }}>
              Okapi Print Studio
            </text>
          </g>
        </Ink>
      </>
    );
  },

  /** A red O and a purple P, the studio's letters, crossing. */
  letters: (spec, ref) => {
    const [ox, oy] = [
      [76, 88],
      [84, 96],
      [68, 80],
      [92, 84],
    ][spec.turn % 4]!;
    return (
      <>
        <Ink>
          <circle cx={ox} cy={oy} r="36" fill={ref('a3')} />
          <circle cx={ox} cy={oy} r="48" fill="none" stroke={spec.inks[0]} strokeWidth="24" />
        </Ink>
        <Ink drift={spec.drift}>
          <g transform={`rotate(${spec.tilt ?? 0} 140 110)`}>
            <text x="94" y="166" fontSize="152" fill={spec.inks[1]} style={{ ...TYPE, fontWeight: 900 }}>
              P
            </text>
          </g>
          <text x="14" y="174" fontSize="20" letterSpacing="-0.6" fill={spec.inks[1]} style={TYPE}>
            Open day
          </text>
          <text x="15" y="187" fontSize="7.6" fill={spec.inks[1]} style={{ ...TYPE, fontWeight: 600 }}>
            Sat 14 March · 10:00–16:00
          </text>
          <text x="186" y="20" fontSize="7.6" textAnchor="end" fill={spec.inks[1]} style={{ ...TYPE, fontWeight: 700 }}>
            Okapi Print Studio
          </text>
        </Ink>
      </>
    );
  },
};
