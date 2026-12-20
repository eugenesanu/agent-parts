'use client';

import { Minus, Plus, RotateCcw, Shuffle } from 'lucide-react';
import { useState, type CSSProperties, type PointerEvent } from 'react';

import {
  Button,
  Chip,
  CORNER_GLOW,
  CornerGlow,
  IconButton,
  Option,
  OptionGroup,
  Shimmer,
  type CornerGlowLook,
  type GlowCorner,
} from '@/parts/kit/ui';

import { CodeBox } from './code-box';
import type { Run } from './highlight';

type Look = Required<CornerGlowLook>;

const PALETTES: { name: string; colours?: string[] }[] = [
  // The kit's own colours, so the code names none.
  { name: 'Voice' },
  { name: 'Ember', colours: ['#ffd166', '#ff8a5c', '#ff5d7a'] },
  { name: 'Tide', colours: ['#5eead4', '#38bdf8', '#818cf8'] },
  { name: 'Moss', colours: ['#f2e27a', '#8fd694', '#3fb8a0'] },
  { name: 'White', colours: ['#8f8f8f', '#f2f2f2', '#8f8f8f'] },
];
const MOST_COLOURS = 4;
const FEWEST_COLOURS = 2;

/** `turn` is how far the icon, drawn for the top left, is turned. */
const CORNERS: { value: GlowCorner; name: string; turn: number }[] = [
  { value: 'top-left', name: 'Top left', turn: 0 },
  { value: 'top-right', name: 'Top right', turn: 90 },
  { value: 'bottom-left', name: 'Bottom left', turn: 270 },
  { value: 'bottom-right', name: 'Bottom right', turn: 180 },
];

/** A small card with one corner lit. */
function CornerIcon({ turn }: { turn: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 18 18"
      className="h-[18px] w-[18px] shrink-0 fill-none stroke-current"
      strokeWidth={2}
      strokeLinecap="round"
    >
      <rect x="2" y="2" width="14" height="14" rx="4.5" opacity="0.22" />
      <path d="M2 10.5v-4A4.5 4.5 0 0 1 6.5 2h4" transform={`rotate(${turn} 9 9)`} />
    </svg>
  );
}

type Amount = 'length' | 'reach' | 'strength' | 'grain' | 'pulse' | 'stroke';
const percent = (value: number) => `${Math.round(value * 100)}%`;
const pixels = (value: number) => `${value}px`;
const AMOUNTS: {
  name: Amount;
  label: string;
  min: number;
  max: number;
  step: number;
  say: (value: number) => string;
}[] = [
  { name: 'length', label: 'Length', min: 60, max: 340, step: 10, say: pixels },
  { name: 'reach', label: 'Reach', min: 10, max: 160, step: 5, say: pixels },
  { name: 'strength', label: 'Strength', min: 0.1, max: 1, step: 0.05, say: percent },
  { name: 'grain', label: 'Grain', min: 0, max: 1, step: 0.05, say: percent },
  { name: 'pulse', label: 'Pulse', min: 3, max: 14, step: 0.5, say: (value) => `${value}s` },
  { name: 'stroke', label: 'Stroke', min: 0.5, max: 4, step: 0.5, say: pixels },
];

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** A hue, as the hex a colour field reads. */
function hexOf(hue: number, saturation: number, light: number) {
  const part = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = light - saturation * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
}

/** Neighbouring hues, so any throw goes together. */
function anyLook(): Look {
  const count = Math.floor(between(FEWEST_COLOURS, MOST_COLOURS + 1));
  const first = between(0, 360);
  const apart = between(24, 52) * (Math.random() < 0.5 ? -1 : 1);
  const amounts = Object.fromEntries(
    AMOUNTS.map(({ name, min, max, step }) => {
      // The quiet middle of each range: nothing that shouts, nothing too faint to see.
      const value = between(min + (max - min) * 0.2, min + (max - min) * 0.75);
      return [name, name === 'stroke' ? CORNER_GLOW.stroke : Number((Math.round(value / step) * step).toFixed(2))];
    }),
  ) as Record<Amount, number>;
  return {
    ...amounts,
    strength: Math.max(amounts.strength, 0.6),
    corner: CORNERS[Math.floor(between(0, CORNERS.length))]?.value ?? CORNER_GLOW.corner,
    colours: Array.from({ length: count }, (_, index) =>
      hexOf((first + apart * index + 720) % 360, between(0.82, 1), between(0.66, 0.76)),
    ),
  };
}

/** The piece as a person would write it: only what differs from the kit's own look is named. */
function codeOf(look: Look, voice: string): Run[] {
  const props: Run[][] = [];
  if (look.corner !== CORNER_GLOW.corner)
    props.push([
      ['k', 'corner'],
      ['', '='],
      ['s', `"${look.corner}"`],
    ]);
  if (look.colours.join() !== voice)
    props.push([
      ['k', 'colours'],
      ['', '={['],
      ...look.colours.flatMap((colour, index): Run[] => [...(index ? [['', ', '] as Run] : []), ['s', `'${colour}'`]]),
      ['', ']}'],
    ]);
  for (const { name } of AMOUNTS)
    if (look[name] !== CORNER_GLOW[name])
      props.push([
        ['k', name],
        ['', '={'],
        ['v', String(look[name])],
        ['', '}'],
      ]);
  const tag: Run[] = [
    ['', '<'],
    ['n', 'CornerGlow'],
  ];
  if (!props.length) return [...tag, ['', ' />']];
  return [...tag, ...props.flatMap((prop): Run[] => [['', '\n  '], ...prop]), ['', '\n/>']];
}

const STEPS = [
  { name: 'Read 14 invoices', time: '08:02' },
  { name: 'Matched 11 to a refund', time: '08:04' },
];

/** The hand stays closed wherever the pointer goes, until the knob is let go. */
function holdKnob(event: PointerEvent) {
  if (event.button !== 0) return;
  const root = document.documentElement;
  const held = new AbortController();
  const drop = () => {
    root.removeAttribute('data-grabbing');
    held.abort();
  };
  root.setAttribute('data-grabbing', '');
  for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, drop, { signal: held.signal });
}

/** The corner glow on a card, the controls that shape it, and the code for what is on screen. */
export function GlowMaker({ voice }: { voice: string[] }) {
  const plain: Look = { ...CORNER_GLOW, colours: voice };
  const [look, setLook] = useState<Look>(plain);
  const [on, setOn] = useState(true);
  const change = (part: Partial<Look>) => setLook((now) => ({ ...now, ...part }));
  const { colours } = look;

  return (
    <div className="grid w-full gap-8 md:grid-cols-[minmax(0,1fr)_304px] md:gap-x-10">
      <div className="md:w-full md:max-w-[420px] md:self-center md:justify-self-center">
        <div className="kit-card min-h-[216px]">
          <CornerGlow on={on} {...look} />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-title font-semibold leading-6 tracking-title">Morning refunds</div>
              <p className="m-0 text-detail leading-detail text-soft">
                <Shimmer on={on}>{on ? 'Reading Billing' : 'Paused'}</Shimmer>
              </p>
            </div>
            <Button size="small" onClick={() => setOn((now) => !now)}>
              {on ? 'Pause' : 'Resume'}
            </Button>
          </div>
          <div className="mt-5 grid gap-2">
            {STEPS.map((step) => (
              <div key={step.name} className="flex items-center justify-between gap-3">
                <span className="text-row leading-row">{step.name}</span>
                <span className="text-note leading-detail text-faint">{step.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:row-span-2">
        <div className="grid gap-3">
          <div className="text-note text-faint" id="glow-colours">
            Colours
          </div>
          <div className="flex flex-wrap gap-2">
            {PALETTES.map((palette) => {
              const own = palette.colours ?? voice;
              return (
                <Chip
                  key={palette.name}
                  aria-pressed={own.join() === colours.join()}
                  icon={
                    <span
                      aria-hidden
                      className="h-3 w-5 rounded-full"
                      style={{ background: `linear-gradient(90deg, ${own.join()})` }}
                    />
                  }
                  onClick={() => change({ colours: own })}
                >
                  {palette.name}
                </Chip>
              );
            })}
          </div>
          <div className="flex items-center gap-2" role="group" aria-labelledby="glow-colours">
            {colours.map((colour, index) => (
              <input
                key={index}
                type="color"
                className="site-swatch"
                aria-label={`Colour ${index + 1} of ${colours.length}`}
                value={colour}
                onChange={(event) =>
                  change({ colours: colours.map((one, at) => (at === index ? event.target.value : one)) })
                }
              />
            ))}
            <span className="ml-auto flex">
              <IconButton
                label="One colour fewer"
                aria-disabled={colours.length <= FEWEST_COLOURS || undefined}
                onClick={() => colours.length > FEWEST_COLOURS && change({ colours: colours.slice(0, -1) })}
              >
                <Minus aria-hidden />
              </IconButton>
              <IconButton
                label="One colour more"
                aria-disabled={colours.length >= MOST_COLOURS || undefined}
                onClick={() =>
                  colours.length < MOST_COLOURS && change({ colours: [...colours, colours.at(-1) ?? '#ffffff'] })
                }
              >
                <Plus aria-hidden />
              </IconButton>
            </span>
          </div>
        </div>

        <div className="grid gap-1">
          {AMOUNTS.map(({ name, label, min, max, step, say }) => (
            <label key={name} className="grid h-8 grid-cols-[60px_minmax(0,1fr)_44px] items-center gap-3 text-detail">
              <span className="text-soft">{label}</span>
              <input
                type="range"
                className="site-range"
                min={min}
                max={max}
                step={step}
                value={look[name]}
                aria-valuetext={say(look[name])}
                style={{ '--at': (look[name] - min) / (max - min) } as CSSProperties}
                onPointerDown={holdKnob}
                onChange={(event) => change({ [name]: Number(event.target.value) })}
              />
              <span className="text-right tabular-nums text-ink">{say(look[name])}</span>
            </label>
          ))}
        </div>

        <OptionGroup
          label="Corner"
          value={look.corner}
          onValueChange={(corner) => change({ corner: corner as GlowCorner })}
          className="grid grid-cols-2 gap-2"
        >
          {CORNERS.map(({ value, name, turn }) => (
            // One line high, so the check stands level with the words. On a small phone it has no room beside them.
            <Option
              key={value}
              value={value}
              className="!min-h-10 !justify-items-start [&>.kit-option-check]:top-[13px] max-[399px]:[&>.kit-option-check]:hidden"
            >
              <span className="flex items-center gap-2">
                <CornerIcon turn={turn} />
                {name}
              </span>
            </Option>
          ))}
        </OptionGroup>

        <div className="flex gap-2">
          <Button size="small" onClick={() => setLook(anyLook())}>
            <Shuffle aria-hidden />
            Surprise me
          </Button>
          <Button size="small" variant="tertiary" onClick={() => setLook(plain)}>
            <RotateCcw aria-hidden />
            Start over
          </Button>
        </div>
      </div>

      <CodeBox runs={codeOf(look, voice.join())} label="Your corner glow in React" className="!bg-tint self-end" />
    </div>
  );
}
