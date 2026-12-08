'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

import { buttonLook } from '@/parts/kit/ui';

import { SiteLink } from './shell';
import { SHELVES } from './shelves';

import './home-bento.css';

const RAD = Math.PI / 180;
/** How long a cap or knob takes to reach its next stop, in ms. The lights behind it follow the same curve. */
const MOVE = 900;
/** How much later each row of dots lights than the row inside it, in ms. */
const LAG = 90;

// Rounded, so the server and the browser, whose sines differ in the last digit, draw the same picture.
const round = (value: number) => Math.round(value * 100) / 100;
const polar = (cx: number, cy: number, r: number, deg: number) => [
  round(cx + Math.cos(deg * RAD) * r),
  round(cy + Math.sin(deg * RAD) * r),
];

/** Steps through `count` stops while the picture is on screen. Reduced motion keeps it on its first stop. */
function useStops(ref: RefObject<Element | null>, count: number, every: number) {
  const [stop, setStop] = useState({ at: 0, from: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    const watch = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) {
        timer = window.setInterval(() => setStop(({ at }) => ({ at: (at + 1) % count, from: at })), every);
      }
    });
    watch.observe(node);
    return () => {
      watch.disconnect();
      window.clearInterval(timer);
    };
  }, [ref, count, every]);
  return stop;
}

/**
 * When a light at `spot` changes as the mark travels from `from` to `to`: the moment the mark passes it. The mark moves
 * on the house ease-out curve, so the light waits for the same share of the move.
 */
export function passAt(spot: number, from: number, to: number, row = 0) {
  if (from === to || (spot - from) * (spot - to) > 0) return row * LAG;
  const share = Math.abs(spot - from) / Math.abs(to - from);
  return (1 - (1 - share) ** (1 / 5)) * MOVE * 0.9 + row * LAG;
}

export const delay = (ms: number): CSSProperties => ({
  transitionDelay: `${Math.round(ms)}ms`,
});

/** The raised body every picture shares: the knobs' and faders' face, shadow and lit edge. */
export function Material({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#272727" />
        <stop offset="0.5" stopColor="#1c1c1c" />
        <stop offset="1" stopColor="#141414" />
      </linearGradient>
      <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0.07" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
      </linearGradient>
      <linearGradient id={`${id}-sunk`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0f0f0f" />
        <stop offset="1" stopColor="#1a1a1a" />
      </linearGradient>
      <linearGradient id={`${id}-lip`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.6" />
        <stop offset="0.55" stopColor="#fff" stopOpacity="0.03" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.08" />
      </linearGradient>
      <filter id={`${id}-lift`} x="-40%" y="-40%" width="180%" height="200%">
        <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#000" floodOpacity="0.55" />
      </filter>
      <filter id={`${id}-cap`} x="-40%" y="-40%" width="180%" height="220%">
        <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#000" floodOpacity="0.6" />
      </filter>
    </defs>
  );
}

const SHELF_ANGLES = SHELVES.map((_, index) => -152 + index * (124 / Math.max(1, SHELVES.length - 1)));
const DIAL_STEP = 124 / Math.max(1, SHELVES.length - 1) / 8;
/** How many ticks run on past each end of the shelves: enough to go round the knob until the foot of the card cuts them. */
const DIAL_PAST = 21;
const DIAL_TICKS = Array.from(
  { length: 8 * (SHELVES.length - 1) + 1 + 2 * DIAL_PAST },
  (_, index) => SHELF_ANGLES[0] + (index - DIAL_PAST) * DIAL_STEP,
);
const DIAL_FOOT = 400;

/** A knob rising from the bottom of the card, turning from shelf to shelf. Its face counts the parts on that shelf. */
function ShelfDial() {
  const id = useId().replace(/:/g, '');
  const ref = useRef<SVGSVGElement>(null);
  const { at, from } = useStops(ref, SHELVES.length, 2400);
  const [cx, cy] = [300, 296];
  const mark = SHELF_ANGLES[at];
  const was = SHELF_ANGLES[from];
  const shelf = SHELVES[at];
  const count = shelf.items.length;

  return (
    <svg ref={ref} viewBox={`0 0 600 ${DIAL_FOOT}`} className="hb-art" aria-hidden>
      <Material id={id} />
      {[0, 1, 2].map((row) => {
        const far = row / 4;
        const r = 210 + 14 * row;
        return DIAL_TICKS.map((deg) => {
          const [x, y] = polar(cx, cy, r, deg);
          if (y > DIAL_FOOT + 2) return null;
          const lit = deg <= mark + 0.01;
          return (
            <circle
              key={`${row}-${deg}`}
              className="hb-light"
              cx={x}
              cy={y}
              r={2 - 0.45 * row}
              fill="#fff"
              fillOpacity={round(lit ? 0.62 * (1 - far) ** 1.4 : 0.1 * (1 - far))}
              style={delay(passAt(deg, was, mark, row + 1))}
            />
          );
        });
      })}
      {DIAL_TICKS.map((deg, index) => {
        const step = index - DIAL_PAST;
        const major = step >= 0 && step <= 8 * (SHELVES.length - 1) && step % 8 === 0;
        const [x1, y1] = polar(cx, cy, 172, deg);
        const [x2, y2] = polar(cx, cy, major ? 196 : 186, deg);
        if (y1 > DIAL_FOOT + 2) return null;
        return (
          <line
            key={deg}
            className="hb-light"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#fff"
            strokeWidth={2}
            strokeLinecap="round"
            strokeOpacity={deg <= mark + 0.01 ? 0.84 : 0.12}
            style={delay(passAt(deg, was, mark))}
          />
        );
      })}
      {SHELVES.map((item, index) => {
        const deg = SHELF_ANGLES[index];
        const [x, y] = polar(cx, cy, 262, deg);
        const anchor = deg < -100 ? 'end' : deg > -80 ? 'start' : 'middle';
        return (
          <text
            key={item.name}
            className="hb-label"
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="middle"
            data-on={index === at}
          >
            {item.name}
          </text>
        );
      })}

      <circle cx={cx} cy={cy} r={150} fill={`url(#${id}-face)`} filter={`url(#${id}-lift)`} />
      <circle cx={cx} cy={cy} r={149.5} fill="none" stroke={`url(#${id}-edge)`} />
      <g
        className="hb-turn"
        style={{
          transform: `rotate(${mark}deg)`,
          transformOrigin: `${cx}px ${cy}px`,
        }}
      >
        {Array.from({ length: 120 }, (_, index) => {
          const [x1, y1] = polar(cx, cy, 132, index * 3);
          const [x2, y2] = polar(cx, cy, 142, index * 3);
          return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeOpacity={0.08} />;
        })}
        <line
          x1={cx + 96}
          y1={cy}
          x2={cx + 120}
          y2={cy}
          stroke="#fff"
          strokeOpacity={0.94}
          strokeWidth={5}
          strokeLinecap="round"
        />
      </g>
      <circle cx={cx} cy={cy} r={86} fill={`url(#${id}-sunk)`} />
      <circle cx={cx} cy={cy} r={85.5} fill="none" stroke={`url(#${id}-lip)`} />
      <text
        key={`n-${at}`}
        className="hb-count hb-swap"
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {count}
      </text>
      <text
        key={`w-${at}`}
        className="hb-unit hb-swap"
        x={cx}
        y={cy + 24}
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {count === 1 ? 'part' : 'parts'}
      </text>
    </svg>
  );
}

// The scale runs the whole width of the picture, so it starts and ends where the card’s words do.
const SWITCH_TICKS = Array.from({ length: 61 }, (_, index) => round(1 + (index * 458) / 60));
const SWITCH_STOPS = [SWITCH_TICKS[10], SWITCH_TICKS[50]];

/** A fader with two stops, code and prompt, sliding from one to the other. */
function CodeOrPrompt() {
  const id = useId().replace(/:/g, '');
  const ref = useRef<SVGSVGElement>(null);
  const { at, from } = useStops(ref, 2, 2600);
  const cap = SWITCH_STOPS[at];
  const was = SWITCH_STOPS[from];
  const words = ['Code', 'Prompt'];

  return (
    <svg ref={ref} viewBox="0 0 460 113" className="hb-art" aria-hidden>
      <Material id={id} />
      {words.map((word, index) => (
        <text
          key={word}
          className="hb-label"
          x={SWITCH_STOPS[index]}
          y={22}
          textAnchor="middle"
          dominantBaseline="middle"
          data-on={index === at}
        >
          {word}
        </text>
      ))}
      <rect x={0} y={53} width={460} height={12} rx={6} fill={`url(#${id}-sunk)`} />
      <rect x={0.5} y={53.5} width={459} height={11} rx={5.5} fill="none" stroke={`url(#${id}-lip)`} />
      {SWITCH_TICKS.map((x, index) => (
        <line
          key={x}
          className="hb-light"
          x1={x}
          y1={90}
          x2={x}
          y2={index % 10 === 0 ? 112 : 102}
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
          strokeOpacity={x <= cap ? 0.84 : 0.12}
          style={delay(passAt(x, was, cap))}
        />
      ))}
      <g className="hb-slide" style={{ transform: `translateX(${cap}px)` }}>
        <rect x={-34} y={42} width={68} height={34} rx={10} fill={`url(#${id}-face)`} filter={`url(#${id}-cap)`} />
        <rect x={-33.5} y={42.5} width={67} height={33} rx={9.5} fill="none" stroke={`url(#${id}-edge)`} />
        {[-14, -9, 9, 14].map((x) => (
          <line key={x} x1={x} y1={50} x2={x} y2={68} stroke="#fff" strokeOpacity={0.08} />
        ))}
        <line x1={0} y1={50} x2={0} y2={68} stroke="#fff" strokeOpacity={0.94} strokeWidth={3} strokeLinecap="round" />
      </g>
    </svg>
  );
}

const WAVE = [
  3, 4, 3, 5, 6, 4, 3, 2, 3, 4, 5, 7, 6, 5, 7, 8, 6, 4, 5, 6, 5, 3, 4, 5, 6, 7, 5, 4, 3, 5, 6, 8, 7, 5, 4, 3, 4, 5, 4,
  3, 2, 3, 4, 3, 2, 2, 3, 2, 3,
];
/** One step of the dot grid, across and up. The columns run the whole width of the picture, like the card’s words. */
const GRID = 456 / (WAVE.length - 1);
const COLUMNS = WAVE.map((_, index) => round(2 + index * GRID));
const STATES = [
  { name: 'Asking', column: 6 },
  { name: 'Working', column: 24 },
  { name: 'Done', column: 42 },
];

/** A part's states on a timeline: the playhead rests on a state, as a still would, then plays on to the next. */
function StateTimeline() {
  const id = useId().replace(/:/g, '');
  const ref = useRef<SVGSVGElement>(null);
  const { at, from } = useStops(ref, STATES.length, 2400);
  const head = COLUMNS[STATES[at].column];
  const was = COLUMNS[STATES[from].column];

  return (
    <svg ref={ref} viewBox="0 0 460 170" className="hb-art" aria-hidden>
      <Material id={id} />
      {WAVE.map((tall, index) => {
        const x = COLUMNS[index];
        return Array.from({ length: tall }, (_, step) => (
          <circle
            key={`${index}-${step}`}
            className="hb-light"
            cx={x}
            cy={round(108 - step * GRID)}
            r={2}
            fill="#fff"
            fillOpacity={round(x <= head + 0.01 ? 0.62 - step * 0.045 : 0.1)}
            style={delay(passAt(x, was, head, 1))}
          />
        ));
      })}
      {COLUMNS.map((x, index) => (
        <line
          key={x}
          className="hb-light"
          x1={x}
          y1={124}
          x2={x}
          y2={STATES.some((state) => state.column === index) ? 144 : 134}
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
          strokeOpacity={x <= head + 0.01 ? 0.84 : 0.12}
          style={delay(passAt(x, was, head))}
        />
      ))}
      {STATES.map((state, index) => (
        <text
          key={state.name}
          className="hb-label"
          x={COLUMNS[state.column]}
          y={166}
          textAnchor="middle"
          data-on={index === at}
        >
          {state.name}
        </text>
      ))}
      <g className="hb-slide" style={{ transform: `translateX(${head}px)` }}>
        <line x1={0} y1={30} x2={0} y2={138} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.5} />
        <rect x={-13} y={6} width={26} height={26} rx={8} fill={`url(#${id}-face)`} filter={`url(#${id}-cap)`} />
        <rect x={-12.5} y={6.5} width={25} height={25} rx={7.5} fill="none" stroke={`url(#${id}-edge)`} />
        <line x1={0} y1={13} x2={0} y2={25} stroke="#fff" strokeOpacity={0.94} strokeWidth={3} strokeLinecap="round" />
      </g>
    </svg>
  );
}

function Card({
  title,
  lead,
  rest,
  big = false,
  children,
}: {
  title: string;
  lead: string;
  rest: string;
  /**
   * The tall card: its picture runs wider than its words and off the foot. The others keep theirs as wide as the
   * words, with the same gap under it as beside it.
   */
  big?: boolean;
  children: ReactNode;
}) {
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-[28px] bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] ${big ? 'lg:row-span-2' : ''}`}
    >
      <div className="px-7 pt-8 sm:px-9 sm:pt-10">
        <h3 className="text-[22px] font-medium leading-[1.2] tracking-[-0.02em] text-ink sm:text-[24px]">{title}</h3>
        <p className="mt-3 max-w-[460px] text-pretty text-[16px] leading-[25px] text-soft">
          {lead} {rest}
        </p>
      </div>
      <div className={`mt-auto pt-8 ${big ? 'px-4 sm:px-8 lg:pt-14' : 'px-7 pb-7 sm:px-9 sm:pb-9'}`}>{children}</div>
    </article>
  );
}

/** What the library is for and how it is used: a lead, then three cards, each with a picture in the knobs' style. */
export function HomeBento() {
  return (
    <section className="mx-auto mt-28 max-w-[1240px] sm:mt-36">
      <h2 className="max-w-[600px] text-balance text-[28px] font-medium leading-[1.2] tracking-[-0.025em] sm:text-[34px]">
        <span className="text-ink">Agent Parts</span>{' '}
        <span className="text-soft">is the screen around an agent, in parts you drop into your own product.</span>
      </h2>
      <SiteLink href="/introduction/" {...buttonLook({ size: 'large' }, 'mt-7')}>
        Read the introduction
      </SiteLink>

      <div className="mt-10 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card
          big
          title="A part for every moment"
          lead="Asking, working, answering, checking, handing over."
          rest="Each part comes with every state it goes through."
        >
          <ShelfDial />
        </Card>
        <Card
          title="Take it as code or as a prompt"
          lead="Copy the React and CSS into your app."
          rest="Or copy the prompt, and your coding agent builds it in your stack."
        >
          <CodeOrPrompt />
        </Card>
        <Card
          title="Every state, still or playing"
          lead="Open any state as a still for a deck."
          rest="Or play it from the start and record it."
        >
          <StateTimeline />
        </Card>
      </div>
    </section>
  );
}
