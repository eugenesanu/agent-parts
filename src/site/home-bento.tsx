'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

import { buttonLook } from '@/parts/kit/ui';

import { SiteLink } from './shell';

import './home-bento.css';

const AMBER = '#f5b544';
/** How long a cap or knob takes to reach its next stop, in ms. The lights behind it follow the same curve. */
const MOVE = 900;
/** How much later each row of dots lights than the row inside it, in ms. */
const LAG = 90;

// Rounded, so the server and the browser, whose maths can differ in the last digit, draw the same picture.
const round = (value: number) => Math.round(value * 100) / 100;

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

/**
 * The raised body every picture shares: the knobs’ and faders’ face, shadow and lit edge. The shadows work in sRGB: in
 * the default linearRGB the dark face is cut to four shades on its way through the filter, and shows as bands.
 */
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
      <filter id={`${id}-lift`} x="-40%" y="-40%" width="180%" height="200%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#000" floodOpacity="0.55" />
      </filter>
      <filter id={`${id}-cap`} x="-40%" y="-40%" width="180%" height="220%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#000" floodOpacity="0.6" />
      </filter>
    </defs>
  );
}

/** The run of actions along the top, one dot every step, off both sides of the picture. */
const TRACK = Array.from({ length: 38 }, (_, index) => 4 + index * 16);
const TRACK_Y = 44;
/** Where the risky action stops and waits, over the gap between the keys; and where it goes once it is answered. */
const GATE = 300;
const ONWARD = 468;
const KEY_WIDE = 200;
const KEY_TALL = 70;
const KEY_Y = 172;
const KEYS = [
  { word: 'Approve', x: 80 },
  { word: 'Decline', x: 320 },
];
const RULER = Array.from({ length: 21 }, (_, index) => index * (KEY_WIDE / 20));
const RULER_Y = KEY_Y + KEY_TALL + 28;
const SPAN_ROWS = [0, 1, 2, 3, 4, 5];

/**
 * A run of actions. The small ones pass on their own; the risky one stops over two keys of the same size and waits,
 * amber, until a press lets it go on. Under each key a ruler and its rows of dots show the two are equal.
 */
function FairKeys() {
  const id = useId().replace(/:/g, '');
  const ref = useRef<SVGSVGElement>(null);
  const { at, from } = useStops(ref, 3, 2400);
  const head = at === 2 ? ONWARD : GATE;
  const was = from === 2 ? ONWARD : GATE;
  const waits = at === 0;
  const pressed = at === 1;

  return (
    <svg ref={ref} viewBox="0 0 600 400" className="hb-art" aria-hidden>
      <Material id={id} />
      {[-1, 0, 1].map((row) =>
        TRACK.map((x) => {
          const lit = x <= head + 0.01;
          const side = row !== 0;
          return (
            <circle
              key={`${row}-${x}`}
              className="hb-light"
              cx={x}
              cy={TRACK_Y + row * 14}
              r={side ? 1.4 : 2}
              fill="#fff"
              fillOpacity={lit ? (side ? 0.22 : 0.62) : side ? 0.05 : 0.1}
              style={delay(passAt(x, was, head, side ? 1 : 0))}
            />
          );
        }),
      )}

      <line
        className="hb-light"
        x1={GATE}
        y1={TRACK_Y + 30}
        x2={GATE}
        y2={KEY_Y - 12}
        stroke={waits ? AMBER : '#fff'}
        strokeOpacity={waits ? 0.7 : 0.12}
        strokeWidth={1.5}
        strokeDasharray="2 6"
        strokeLinecap="round"
      />

      <g className="hb-slide" style={{ transform: `translateX(${head}px)` }}>
        <g key={waits ? 'arrives' : 'answered'} className={waits ? 'hb-arrive' : undefined}>
          <circle cx={0} cy={TRACK_Y} r={22} fill={`url(#${id}-face)`} filter={`url(#${id}-cap)`} />
          <circle cx={0} cy={TRACK_Y} r={21.5} fill="none" stroke={`url(#${id}-edge)`} />
          <circle
            className="hb-light"
            cx={0}
            cy={TRACK_Y}
            r={7}
            fill={waits ? AMBER : '#fff'}
            fillOpacity={waits ? 1 : 0.94}
          />
        </g>
      </g>

      {KEYS.map((key, index) => {
        const down = pressed && index === 0;
        return (
          <g key={key.word}>
            <g className="hb-press" style={{ transform: `translateY(${down ? 3 : 0}px)` }}>
              <rect
                x={key.x}
                y={KEY_Y}
                width={KEY_WIDE}
                height={KEY_TALL}
                rx={18}
                fill={`url(#${id}-face)`}
                filter={`url(#${id}-${down ? 'cap' : 'lift'})`}
              />
              <rect
                className="hb-light"
                x={key.x + 0.5}
                y={KEY_Y + 0.5}
                width={KEY_WIDE - 1}
                height={KEY_TALL - 1}
                rx={17.5}
                fill="none"
                stroke={down ? '#fff' : `url(#${id}-edge)`}
                strokeOpacity={down ? 0.3 : 1}
              />
              <text
                className="hb-key"
                x={key.x + KEY_WIDE / 2}
                y={KEY_Y + KEY_TALL / 2}
                textAnchor="middle"
                dominantBaseline="central"
                data-on={down}
              >
                {key.word}
              </text>
            </g>
            {RULER.map((step, tick) => {
              const end = tick === 0 || tick === RULER.length - 1;
              return (
                <line
                  key={step}
                  x1={key.x + step}
                  y1={RULER_Y}
                  x2={key.x + step}
                  y2={RULER_Y + (end ? 22 : 12)}
                  stroke="#fff"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeOpacity={end ? 0.84 : 0.24}
                />
              );
            })}
            {SPAN_ROWS.map((row) =>
              RULER.map((step) => (
                <circle
                  key={`${row}-${step}`}
                  cx={key.x + step}
                  cy={RULER_Y + 40 + row * 14}
                  r={round(1.8 - row * 0.2)}
                  fill="#fff"
                  fillOpacity={round(0.3 * (1 - row / 6) ** 1.6)}
                />
              )),
            )}
          </g>
        );
      })}
    </svg>
  );
}

// The scale runs the whole width of the picture, so it starts and ends where the cardâs words do.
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
/** One step of the dot grid, across and up. The columns run the whole width of the picture, like the cardâs words. */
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
          title="Rules built into every part"
          lead="Only the risky action stops and waits for you."
          rest="Approve and Decline are always the same size, so nothing pushes you toward yes."
        >
          <FairKeys />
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
