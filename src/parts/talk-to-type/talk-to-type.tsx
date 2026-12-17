'use client';

import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { ArrowUp, ChevronLeft, ChevronUp, Lock, Mic, Trash2 } from 'lucide-react';

import { composing, holdOnce, usePress } from '@/parts/kit/ui';

import './talk-to-type.css';

/** Hands-free after a tap: a press shorter than this, in ms, keeps the mic on instead of stopping it. */
const TAP_MS = 250;
/** How often each bar of the voice picks a new grain, in ms. */
const GRAIN_MS = 75;
/** One bar of the voice and the gap after it, in px. */
const STEP = 6;
/** The voice's strip along the foot of the box, and its tallest bar, in px. */
const TALL = 14;
const MOST = 12;
/** The words' room, in px: past six lines the box scrolls. A new line opens its room in GROW_MS. */
const ROOM = 144;
const GROW_MS = 360;
/** Where the swell starts, in seconds: a still picture shows this moment, and a live voice goes on from it. */
const SWELL_AT = 3.2;
/** While held: how far a finger moves before the drag picks a way, how far left discards, how far up locks, in px. */
const AXIS_AT = 8;
const DISCARD_AT = 72;
const LOCK_AT = 52;

export type Listening = 'held' | 'locked';
/** How the voice is drawn: bars along the foot of the box, a soft wave along it, or a grainy glow round the edge. */
export type VoiceLook = 'bars' | 'wave' | 'glow';

export interface TalkToTypeProps {
  /**
   * The words in the box: what was typed, and what speech has settled. Speech writes here, so a box you talk into
   * needs `value` and `onChange`. Leave both out for a box that is only typed into.
   */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /**
   * The last few words speech is still unsure of: drawn grey after the text until they settle into `value`. While it is
   * set the box can't be typed into, so clear it when speech ends, even with no final result (an abort, a lost network).
   */
  guess?: string;
  /** "held" while the mic is held down, "locked" after a quick tap left it on. Leave out when it does not listen. */
  listening?: Listening | undefined;
  /**
   * The mic was pressed: start listening, and set `listening` to "held". Leave it out where speech can't be used (no
   * microphone, or leave refused): the box then has no mic, and the caret takes the keyboard if the mic had it.
   */
  onListen?: () => void;
  /** A quick tap, a drag up, or the up arrow: keep listening, hands-free, and set `listening` to "locked". */
  onLock?: () => void;
  /** Let go, tapped again, or Escape when hands-free: stop listening and clear `listening`, then settle `guess`. */
  onStop?: () => void;
  /**
   * A slide to the left, Escape while held, or Discard: throw away what was heard since the mic was pressed, and clear
   * `listening` and `guess`. The part then puts the box's words from before the press back through `onChange`; for a
   * take already under way when the part was first drawn, it can't know them, and that is left to the app.
   */
  onDiscard?: () => void;
  /**
   * Pressed while it listens, it stops first and sends once the last words have settled into `value`. Return the
   * request, and Send takes no second press until it has settled.
   */
  onSend?: (text: string) => void | Promise<unknown>;
  /** How loud the mic is now, 0 to 1: read each frame while it listens, once for a still. Leave out: it lies flat. */
  level?: () => number;
  /** How the voice is drawn. Bars when left out. */
  look?: VoiceLook;
  placeholder?: string;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** In a still picture, how many seconds it has listened. */
  stillAt?: number;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  placeholder: 'Ask, or say what to do',
  message: 'Message',
  talk: 'Hold to talk',
  release: 'Release to stop',
  slide: 'Slide to discard',
  slideKey: 'Esc to discard',
  releaseDiscard: 'Release to discard',
  stopListening: 'Stop listening',
  discard: 'Discard',
  discardTake: 'Discard what was just heard',
  send: 'Send',
  stopAndSend: 'Stop and send',
  /** Between the settled words and the ones still guessed: a space, or nothing in a language written without one. */
  space: ' ',
  /** How long it has listened. */
  time: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  /** Read once by screen readers on each change. */
  listening: 'Listening. Let go to stop. Slide left to discard, or up to keep listening.',
  listeningKey: 'Listening. Let go to stop. Escape discards, the up arrow keeps listening.',
  listeningLocked: 'Listening. Press the mic again to stop.',
  heard: 'Check the words, then send.',
  stopped: 'Stopped listening.',
  discarded: 'Discarded what was just heard.',
};

/** Reduced motion: the voice keeps rising and falling, but its swell and grain stop moving. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/**
 * How much of the strip a voice fills. A voice is mostly quiet in level terms: lifted, an ordinary word fills most of
 * it. The hush of a room is cut, so a pause lays it flat.
 */
const lift = (loud: number) => Math.min(1, Math.sqrt(Math.max(0, loud - 0.03)) * 1.45);

/**
 * Where along the edge the voice is loudest, at x (0 at the left, 1 at the right) and t seconds: two slow swells
 * that drift across at different speeds and ways, so the loud part wanders and never repeats as a stiff wave.
 */
function swell(x: number, t: number) {
  const slow = Math.sin((x * 1.25 - t * 0.11) * Math.PI * 2);
  const slower = Math.sin((x * 2.7 + t * 0.07) * Math.PI * 2 + 1.7);
  return clamp(0.5 + 0.3 * slow + 0.2 * slower, 0, 1);
}

/** A bar's grain before it starts to change: the same on every render, so a still picture never changes. */
const grainAt = (index: number) => 0.7 + 0.3 * Math.abs((Math.sin(index * 12.9898) * 43758.5453) % 1);

/** One frame of the voice. Each bar rises from the foot of the box, and a louder one is brighter. */
function drawVoice(
  bars: HTMLCollectionOf<HTMLElement>,
  voice: number,
  seconds: number,
  grain: (index: number) => number,
) {
  for (let index = 0; index < bars.length; index++) {
    const loud = clamp(
      voice * (0.22 + 0.78 * swell(index / Math.max(1, bars.length - 1), seconds)) * grain(index),
      0,
      1,
    );
    bars[index]!.style.transform = `translateY(${(TALL - loud * MOST).toFixed(2)}px)`;
    bars[index]!.style.opacity = (0.42 + loud * 0.58).toFixed(3);
  }
}

/**
 * The voice: one ribbon the full width of the box, every bar moving at once. A bar's height is how loud the voice is
 * now, times where the swell is, times a grain of its own that keeps changing. One animation frame loop writes each
 * bar's transform: React draws nothing again while it listens.
 */
const Ribbon = memo(function Ribbon({
  live,
  still,
  level,
}: {
  live: boolean;
  still: boolean;
  level?: (() => number) | undefined;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(76);
  const reading = useRef(level);
  useLayoutEffect(() => {
    reading.current = level;
  }, [level]);

  // As many bars as the box is wide. The loop reads the bars afresh each frame, so a new width never starts it again.
  useLayoutEffect(() => {
    const node = strip.current;
    if (!node) return;
    const measure = () => setCount(Math.max(8, Math.floor((node.clientWidth + STEP - 3) / STEP)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  // A still picture: the level read once, at the swell's first moment.
  useLayoutEffect(() => {
    if (!still || !live || !strip.current) return;
    drawVoice(strip.current.children as HTMLCollectionOf<HTMLElement>, lift(level?.() ?? 0), SWELL_AT, grainAt);
  }, [still, live, level, count]);

  // Its first frame is the still picture of the same moment, so a box drawn mid-take goes on without a jump.
  useLayoutEffect(() => {
    if (!live || still || !strip.current) return;
    const bars = strip.current.children as HTMLCollectionOf<HTMLElement>;
    const grain: number[] = [];
    const aim: number[] = [];
    const calm = reducedMotion();
    const started = performance.now();
    let rolled = started;
    let loud = reading.current?.() ?? 0;
    let frame = 0;
    const draw = (now: number) => {
      const heard = reading.current?.() ?? 0;
      // Quick to rise with the voice, slower to settle, so a word swells and a pause lays it down.
      loud += (heard - loud) * (heard > loud ? 0.35 : 0.08);
      const roll = !calm && now - rolled >= GRAIN_MS;
      if (roll) rolled = now;
      for (let index = 0; index < bars.length; index++) {
        grain[index] ??= grainAt(index);
        if (roll) aim[index] = 0.6 + Math.random() * 0.4;
        grain[index]! += ((aim[index] ?? grain[index]!) - grain[index]!) * 0.25;
      }
      drawVoice(bars, lift(loud), calm ? SWELL_AT : SWELL_AT + (now - started) / 1000, (index) => grain[index]!);
    };
    const tick = (now: number) => {
      draw(now);
      frame = requestAnimationFrame(tick);
    };
    draw(started);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still]);

  return (
    <span ref={strip} className="tt-ribbon" aria-hidden>
      {Array.from({ length: count }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  );
});

/** The voice's colours, as on the bars: blue, violet, pink and peach, and back, twice over. */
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
/** The wave's room at the foot of the box and its tallest crest, in px, drawn on a plan this wide. */
const WAVE_TALL = 22;
const WAVE_MOST = 16;
const WAVE_WIDE = 400;
const WAVE_POINTS = 40;
/** The picture stands this much taller than the room, so the soft light can spread up past the crests. */
const WAVE_ROOM = WAVE_TALL + 12;
/** How soft the wave's body is, in px of blur. Its crests keep a fine line of their own. */
const WAVE_SOFT = 3;
/** The wave's three curves, back to front: how strong each is, how tall, how fast it rolls and where it starts. */
const CURVES = [
  { strength: 0.35, edge: 0.35, tall: 1, speed: 0.19, shift: 0 },
  { strength: 0.55, edge: 0.5, tall: 0.85, speed: -0.13, shift: 2.1 },
  { strength: 0.9, edge: 0.75, tall: 0.7, speed: 0.27, shift: 4.2 },
];
/** The colour drifts one box width in this many seconds, as on the bars. */
const DRIFT_S = 32;
/**
 * A light passes along the foot, left to right, once in this many seconds: the top of a circle this round, standing
 * this far out of the edge in silence and this far at full voice, with a fine line on its rim and a glow this wide
 * hanging under it.
 */
const CAP_S = 4;
const CAP_ROUND = 72;
const CAP_LOW = 8;
const CAP_HIGH = 20;
const CAP_GLOW = 12;
/** Where the light stands in a still picture or with reduced motion, as a share of its way across. */
const CAP_STILL = 0.62;

/** One curve of the wave: its crest as a line, and the shape under it, smoothed through the midpoints of its points. */
function curveShape(voice: number, seconds: number, curve: (typeof CURVES)[number]) {
  const points: [number, number][] = [];
  for (let index = 0; index <= WAVE_POINTS; index++) {
    const x = index / WAVE_POINTS;
    const roll = 0.55 + 0.45 * Math.sin((x * 2.3 + seconds * curve.speed) * Math.PI * 2 + curve.shift);
    const high = 1 + voice * WAVE_MOST * curve.tall * (0.25 + 0.75 * swell(x, seconds)) * roll;
    points.push([x * WAVE_WIDE, WAVE_ROOM - high]);
  }
  let crest = '';
  points.forEach(([x, y], at) => {
    const next = points[at + 1];
    if (at === 0) crest = `M0 ${y.toFixed(2)}`;
    else if (next) crest += `Q${x} ${y.toFixed(2)} ${((x + next[0]) / 2).toFixed(1)} ${((y + next[1]) / 2).toFixed(2)}`;
    else crest += `L${x} ${y.toFixed(2)}`;
  });
  // The shape runs past the sides and the foot, so the blur never fades them.
  const below = WAVE_ROOM + 12;
  const first = points[0]![1].toFixed(2);
  const last = points[WAVE_POINTS]![1].toFixed(2);
  const body = `M-12 ${below}L-12 ${first}L${crest.slice(1)}L${WAVE_WIDE + 12} ${last}L${WAVE_WIDE + 12} ${below}Z`;
  return { crest, body };
}

const FLAT = CURVES.map((curve) => curveShape(0, 0, curve));

/** One frame of the wave: each curve's shape and crest, where the light has got to, and where the colour has drifted. */
function drawWave(svg: SVGSVGElement, voice: number, seconds: number, drift: number, light: number) {
  const shapes = CURVES.map((curve) => curveShape(voice, seconds, curve));
  svg
    .querySelectorAll('[data-body]')
    .forEach((path, index) => path.setAttribute('d', shapes[index % CURVES.length]!.body));
  svg
    .querySelectorAll('[data-crest]')
    .forEach((path, index) => path.setAttribute('d', shapes[index % CURVES.length]!.crest));
  const out = CAP_LOW + (CAP_HIGH - CAP_LOW) * voice;
  const x = (-CAP_ROUND + (WAVE_WIDE + 2 * CAP_ROUND) * light).toFixed(1);
  const y = (WAVE_ROOM + CAP_ROUND - out).toFixed(2);
  svg.querySelectorAll('[data-cap]').forEach((circle) => {
    circle.setAttribute('cx', x);
    circle.setAttribute('cy', y);
  });
  svg.querySelector('[data-caps]')?.setAttribute('opacity', (0.25 + 0.75 * voice).toFixed(3));
  // The colours repeat every two box widths, so the drift wraps there without a jump.
  const shift = ((drift / DRIFT_S) % 2) * WAVE_WIDE;
  const hue = svg.querySelector('linearGradient');
  hue?.setAttribute('x1', String(-shift));
  hue?.setAttribute('x2', String(4 * WAVE_WIDE - shift));
}

/**
 * The voice as a soft wave along the foot of the box: three blurred curves in the voice's colours, one over the other,
 * each rolling its own way, each with a fine line on its crest. A light passes along the foot through them: the top of
 * a circle standing out of the edge, a fine line on its rim and a glow hanging under it, cut off at the rim. How tall
 * the curves stand, and how far the light stands out, is how loud the voice is; the curves also follow the same
 * wandering swell as the bars.
 */
const Wave = memo(function Wave({
  live,
  still,
  level,
}: {
  live: boolean;
  still: boolean;
  level?: (() => number) | undefined;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svg = useRef<SVGSVGElement>(null);
  const reading = useRef(level);
  useLayoutEffect(() => {
    reading.current = level;
  }, [level]);

  useLayoutEffect(() => {
    if (!still || !live || !svg.current) return;
    drawWave(svg.current, lift(level?.() ?? 0), SWELL_AT, 0, CAP_STILL);
  }, [still, live, level]);

  useLayoutEffect(() => {
    if (!live || still || !svg.current) return;
    const node = svg.current;
    const calm = reducedMotion();
    const started = performance.now();
    let loud = reading.current?.() ?? 0;
    let frame = 0;
    const draw = (now: number) => {
      const heard = reading.current?.() ?? 0;
      loud += (heard - loud) * (heard > loud ? 0.35 : 0.08);
      const seconds = (now - started) / 1000;
      drawWave(
        node,
        lift(loud),
        calm ? SWELL_AT : SWELL_AT + seconds,
        calm ? 0 : seconds,
        // Live, the light carries on from where a still picture showed it, so it never jumps.
        calm ? CAP_STILL : (CAP_STILL + seconds / CAP_S) % 1,
      );
    };
    const tick = (now: number) => {
      draw(now);
      frame = requestAnimationFrame(tick);
    };
    draw(started);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still]);

  const around = { x: -20, y: -20, width: WAVE_WIDE + 40, height: WAVE_ROOM + 40 };
  const cap = { cx: -CAP_ROUND, cy: WAVE_ROOM + CAP_ROUND, r: CAP_ROUND };
  return (
    <svg ref={svg} className="tt-wave" viewBox={`0 0 ${WAVE_WIDE} ${WAVE_ROOM}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`tthue${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={4 * WAVE_WIDE} y2="0">
          {HUES.map((hue, at) => (
            <stop key={at} offset={at / (HUES.length - 1)} stopColor={hue} />
          ))}
        </linearGradient>
        <filter id={`ttsoft${id}`} filterUnits="userSpaceOnUse" {...around}>
          <feGaussianBlur stdDeviation={WAVE_SOFT} />
        </filter>
        {/* The light's glow stays inside its circle, so its rim stays sharp. */}
        <clipPath id={`ttcap${id}`}>
          <circle data-cap {...cap} />
        </clipPath>
      </defs>
      <g filter={`url(#ttsoft${id})`}>
        {CURVES.map((curve, at) => (
          <path key={at} data-body d={FLAT[at]!.body} fill={`url(#tthue${id})`} fillOpacity={curve.strength} />
        ))}
      </g>
      {CURVES.map((curve, at) => (
        <path
          key={at}
          data-crest
          d={FLAT[at]!.crest}
          fill="none"
          stroke={`url(#tthue${id})`}
          strokeOpacity={curve.edge}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <g data-caps opacity={0}>
        <g clipPath={`url(#ttcap${id})`}>
          <circle data-cap {...cap} fill={`url(#tthue${id})`} fillOpacity={0.14} />
          <circle
            data-cap
            {...cap}
            fill="none"
            stroke={`url(#tthue${id})`}
            strokeWidth={CAP_GLOW}
            filter={`url(#ttsoft${id})`}
          />
        </g>
        <circle
          data-cap
          {...cap}
          fill="none"
          stroke={`url(#tthue${id})`}
          strokeWidth={1.25}
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  );
});

/** How fast the glow comes up and goes down, in ms: about three times this to settle, so it never snaps on. */
const GLOW_EASE = 110;

/**
 * The voice as a glow round the edge of the box: the voice's colours turning slowly round it, a fine line on the edge
 * itself, a grainy light that reaches in from it, and a soft light behind the box. A louder voice reaches further in
 * and shines brighter. One animation frame loop writes two numbers on the box; the rest is the stylesheet.
 */
const Glow = memo(function Glow({
  live,
  still,
  level,
}: {
  live: boolean;
  still: boolean;
  level?: (() => number) | undefined;
}) {
  const glow = useRef<HTMLSpanElement>(null);
  const reading = useRef(level);
  const strength = useRef({ on: 0, loud: 0 });
  useLayoutEffect(() => {
    reading.current = level;
  }, [level]);

  useLayoutEffect(() => {
    const box = glow.current?.parentElement;
    if (!box) return;
    const now = strength.current;
    const write = () => {
      box.style.setProperty('--tt-on', now.on.toFixed(3));
      box.style.setProperty('--tt-loud', lift(now.loud).toFixed(3));
    };
    if (still) {
      now.on = live ? 1 : 0;
      now.loud = live ? (level?.() ?? 0) : 0;
      write();
      return;
    }
    const calm = reducedMotion();
    let last = performance.now();
    let frame = 0;
    const tick = (at: number) => {
      const dt = Math.min(64, at - last);
      last = at;
      const heard = live ? (reading.current?.() ?? 0) : 0;
      now.loud += (heard - now.loud) * (heard > now.loud ? 0.35 : 0.08);
      now.on += ((live ? 1 : 0) - now.on) * (calm ? 1 : 1 - Math.exp(-dt / GLOW_EASE));
      if (!live && now.on < 0.002) {
        now.on = 0;
        now.loud = 0;
        write();
        return;
      }
      write();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, level]);

  return (
    <>
      <span className="tt-halo" aria-hidden />
      <span ref={glow} className="tt-glow" aria-hidden>
        <span className="tt-glow-edge" />
        <span className="tt-glow-ring" />
      </span>
    </>
  );
});

/** How long it has listened, once a second. Written straight into the page, so nothing else is drawn again. */
function Clock({
  live,
  still,
  stillAt,
  format,
}: {
  live: boolean;
  still: boolean;
  stillAt: number;
  format: (seconds: number) => string;
}) {
  const node = useRef<HTMLSpanElement>(null);
  // Words passed inline are a new function on every render: read through a ref, they never start the clock again.
  const formatting = useRef(format);
  useLayoutEffect(() => {
    formatting.current = format;
  }, [format]);
  useLayoutEffect(() => {
    if (!live || still) return;
    const started = performance.now();
    let shown = -1;
    let frame = 0;
    const tick = (now: number) => {
      const seconds = Math.floor((now - started) / 1000);
      if (seconds !== shown && node.current) {
        shown = seconds;
        node.current.textContent = formatting.current(seconds);
      }
      frame = requestAnimationFrame(tick);
    };
    tick(started);
    return () => cancelAnimationFrame(frame);
  }, [live, still]);
  return (
    <span ref={node} className="tt-time" aria-hidden>
      {format(still ? stillAt : 0)}
    </span>
  );
}

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** What ended a take, for the line a screen reader hears. */
type Ending = 'discard' | 'send' | null;

interface Take {
  listening?: Listening | undefined;
  /** The box's words when the mic went down, or when the box was first drawn mid-take. */
  base: string;
  /** The box saw the mic go down, so `base` is what it held before this take. */
  seen: boolean;
  /** The status line. */
  said: string;
  ending: Ending;
}

/**
 * A prompt box you can talk into. Hold the mic and the words land in the box as they are said; slide left to throw
 * them away, slide up or tap to keep it listening hands-free. Nothing is sent until the person has read the words.
 *
 * The app owns the speech: it starts and stops it from the callbacks, sets `listening`, writes settled words into
 * `value` and keeps the words still being guessed in `guess`. Words that settle after a stop stay grey until then, and
 * the box stays read-only while `guess` is set: clear it when speech ends, even if no final result came.
 *
 *   <TalkToType
 *     value={text}
 *     onChange={setText}
 *     guess={guess}
 *     listening={listening}
 *     onListen={() => { speech.start(); setListening('held'); }}
 *     onLock={() => setListening('locked')}
 *     onStop={() => { speech.stop(); setListening(undefined); }}
 *     onDiscard={() => { speech.abort(); setGuess(''); setListening(undefined); }}
 *     onSend={send}
 *     level={() => meter.level}
 *   />
 */
export function TalkToType({
  value,
  defaultValue = '',
  onChange,
  guess = '',
  listening,
  onListen,
  onLock,
  onStop,
  onDiscard,
  onSend,
  level,
  look = 'bars',
  placeholder,
  still = false,
  stillAt = 0,
  words: ownWords,
}: TalkToTypeProps) {
  const words = { ...WORDS, ...ownWords };
  const [own, setOwn] = useState(defaultValue);
  const text = value ?? own;
  const live = Boolean(listening);
  const held = listening === 'held';
  const voice = Boolean(onListen);
  const shown = guess ? (text ? text + words.space + guess : guess) : text;
  // While it listens, and until the last guessed words settle, the words are drawn, not typed into.
  const drawing = live || Boolean(guess);
  const ready = shown.trim().length > 0;
  /** Held by a key, which cannot slide: the hint names the key instead. */
  const [byKey, setByKey] = useState(false);

  // Each change of `listening` is said once, whoever made it. The take also keeps what the box held when the mic went
  // down: Discard goes back to it, and its words do not land again. A box first drawn mid-take never saw the mic go
  // down: the words it was drawn with do not land again either, but Discard leaves them to the app.
  const [take, setTake] = useState<Take>({ listening, base: text, seen: false, said: '', ending: null });
  const announce = () => {
    if (listening === 'held') return byKey ? words.listeningKey : words.listening;
    if (listening === 'locked') return words.listeningLocked;
    if (take.ending === 'discard') return words.discarded;
    if (take.ending === 'send') return '';
    const heardSome = Boolean(guess) || (take.seen ? text !== take.base : ready);
    return heardSome ? words.heard : words.stopped;
  };
  if (take.listening !== listening) {
    const begins = live && !take.listening;
    setTake({
      listening,
      base: begins ? text : take.base,
      seen: begins || take.seen,
      ending: live ? null : take.ending,
      said: announce(),
    });
  }
  const baseWords = countWords(take.base);
  const settledWords = countWords(text);

  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const mic = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLSpanElement>(null);
  /** When the mic went down, by pointer or key; null while it is not held. */
  const pressedAt = useRef<number | null>(null);
  /** The press that stopped a hands-free take: letting it go must start nothing. */
  const swallowUp = useRef(false);
  /**
   * The key last pressed on the mic. Stopping a take moves the keyboard to the words while that key may still be down:
   * until it is let go, it neither sends nor types there.
   */
  const micKey = useRef<string | null>(null);
  /** Set when the person stops listening: once the words have settled, the caret goes to their end. */
  const toText = useRef(false);
  /** Send was pressed while speech still had words to settle: it sends once they have. */
  const sendOnSettle = useRef(false);
  const sending = useRef<Promise<unknown> | null>(null);
  // Enter stops a take and Enter sends: the tail of the press that stopped it must not send words nobody has read.
  const press = usePress(drawing);
  // The mic turns from Hold to talk into Stop listening under the finger, and Discard opens beside it: the second tap
  // of a double tap, or a tap just as a take begins or ends, must not start or stop another one.
  const tap = usePress(listening);

  // The drag of a held mic: where it went down, which way it was first moved, and what it does now.
  const origin = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<'x' | 'y' | null>(null);
  /** How far the hint can slide left before it meets the clock. Measured when a hold begins. */
  const room = useRef(DISCARD_AT * 2);
  const [drag, setDrag] = useState<{ travel: number; locking: number; discarding: boolean } | null>(null);
  const pull = held ? drag : null;
  const travel = pull?.travel ?? 0;
  const locking = pull?.locking ?? 0;
  const discarding = pull?.discarding ?? false;

  const write = (next: string) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };

  const letGo = () => {
    pressedAt.current = null;
    origin.current = null;
    axis.current = null;
    setDrag(null);
  };
  const start = (key: boolean) => {
    swallowUp.current = false;
    sendOnSettle.current = false;
    setByKey(key);
    onListen?.();
  };
  const stop = () => {
    letGo();
    toText.current = true;
    onStop?.();
  };
  const lock = () => {
    letGo();
    onLock?.();
  };
  const discard = () => {
    letGo();
    toText.current = true;
    setTake((now) => ({ ...now, ending: 'discard' }));
    onDiscard?.();
    if (take.seen) write(take.base);
  };

  // Once the words have settled, they are the person's to fix: the caret waits at their end, in view.
  useLayoutEffect(() => {
    if (drawing || !toText.current) return;
    toText.current = false;
    const node = field.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    node.setSelectionRange(node.value.length, node.value.length);
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [drawing]);

  // Past six lines the box scrolls: while it listens, the newest words stay in view. Short of that it never scrolls,
  // so a line whose room is still opening does not push the ones above it up.
  useLayoutEffect(() => {
    if (!drawing || !scroller.current || !mirror.current) return;
    if (mirror.current.offsetHeight > ROOM) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [drawing, shown]);

  // Spoken words come in on their own, so a new line opens its room softly, and the keys and the voice under it glide
  // down rather than jump. Typing is never animated.
  useLayoutEffect(() => {
    const node = scroller.current;
    const copy = mirror.current;
    if (!drawing || still || !node || !copy) return;
    let last = Math.min(copy.offsetHeight, ROOM);
    let opening: Animation | null = null;
    const watch = new ResizeObserver(() => {
      const next = Math.min(copy.offsetHeight, ROOM);
      if (next === last) return;
      const from = opening?.playState === 'running' ? node.offsetHeight : last;
      last = next;
      opening?.cancel();
      if (reducedMotion()) return;
      opening = node.animate([{ height: `${from}px` }, { height: `${next}px` }], {
        duration: GROW_MS,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      });
    });
    watch.observe(copy);
    return () => watch.disconnect();
  }, [drawing, still]);

  // The mic can go while it has the keyboard, when the app finds it can't listen: then the caret takes the keyboard.
  // React lets go of a ref before it takes the node out of the page, so the focus is read there, while it still holds.
  const micHadKeys = useRef(false);
  const placeMic = useCallback((node: HTMLButtonElement | null) => {
    mic.current = node;
    if (!node) return;
    return () => {
      micHadKeys.current = node === document.activeElement;
      mic.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (voice || !micHadKeys.current) return;
    micHadKeys.current = false;
    field.current?.focus({ preventScroll: true });
  }, [voice]);

  // The hint slides from its place to the row's start, and no further: the clock fades out of its way.
  useLayoutEffect(() => {
    if (!held || !row.current || !slider.current) return;
    room.current = Math.max(24, row.current.clientWidth - slider.current.offsetWidth - 34);
  }, [held, byKey]);

  // Escape: while held it throws the take away, as a slide to the left would, since a held key cannot slide; once
  // hands-free it stops and keeps the words. The up arrow, while held, keeps it listening, as a slide up would.
  const keys = useRef({ held, stop, discard, lock });
  useEffect(() => {
    keys.current = { held, stop, discard, lock };
  });
  useEffect(() => {
    if (!live || still) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      // Not a key another menu or dialog already took, and not one pressed in something else on the page.
      if (event.defaultPrevented) return;
      const from = event.composedPath()[0];
      if (from !== document.body && !(from instanceof Node && root.current?.contains(from))) return;
      const now = keys.current;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (now.held) now.discard();
        else now.stop();
      } else if (event.key === 'ArrowUp' && now.held) {
        event.preventDefault();
        now.lock();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [live, still]);

  const onMicDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    // The mic keeps the keyboard, so Escape and a second press reach it, and a phone does not raise its keyboard.
    event.preventDefault();
    mic.current?.focus({ preventScroll: true });
    if (live) {
      if (tap(null, stop)) swallowUp.current = true;
      return;
    }
    const key = event.currentTarget;
    tap(null, () => {
      key.setPointerCapture(event.pointerId);
      pressedAt.current = performance.now();
      origin.current = { x: event.clientX, y: event.clientY };
      start(false);
    });
  };
  const onMicMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (pressedAt.current === null || !origin.current) return;
    const x = event.clientX - origin.current.x;
    const y = event.clientY - origin.current.y;
    // The first clear move picks the way: sideways to discard, up to lock. A drag never does both.
    if (!axis.current) {
      if (Math.max(Math.abs(x), Math.abs(y)) < AXIS_AT) return;
      axis.current = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
    }
    if (axis.current === 'y' && -y >= LOCK_AT) {
      lock();
      return;
    }
    const slid = axis.current === 'x' ? clamp(x, -room.current, 0) : 0;
    setDrag({
      travel: slid,
      locking: axis.current === 'y' ? clamp(-y / LOCK_AT, 0, 1) : 0,
      discarding: -slid >= Math.min(DISCARD_AT, room.current * 0.8),
    });
  };
  const onMicUp = () => {
    if (swallowUp.current) {
      swallowUp.current = false;
      return;
    }
    if (pressedAt.current === null) return;
    if (discarding) discard();
    else if (!axis.current && performance.now() - pressedAt.current < TAP_MS) lock();
    else stop();
  };
  const onMicLost = () => {
    if (pressedAt.current !== null) stop();
  };

  const isPress = (key: string) => key === ' ' || key === 'Enter';
  const onMicKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isPress(event.key)) return;
    event.preventDefault();
    if (event.repeat) return;
    micKey.current = event.key;
    if (live) {
      if (tap(null, stop)) swallowUp.current = true;
      return;
    }
    tap(null, () => {
      pressedAt.current = performance.now();
      start(true);
    });
  };
  const onMicKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isPress(event.key)) return;
    event.preventDefault();
    onMicUp();
  };
  // A click with no pointer and no key behind it comes from a screen reader, which cannot hold a key down:
  // there one press turns listening on, hands-free, and the next turns it off.
  const onMicClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail !== 0 || pressedAt.current !== null) return;
    tap(null, () => {
      if (live) stop();
      else {
        start(true);
        lock();
      }
    });
  };

  const deliver = () => {
    const out = text.trim();
    if (!out) return;
    const answer = onSend?.(out);
    setTake((now) => ({ ...now, said: '' }));
    if (value === undefined) setOwn('');
    field.current?.focus();
    return answer;
  };
  const send = (event: { detail: number } | null) => {
    if (!ready) {
      field.current?.focus();
      return;
    }
    press(event, () => {
      if (sending.current) return;
      if (!drawing) return deliver();
      // Speech still has words it is unsure of: stop it, and send once they have settled, never the guess.
      sendOnSettle.current = true;
      if (live) {
        letGo();
        setTake((now) => ({ ...now, ending: 'send' }));
        onStop?.();
      }
    });
  };
  // Before the settled words are painted, so the box never shows them lit for a frame and then empty.
  useLayoutEffect(() => {
    if (!sendOnSettle.current || drawing) return;
    sendOnSettle.current = false;
    // This send is outside the press, so its request is held here: Send takes no other until it has settled.
    const answer = deliver();
    if (!(answer instanceof Promise)) return;
    sending.current = answer;
    const free = () => {
      sending.current = null;
    };
    answer.then(free, free);
  });

  const onFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === micKey.current) {
      if (event.repeat) {
        event.preventDefault();
        return;
      }
      micKey.current = null;
    }
    if (event.key !== 'Enter' || event.shiftKey || composing(event)) return;
    event.preventDefault();
    if (!event.repeat) send(null);
  };

  // A click on the box's own surface goes to the text, unless the box is listening.
  const onBoxClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!live && !(event.target as HTMLElement).closest('button, textarea')) field.current?.focus();
  };

  // While the words are drawn they appear one by one; the field under them holds their place. A word keeps its place
  // in the line as its key, so a guess that changes ("Paul" to "call") changes in place.
  let word = -1;
  const drawn = drawing
    ? shown.split(/(\s+)/).map((piece, at) => {
        if (!piece || /^\s+$/.test(piece)) return <Fragment key={`s${at}`}>{piece}</Fragment>;
        word += 1;
        return (
          <span key={word} className="tt-word" data-old={word < baseWords} data-guess={word >= settledWords}>
            {piece}
          </span>
        );
      })
    : text;

  return (
    <div
      ref={root}
      className="tt"
      data-listening={listening ?? 'no'}
      data-drawing={drawing}
      data-voice={voice}
      data-look={look}
      data-pulling={travel < 0 || locking > 0}
      data-sliding={travel < 0}
      data-discarding={discarding}
      data-still={still}
    >
      <div className="tt-box" onClick={onBoxClick}>
        {/* The voice: the foot of the box itself, clipped to its round corners, under everything else in it. */}
        {voice && look === 'glow' && <Glow live={live} still={still} level={level} />}
        {voice && look !== 'glow' && (
          <div className="tt-edge" data-on={live} aria-hidden>
            {look === 'wave' ? (
              <Wave live={live} still={still} level={level} />
            ) : (
              <>
                <Ribbon live={live} still={still} level={level} />
                <span className="tt-edge-hue" />
              </>
            )}
          </div>
        )}

        {/* The box grows with the words. The drawn copy sits in the field's cell and gives the height. */}
        <div ref={scroller} className="tt-field">
          <div ref={mirror} className="tt-mirror" aria-hidden>
            {drawn}
            {'​'}
          </div>
          <textarea
            ref={field}
            className="tt-input"
            rows={1}
            value={text}
            readOnly={drawing}
            placeholder={drawing ? '' : (placeholder ?? words.placeholder)}
            aria-label={words.message}
            onChange={(event) => write(event.target.value)}
            onKeyDown={onFieldKey}
          />
        </div>

        <div className="tt-bar">
          <div ref={row} className="tt-listen" data-on={live} inert={!live}>
            <Clock live={live} still={still} stillAt={stillAt} format={words.time} />
            <span className="tt-room" />
            {/* Each opens its own room at the row's end, sideways. */}
            <span className="tt-end tt-end-hint" data-on={held} aria-hidden>
              <span className="tt-end-in">
                <span
                  ref={slider}
                  className="tt-slide"
                  style={{ transform: travel ? `translateX(${travel}px)` : undefined }}
                >
                  <span className="tt-slide-icon">
                    <ChevronLeft data-on={!discarding} />
                    <Trash2 data-on={discarding} />
                  </span>
                  {/* Both lines take the same room, so the hint keeps one width when it turns. */}
                  <span className="tt-slide-words">
                    <span data-on={!discarding}>{byKey ? words.slideKey : words.slide}</span>
                    <span data-on={discarding}>{words.releaseDiscard}</span>
                  </span>
                </span>
              </span>
            </span>
            <span className="tt-end" data-on={listening === 'locked'} inert={listening !== 'locked'}>
              <span className="tt-end-in">
                <button
                  type="button"
                  className="tt-discard"
                  aria-label={words.discardTake}
                  onClick={(event) => tap(event, discard)}
                  onKeyDown={holdOnce}
                >
                  {words.discard}
                </button>
              </span>
            </span>
          </div>

          {voice && (
            <span className="tt-mic-at">
              {/* Above a held mic: slide up to here to keep it listening. It rises and fills as the finger goes up. */}
              <span
                className="tt-lock"
                data-on={held}
                data-full={locking >= 1}
                aria-hidden
                style={{ transform: locking ? `translate(-50%, ${-locking * 16}px)` : undefined }}
              >
                <span className="tt-lock-fill" style={{ transform: `scaleY(${locking})` }} />
                <ChevronUp />
                <Lock />
              </span>
              <button
                ref={placeMic}
                type="button"
                className="tt-round tt-mic"
                aria-label={listening === 'locked' ? words.stopListening : held ? words.release : words.talk}
                data-tip={listening === 'locked' ? words.stopListening : words.talk}
                onPointerDown={onMicDown}
                onPointerMove={onMicMove}
                onPointerUp={onMicUp}
                onPointerCancel={onMicLost}
                onLostPointerCapture={onMicLost}
                onKeyDown={onMicKeyDown}
                onKeyUp={onMicKeyUp}
                onBlur={onMicLost}
                onClick={onMicClick}
                onContextMenu={(event) => event.preventDefault()}
              >
                <Mic />
                <i />
              </button>
            </span>
          )}
          <button
            type="button"
            className="tt-round tt-send"
            data-ready={ready && !drawing}
            aria-label={live ? words.stopAndSend : words.send}
            data-tip={live ? words.stopAndSend : words.send}
            onClick={send}
            onKeyDown={holdOnce}
          >
            <ArrowUp />
          </button>
        </div>
      </div>

      <span className="tt-sr" role="status">
        {still ? '' : take.said}
      </span>
    </div>
  );
}
