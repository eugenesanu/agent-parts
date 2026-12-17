'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';

import { Button, Card, Chip, holdOnce, IconButton, RollingNumber, usePress } from '@/parts/kit/ui';

import './voice-note.css';

/**
 * How the note is drawn. chat: a voice bubble in a thread, its bars lit in the voice's colours as they play. pill: a
 * small player with a fine line. wave: a card where soft curves rise with the voice. orb: a card with a turning,
 * soft-edged orb whose edge swells in waves with the voice, a fainter one behind it, and the words under it.
 */
export type VoiceNoteLook = 'chat' | 'pill' | 'wave' | 'orb';

/** One word of what is said, and the second it starts at. */
export interface VoiceWord {
  text: string;
  at: number;
}

export interface VoiceNoteProps {
  look?: VoiceNoteLook;
  /** How loud each stretch of the recording is, from 0 to 1, oldest first: the chat look draws one bar for each. */
  peaks?: number[];
  /** Its length in seconds. */
  duration: number;
  /** Where it is now, in seconds. The app moves it as the audio plays. */
  time: number;
  playing: boolean;
  /** How fast it plays: 1, 1.5 or 2. */
  speed?: number;
  /** How loud the voice is right now, from 0 to 1, read once a frame while it plays. Without it the voice lies still. */
  level?: () => number;
  /** What is said, word by word: the orb look shows the sentence being said and lights each word as it comes. */
  transcript?: VoiceWord[];
  /** What it is: "Today’s summary". Shown at the top of the wave and orb cards. */
  title?: string;
  /** Put away: the chat and pill looks fold to their play key. A press on it calls onPlay. */
  closed?: boolean;
  /** Draws the line held, as while a pointer drags it, for a picture or a film. */
  scrubbing?: boolean;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  onPlay?: () => void;
  onPause?: () => void;
  /** Called with a time in seconds: on a press or a drag of the line, and from the arrow keys, 5 seconds a press. */
  onSeek?: (seconds: number) => void;
  /** Called with the next speed. */
  onSpeed?: (speed: number) => void;
  /** Give it to show a close key in the chat and pill looks. */
  onClose?: () => void;
  /** The words on the keys, the clock and for screen readers. */
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  play: 'Play',
  pause: 'Pause',
  again: 'Play again',
  close: 'Close',
  line: 'Position',
  ended: 'Played to the end',
  /** The time, from whole seconds. */
  clock: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  of: (at: string, all: string) => `${at} of ${all}`,
  /** The speed as the chip shows it. */
  rate: (speed: number) => `${speed}×`,
  speedKey: (speed: number) => `Speed ${speed}×`,
  speedSaid: (speed: number) => `Speed set to ${speed}×`,
};

const SPEEDS = [1, 1.5, 2];
const EVEN_PEAKS = Array.from({ length: 40 }, () => 0.3);
/** The arrow keys move this many seconds. */
const STEP_S = 5;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * How much of its room a voice fills. A voice is mostly quiet in level terms: lifted, an ordinary word fills most of
 * it, and the hush of a room is cut, so a pause lays it down.
 */
const lift = (loud: number) => Math.min(1, Math.sqrt(Math.max(0, loud - 0.03)) * 1.45);

/* The wave ------------------------------------------------------------------------------------------------- */

/** The voice's colours, as in Talk to type: blue, violet, pink and peach, and back, twice over. */
const HUES = [
  'var(--kit-hue-blue)',
  'var(--kit-hue-violet)',
  'var(--kit-hue-pink)',
  'var(--kit-hue-peach)',
  'var(--kit-hue-pink)',
  'var(--kit-hue-violet)',
  'var(--kit-hue-blue)',
  'var(--kit-hue-violet)',
  'var(--kit-hue-pink)',
  'var(--kit-hue-peach)',
  'var(--kit-hue-pink)',
  'var(--kit-hue-violet)',
  'var(--kit-hue-blue)',
];
/** The wave's room and its tallest crest, in px, drawn on a plan this wide. */
const WAVE_TALL = 80;
const WAVE_MOST = 66;
const WAVE_WIDE = 400;
const WAVE_POINTS = 40;
/** The three curves, back to front: how strong each is, how tall, how fast it rolls and where it starts. */
const CURVES = [
  { strength: 0.35, tall: 1, speed: 0.19, shift: 0 },
  { strength: 0.55, tall: 0.85, speed: -0.13, shift: 2.1 },
  { strength: 0.9, tall: 0.7, speed: 0.27, shift: 4.2 },
];
/** How soft the wave's edges are, in px of blur. */
const WAVE_SOFT = 1.6;
/** The colour drifts one width in this many seconds. */
const DRIFT_S = 32;
/** Where the swell stands in a still picture. */
const SWELL_AT = 2.4;
/** At rest the wave keeps a low swell, so a paused card is not an empty one. */
const WAVE_REST = 0.07;
/** How fast the voice comes up and goes down, in ms: about three times this to settle, so it never snaps. */
const EASE_MS = 110;

/** Where along the width the voice is loudest: two slow swells drifting different ways, so it never repeats. */
function swell(x: number, t: number) {
  const slow = Math.sin((x * 1.25 - t * 0.11) * Math.PI * 2);
  const slower = Math.sin((x * 2.7 + t * 0.07) * Math.PI * 2 + 1.7);
  return clamp(0.5 + 0.3 * slow + 0.2 * slower, 0, 1);
}

/** One curve as a closed shape on the foot of the wave, smoothed through the midpoints of its points. */
function curvePath(voice: number, seconds: number, curve: (typeof CURVES)[number]) {
  const points: [number, number][] = [];
  for (let index = 0; index <= WAVE_POINTS; index++) {
    const x = index / WAVE_POINTS;
    const roll = 0.55 + 0.45 * Math.sin((x * 2.3 + seconds * curve.speed) * Math.PI * 2 + curve.shift);
    // The ends stay low, so the wave rises from the middle of the card, not from its sides.
    const taper = Math.sin(x * Math.PI) ** 0.6;
    const high = 1 + voice * WAVE_MOST * curve.tall * (0.25 + 0.75 * swell(x, seconds)) * roll * taper;
    points.push([x * WAVE_WIDE, WAVE_TALL - high]);
  }
  const [first, ...rest] = points;
  let path = `M0 ${WAVE_TALL}L0 ${first![1].toFixed(2)}`;
  rest.forEach(([x, y], at) => {
    const next = rest[at + 1];
    path += next
      ? `Q${x} ${y.toFixed(2)} ${((x + next[0]) / 2).toFixed(1)} ${((y + next[1]) / 2).toFixed(2)}`
      : `L${x} ${y.toFixed(2)}`;
  });
  return `${path}L${WAVE_WIDE} ${WAVE_TALL}Z`;
}

function drawWave(svg: SVGSVGElement, voice: number, seconds: number, drift: number) {
  svg
    .querySelectorAll('path')
    .forEach((path, index) => path.setAttribute('d', curvePath(voice, seconds, CURVES[index]!)));
  // The colours repeat every two widths, so the drift wraps there without a jump.
  const shift = ((drift / DRIFT_S) % 2) * WAVE_WIDE;
  const hue = svg.querySelector('linearGradient');
  hue?.setAttribute('x1', String(-shift));
  hue?.setAttribute('x2', String(4 * WAVE_WIDE - shift));
}

function Wave({ svg }: { svg: RefObject<SVGSVGElement | null> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hueId = `vnhue${id}`;

  return (
    <svg ref={svg} className="vn-wave" viewBox={`0 0 ${WAVE_WIDE} ${WAVE_TALL}`} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={hueId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={4 * WAVE_WIDE} y2="0">
          {HUES.map((hue, at) => (
            <stop key={at} offset={at / (HUES.length - 1)} stopColor={hue} />
          ))}
        </linearGradient>
        <filter id={`vnwave${id}`} x="-5%" y="-25%" width="110%" height="150%">
          <Grain soft={WAVE_SOFT} />
        </filter>
      </defs>
      {/* The curves add up as light where they cross, then are softened and grained together, so they read as one. */}
      <g filter={`url(#vnwave${id})`}>
        {CURVES.map((curve, at) => (
          <path
            key={at}
            d={curvePath(WAVE_REST, SWELL_AT, curve)}
            fill={`url(#${hueId})`}
            fillOpacity={curve.strength}
            style={{ mixBlendMode: 'screen' }}
          />
        ))}
      </g>
    </svg>
  );
}

/* The pill's ripple ----------------------------------------------------------------------------------------- */

/** The key's radius and the ripple's room round its middle, in px. */
const KEY_R = 20;
const RIPPLE_ROOM = 36;
const RING_POINTS = 48;
/** How far past the key the ripple reaches at full voice, in px, and how many swells run round it, the second pair a little smaller. */
const RIPPLE_OUT = 7;
const RIPPLE_LOBES = [3, 5];
/** The swells go round once in this many seconds, the colours once in this many, and the sharp side once in this many, the other way. */
const ROLL_S = 4.3;
const TURN_S = 9;
const FOCUS_S = 13;
/** Like a light seen a little out of focus: one side of the wave is sharp, the other melts into a glow, in px of blur. */
const RIPPLE_SHARP = 0.4;
const RIPPLE_GLOW = 3.2;
const GLOW_LIFT = 1.6;
/** How strong the grain is laid in, and the dot screen on the soft side. */
const GRAIN = 0.5;
const DOTS = 0.22;
/** Where the wave is white, right at the key, fading into its colours this many px out. */
const CORE_FADE = 4;

/**
 * The voice as one closed shape round a middle at 0,0: a circle this wide in silence, its edge swelling out by up to
 * `out` with the voice, in two sets of swells going round in opposite ways. Smoothed through the midpoints of its points.
 */
function blobPath(rest: number, out: number, voice: number, seconds: number, middleAt = 0) {
  const turn = (seconds / ROLL_S) * Math.PI * 2;
  const points: [number, number][] = [];
  for (let index = 0; index < RING_POINTS; index++) {
    const angle = (index / RING_POINTS) * Math.PI * 2;
    const wobble =
      0.5 +
      0.28 * Math.sin(RIPPLE_LOBES[0]! * angle + turn) +
      0.22 * Math.sin(RIPPLE_LOBES[1]! * angle - turn * 1.3 + 1.7);
    const radius = rest + out * voice * wobble;
    points.push([middleAt + Math.cos(angle) * radius, middleAt + Math.sin(angle) * radius]);
  }
  const middle = (a: [number, number], b: [number, number]) =>
    `${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}`;
  let path = `M${middle(points[RING_POINTS - 1]!, points[0]!)}`;
  points.forEach((point, at) => {
    path += `Q${point[0].toFixed(2)} ${point[1].toFixed(2)} ${middle(point, points[(at + 1) % RING_POINTS]!)}`;
  });
  return `${path}Z`;
}

const ripplePath = (voice: number, seconds: number) => blobPath(KEY_R + 2, RIPPLE_OUT, voice, seconds);

/** One frame of the ripple: its shape, and how far round the colours and the sharp side have turned. */
function drawRipple(svg: SVGSVGElement, voice: number, seconds: number) {
  const shape = ripplePath(voice, seconds);
  svg.querySelectorAll('[data-wave]').forEach((path) => path.setAttribute('d', shape));
  svg
    .querySelector('[data-hues]')
    ?.setAttribute('gradientTransform', `rotate(${(((seconds / TURN_S) % 1) * 360).toFixed(1)})`);
  const focus = `rotate(${(-((seconds / FOCUS_S) % 1) * 360).toFixed(1)})`;
  svg.querySelectorAll('[data-focus]').forEach((gradient) => gradient.setAttribute('gradientTransform', focus));
}

/** The grey grain laid into a colour with overlay, so it reads as light on paper, not as a flat fill. */
/** The orb: its radius in silence, how far its edge swells out at full voice and how soft that edge is, in px. */
const ORB_R = 62;
const ORB_OUT = 7;
const ORB_SOFT = 2;
/** The orb's room, in px: its middle sits at half of it. */
const ORB_ROOM = 176;

/** The fainter orb behind it: a little wider in silence, swelling further, slower and the other way. */
const BACK_R = ORB_R + 5;
const BACK_OUT = 13;
const backAt = (seconds: number) => 7 - seconds * 0.8;

const orbClip = (voice: number, seconds: number) => `path('${blobPath(ORB_R, ORB_OUT, voice, seconds, ORB_ROOM / 2)}')`;
const backClip = (voice: number, seconds: number) =>
  `path('${blobPath(BACK_R, BACK_OUT, voice, backAt(seconds), ORB_ROOM / 2)}')`;

/** One frame of the orb and the one behind it: their edges as clips, drawn in the px of their room. */
function drawOrb(room: HTMLElement, voice: number, seconds: number) {
  const [back, front] = room.children as unknown as [HTMLElement, HTMLElement];
  back.style.clipPath = backClip(voice, seconds);
  front.style.clipPath = orbClip(voice, seconds);
}

/** The orb's soft edge and its grain, as a filter the page can lay on it. */
function OrbFilter({ id }: { id: string }) {
  return (
    <svg className="vn-orb-defs" aria-hidden>
      <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
        <Grain soft={ORB_SOFT} />
      </filter>
    </svg>
  );
}

function Grain({ soft, lift = 1, amount = GRAIN }: { soft: number; lift?: number; amount?: number }) {
  return (
    <>
      <feGaussianBlur in="SourceGraphic" stdDeviation={soft} result="blur" />
      {/* A blur thins the colour out; lifting its cover back up keeps it reading as light, not as haze. */}
      <feComponentTransfer in="blur" result="soft">
        <feFuncA type="linear" slope={lift} />
      </feComponentTransfer>
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" result="noise" />
      <feColorMatrix
        in="noise"
        values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1"
        result="grey"
      />
      <feComposite in="grey" in2="soft" operator="in" result="grain" />
      <feComponentTransfer in="grain" result="faint">
        <feFuncA type="linear" slope={amount} />
      </feComponentTransfer>
      <feBlend in="faint" in2="soft" mode="overlay" />
    </>
  );
}

/**
 * The voice coming off the key: one wavy shape, white at the key and in its colours further out, seen as if a little out
 * of focus. One side is sharp; the other melts into a glow with a fine dot screen in it, and the sharp side turns slowly.
 */
function Ripple({ svg }: { svg: RefObject<SVGSVGElement | null> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const room = { x: -RIPPLE_ROOM, y: -RIPPLE_ROOM, width: RIPPLE_ROOM * 2, height: RIPPLE_ROOM * 2 };
  const reach = KEY_R + 2 + RIPPLE_OUT;
  const wave = (
    <>
      <path data-wave d={ripplePath(0, 0)} fill={`url(#vnhues${id})`} />
      <path data-wave d={ripplePath(0, 0)} fill={`url(#vncore${id})`} />
    </>
  );
  const focus = (name: string, sharp: boolean) => (
    <linearGradient data-focus id={name} gradientUnits="userSpaceOnUse" x1={-KEY_R} y1="0" x2={KEY_R} y2="0">
      <stop offset="0.2" stopColor={sharp ? '#fff' : '#000'} />
      <stop offset="0.8" stopColor={sharp ? '#000' : '#fff'} />
    </linearGradient>
  );
  return (
    <svg ref={svg} className="vn-ripple" viewBox={`${room.x} ${room.y} ${room.width} ${room.height}`} aria-hidden>
      <defs>
        <linearGradient
          data-hues
          id={`vnhues${id}`}
          gradientUnits="userSpaceOnUse"
          x1={-KEY_R}
          y1="0"
          x2={KEY_R}
          y2="0"
        >
          {['var(--kit-hue-blue)', 'var(--kit-hue-violet)', 'var(--kit-hue-pink)', 'var(--kit-hue-peach)'].map(
            (hue, at) => (
              <stop key={at} offset={at / 3} stopColor={hue} />
            ),
          )}
        </linearGradient>
        <radialGradient id={`vncore${id}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={reach}>
          <stop offset={KEY_R / reach} stopColor="#fff" stopOpacity="0.9" />
          <stop offset={(KEY_R + CORE_FADE) / reach} stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {focus(`vnsharp${id}`, true)}
        {focus(`vnsoft${id}`, false)}
        <mask id={`vnsharpside${id}`} maskUnits="userSpaceOnUse" {...room}>
          <rect {...room} fill={`url(#vnsharp${id})`} />
        </mask>
        <mask id={`vnsoftside${id}`} maskUnits="userSpaceOnUse" {...room}>
          <rect {...room} fill={`url(#vnsoft${id})`} />
        </mask>
        <filter id={`vnglow${id}`} filterUnits="userSpaceOnUse" {...room}>
          <Grain soft={RIPPLE_GLOW} lift={GLOW_LIFT} />
        </filter>
        <filter id={`vnsharpen${id}`} filterUnits="userSpaceOnUse" {...room}>
          <Grain soft={RIPPLE_SHARP} />
        </filter>
        {/* The glow's own shape, in white, to hold the dot screen inside it. */}
        <filter id={`vnwhite${id}`} filterUnits="userSpaceOnUse" {...room}>
          <feGaussianBlur in="SourceAlpha" stdDeviation={RIPPLE_GLOW} />
          <feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0" />
        </filter>
        <mask id={`vnglowshape${id}`} maskUnits="userSpaceOnUse" {...room}>
          <g filter={`url(#vnwhite${id})`}>
            <path data-wave d={ripplePath(0, 0)} />
          </g>
        </mask>
        <pattern id={`vndots${id}`} width="2.5" height="2.5" patternUnits="userSpaceOnUse">
          <circle cx="1.25" cy="1.25" r="0.45" fill="#fff" />
        </pattern>
      </defs>
      <g filter={`url(#vnglow${id})`}>
        <path data-wave d={ripplePath(0, 0)} fill={`url(#vnhues${id})`} />
      </g>
      <g mask={`url(#vnsoftside${id})`} opacity={DOTS}>
        <rect {...room} fill={`url(#vndots${id})`} mask={`url(#vnglowshape${id})`} />
      </g>
      <g mask={`url(#vnsharpside${id})`}>
        <g filter={`url(#vnsharpen${id})`}>{wave}</g>
      </g>
    </svg>
  );
}

/* The line you scrub ---------------------------------------------------------------------------------------- */

interface ScrubberProps {
  className: string;
  duration: number;
  time: number;
  playing: boolean;
  held: boolean;
  label: string;
  text: (seconds: number) => string;
  onSeek?: ((seconds: number) => void) | undefined;
  onToggle: () => void;
  children: ReactNode;
}

/**
 * A slider over whatever draws the recording. A press or a drag moves the time; the arrow keys move it 5 seconds,
 * Home and End to either end, and Space or Enter plays and pauses.
 */
function Scrubber({
  className,
  duration,
  time,
  playing,
  held,
  label,
  text,
  onSeek,
  onToggle,
  children,
}: ScrubberProps) {
  const box = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  // Its value holds still while it plays, so a screen reader never reads out each second. It moves on a pause and on
  // every jump.
  const [readAt, setReadAt] = useState(time);
  if (!playing && !dragging && readAt !== time) setReadAt(time);

  const seek = (seconds: number) => {
    const to = clamp(seconds, 0, duration);
    setReadAt(to);
    onSeek?.(to);
  };
  const seekAt = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    seek(((clientX - rect.left) / rect.width) * duration);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    seekAt(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging) seekAt(event.clientX);
  };
  const letGo = () => setDragging(false);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowLeft: -STEP_S,
      ArrowDown: -STEP_S,
      ArrowRight: STEP_S,
      ArrowUp: STEP_S,
    };
    if (event.key === ' ' || event.key === 'Enter') {
      // Held down, either one counts once.
      if (!event.repeat) onToggle();
    } else if (event.key in moves) seek(time + moves[event.key]!);
    else if (event.key === 'Home') seek(0);
    else if (event.key === 'End') seek(duration);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={box}
      className={className}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(readAt)}
      aria-valuetext={text(readAt)}
      data-held={dragging || held}
      // Under a dragging pointer the line shows where the pointer is, not where the playing clock has got since.
      style={dragging ? ({ '--vn-share': readAt / duration } as CSSProperties) : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onLostPointerCapture={letGo}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}

/** A fine line: the played part in the voice's colours, and a playhead that grows under the pointer. */
function Line() {
  return (
    <>
      <span className="vn-track" aria-hidden>
        <span className="vn-fill" />
      </span>
      <span className="vn-knob" aria-hidden />
    </>
  );
}

/* The words ------------------------------------------------------------------------------------------------- */

/** The sentence being said, each word lit once it has been said. Read once a sentence, never word by word. */
function Caption({ words, time }: { words: VoiceWord[]; time: number }) {
  const sentences: VoiceWord[][] = [[]];
  for (const word of words) {
    sentences[sentences.length - 1]!.push(word);
    if (/[.?!]$/.test(word.text)) sentences.push([]);
  }
  const lines = sentences.filter((line) => line.length > 0);
  let at = 0;
  lines.forEach((line, index) => {
    if (line[0]!.at <= time) at = index;
  });
  const line = lines[at] ?? [];
  // The first sentence drawn stands still, so a film that picks up from a picture does not jump.
  const [shown, setShown] = useState({ at, turn: 0 });
  if (shown.at !== at) setShown({ at, turn: shown.turn + 1 });
  return (
    <p className="vn-caption" aria-hidden>
      <span key={at} className="vn-caption-in" data-fresh={shown.turn > 0}>
        {line.map((word, index) => (
          <span key={index} className="vn-word" data-said={word.at <= time}>
            {index > 0 && ' '}
            {word.text}
          </span>
        ))}
      </span>
    </p>
  );
}

/* The note -------------------------------------------------------------------------------------------------- */

/**
 * Something an agent says out loud, to listen to when you like: play and pause, scrub, change the speed, close. The
 * app owns the audio: it hands in where it is, whether it plays and how loud the voice is now, and the part draws
 * that. Without a loudness the voice lies still: it never makes one up.
 */
export function VoiceNote({
  look = 'chat',
  peaks = [],
  duration,
  time,
  playing,
  speed = 1,
  level,
  transcript: said,
  title,
  closed = false,
  scrubbing = false,
  still = false,
  onPlay,
  onPause,
  onSeek,
  onSpeed,
  onClose,
  words: ownWords,
}: VoiceNoteProps) {
  const words = { ...WORDS, ...ownWords };
  const length = duration > 0 ? duration : 1;
  const at = clamp(time, 0, length);
  const ended = !playing && at >= length;
  const folds = look === 'chat' || look === 'pill';
  const shut = folds && closed;
  const share = at / length;

  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const ripple = useRef<SVGSVGElement>(null);
  const orb = useRef<HTMLSpanElement>(null);
  const orbFilter = `vnorb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const playKey = useRef<HTMLButtonElement>(null);
  const reading = useRef(level);
  useLayoutEffect(() => {
    reading.current = level;
  }, [level]);

  // One animation frame loop writes how far the voice is on (eased in and out) and how loud it is on the note; the
  // ripple, the orb and the wave follow those two numbers. It stops once the voice has settled after a pause.
  const strength = useRef({ on: playing ? 1 : 0, loud: playing ? (level?.() ?? 0) : 0, drift: 0, swell: 0 });
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const now = strength.current;
    const write = () => {
      node.style.setProperty('--vn-on', now.on.toFixed(3));
      node.style.setProperty('--vn-loud', lift(now.loud).toFixed(3));
      if (svg.current) {
        // With no loudness handed in, the wave keeps its resting swell while it plays: it never makes a voice up.
        const sounding = reading.current ? lift(now.loud) : WAVE_REST;
        const voice = sounding * now.on + WAVE_REST * (1 - now.on);
        drawWave(svg.current, voice, SWELL_AT + now.swell, now.drift);
      }
      if (ripple.current) drawRipple(ripple.current, lift(now.loud) * now.on, SWELL_AT + now.swell);
      if (orb.current) drawOrb(orb.current, lift(now.loud) * now.on, SWELL_AT + now.swell);
    };
    // A picture, or reduced motion: the voice is drawn once, at once, and nothing follows it.
    if (still || reducedMotion()) {
      now.on = playing ? 1 : 0;
      now.loud = playing ? (level?.() ?? 0) : 0;
      write();
      return;
    }
    let last = performance.now();
    let frame = 0;
    const tick = (stamp: number) => {
      const dt = Math.min(64, stamp - last);
      last = stamp;
      const heard = playing ? (reading.current?.() ?? 0) : 0;
      // Quick to rise with the voice, slower to settle, so a word swells and a pause lays it down.
      now.loud += (heard - now.loud) * (heard > now.loud ? 0.35 : 0.08);
      now.on += ((playing ? 1 : 0) - now.on) * (1 - Math.exp(-dt / EASE_MS));
      if (playing) {
        now.swell += dt / 1000;
        now.drift += dt / 1000;
      }
      write();
      if (!playing && now.on < 0.002) {
        now.on = 0;
        now.loud = 0;
        write();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    write();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, still, level, look]);

  // A keyboard inside what folds away lands on the play key, the one thing left.
  useLayoutEffect(() => {
    if (shut && root.current?.querySelector('.vn-fold')?.contains(document.activeElement)) {
      playKey.current?.focus({ preventScroll: true });
    }
  }, [shut]);

  const keyFace = playing && !shut ? 'pause' : ended && !shut ? 'again' : 'play';
  // Play turns into Pause under the finger: the tail of a double tap must not stop what it started.
  const press = usePress(keyFace);
  const toggle = (event: { detail: number } | null) =>
    press(event, () => {
      setHeard('');
      // Nothing is handed on: the promise an audio element gives for play would hold Pause while it loads.
      if (playing && !shut) onPause?.();
      else onPlay?.();
    });

  const [heard, setHeard] = useState('');
  const nextSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setHeard(words.speedSaid(next));
    onSpeed?.(next);
  };

  const total = Math.max(1, Math.round(length));
  // The end always reads the full length, so a note that is not a whole number of seconds long ends where it says.
  const clockAt = (seconds: number) => (seconds >= length ? total : Math.floor(seconds));
  const whole = clockAt(at);
  const keyLabel = shut ? words.play : playing ? words.pause : ended ? words.again : words.play;
  const [face, setFace] = useState({ now: keyFace, turn: 0 });
  if (face.now !== keyFace) setFace({ now: keyFace, turn: face.turn + 1 });
  const playButton = (
    <span className="vn-play-room">
      {look === 'pill' && <Ripple svg={ripple} />}
      <Button
        ref={playKey}
        variant="primary"
        className="vn-play kit-tip"
        data-tip={keyLabel}
        aria-label={keyLabel}
        onClick={toggle}
        onKeyDown={holdOnce}
      >
        <span key={keyFace} className="vn-play-face" data-face={keyFace} data-fresh={face.turn > 0}>
          {keyFace === 'pause' ? <Pause /> : keyFace === 'again' ? <RotateCcw /> : <Play />}
        </span>
      </Button>
    </span>
  );

  const scrubber = (children: ReactNode, className: string) => (
    <Scrubber
      className={className}
      duration={length}
      time={at}
      playing={playing}
      held={scrubbing}
      label={words.line}
      text={(seconds) => words.of(words.clock(clockAt(seconds)), words.clock(total))}
      onSeek={onSeek}
      onToggle={() => toggle(null)}
    >
      {children}
    </Scrubber>
  );

  const chip = onSpeed && (
    <Chip className="vn-speed" aria-label={words.speedKey(speed)} onClick={nextSpeed}>
      <RollingNumber value={words.rate(speed)} />
    </Chip>
  );
  const close = onClose && (
    <IconButton label={words.close} className="vn-close" onClick={onClose}>
      <X />
    </IconButton>
  );
  // At rest at the start or at the end, the time says how long it is; once it plays, how far it has got.
  const shown = words.clock(at > 0 && at < length ? whole : total);
  const clock = (seconds: string) => (
    <span className="vn-time" aria-hidden>
      {seconds}
    </span>
  );

  const style = { '--vn-share': share } as CSSProperties;
  // With no peaks handed in, the bubble still shows how far it has got, on even bars.
  const bars = peaks.length ? peaks : EVEN_PEAKS;
  const status = ended ? words.ended : heard;

  let body: ReactNode;
  if (look === 'chat') {
    const lit = Math.round(share * bars.length);
    body = (
      <div className="vn-bubble">
        {playButton}
        <div className="vn-fold" inert={shut}>
          {scrubber(
            <>
              <span className="vn-bars" aria-hidden>
                {bars.map((peak, index) => (
                  <i
                    key={index}
                    data-played={index < lit}
                    style={{ '--vn-peak': clamp(peak, 0, 1).toFixed(3) } as CSSProperties}
                  />
                ))}
              </span>
              <span className="vn-bars-hue" aria-hidden />
            </>,
            'vn-strip',
          )}
          {clock(shown)}
          {chip}
          {close}
        </div>
      </div>
    );
  } else if (look === 'pill') {
    body = (
      <div className="vn-capsule">
        {playButton}
        <div className="vn-fold" inert={shut}>
          {scrubber(<Line />, 'vn-line')}
          {clock(shown)}
          {chip}
          {close}
        </div>
      </div>
    );
  } else {
    body = (
      <Card className="vn-card">
        {title && <div className="vn-title">{title}</div>}
        {look === 'wave' ? (
          <div className="vn-figure" data-figure="wave">
            <Wave svg={svg} />
          </div>
        ) : (
          <div className="vn-figure" data-figure="orb">
            <OrbFilter id={orbFilter} />
            <span ref={orb} className="vn-orb-room" style={{ filter: `url(#${orbFilter})` }} aria-hidden>
              <span className="vn-orb-back" style={{ clipPath: backClip(0, SWELL_AT) }} />
              <span className="vn-orb" style={{ clipPath: orbClip(0, SWELL_AT) }} />
            </span>
          </div>
        )}
        {look === 'orb' && said && said.length > 0 && <Caption words={said} time={at} />}
        {scrubber(<Line />, 'vn-line')}
        {/* The controls together under the line: where it is and how long, the play key in the middle, the speed. */}
        <div className="vn-row">
          <span className="vn-time" aria-hidden>
            {words.clock(whole)}
            <span className="vn-length">/ {words.clock(total)}</span>
          </span>
          {playButton}
          {chip}
        </div>
      </Card>
    );
  }

  return (
    <div
      ref={root}
      className="vn"
      data-look={look}
      data-playing={playing && !shut}
      data-ended={ended}
      data-closed={shut}
      data-still={still}
      style={style}
    >
      {body}
      <span className="kit-sr" role="status">
        {status}
      </span>
    </div>
  );
}
