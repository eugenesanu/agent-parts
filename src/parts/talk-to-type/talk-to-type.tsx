'use client';

import {
  Fragment,
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { ArrowUp, ChevronLeft, ChevronUp, Lock, Mic, Trash2 } from 'lucide-react';

import './talk-to-type.css';

/** Hands-free after a tap: a press shorter than this, in ms, keeps the mic on instead of stopping it. */
const TAP_MS = 250;
/** How often a new bar joins the wave, in ms. */
const SAMPLE_MS = 75;
/** One bar and the gap after it, in px. */
const STEP = 6;
/** The strip's height, in px, and the height of a bar when nothing is heard: a small dot on the line. */
const TALL = 18;
const DOT = 3;
/** The edge wave: its strip along the foot of the box, and its tallest bar, in px. */
const EDGE_TALL = 14;
const EDGE_MAX = 12;
/** While held: how far a finger moves before the drag picks a way, how far left discards, how far up locks, in px. */
const AXIS_AT = 8;
const DISCARD_AT = 72;
const LOCK_AT = 52;

export type Listening = 'held' | 'locked';
/** Where the voice is drawn: a wave in the bar beside the keys, or along the foot of the box, as its bottom edge. */
export type WaveStyle = 'inline' | 'edge';
/** How far a held mic has been dragged from where it was pressed, in px: left and up are negative. */
export interface Pull {
  x: number;
  y: number;
}

export interface TalkToTypeProps {
  /** The words in the box: what was typed, and what speech has settled. Leave out to let the part keep it. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** The last few words speech is still unsure of. Drawn after the text in grey, until they settle into `value`. */
  guess?: string;
  /** "held" while the mic is held down, "locked" after a quick tap left it on. Leave out when it does not listen. */
  listening?: Listening;
  /** The mic was pressed: start listening, and set `listening` to "held". */
  onListen?: () => void;
  /** A quick tap, a drag up, or the up arrow: keep listening, hands-free, and set `listening` to "locked". */
  onLock?: () => void;
  /** Let go, tapped again, or Escape when hands-free: stop listening, settle `guess` into `value`, clear `listening`. */
  onStop?: () => void;
  /** A slide to the left, Escape while held, or Discard: throw away what was heard since the mic was pressed. */
  onDiscard?: () => void;
  onSend?: (text: string) => void;
  /** How loud the mic is now, 0 to 1, read on every frame. Leave out and the wave follows a calm made-up voice. */
  level?: () => number;
  waveStyle?: WaveStyle;
  /** Draws a held mic as dragged this far, for a film or a picture. Leave out and the person's own drag is drawn. */
  pull?: Pull;
  placeholder?: string;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** How many seconds it has listened when it is drawn: a still picture shows that moment, a live box goes on from it. */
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
  /** How long it has listened. */
  time: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  /** Read once by screen readers on each change. */
  listening: 'Listening. Let go to stop. Slide left to discard, or up to keep listening.',
  listeningKey: 'Listening. Let go to stop. Escape discards, the up arrow keeps listening.',
  listeningLocked: 'Listening. Press the mic again to stop.',
  heard: 'Check the words, then send.',
  discarded: 'Discarded what was just heard.',
};

/** Reduced motion: the wave keeps showing the voice, but stops sliding. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A voice that is not there: syllables, a rise and fall over a phrase, and a breath now and then. */
function madeUpVoice(seconds: number) {
  const syllables = Math.abs(Math.sin(seconds * 9.3)) * 0.6 + Math.abs(Math.sin(seconds * 3.7 + 1.3)) * 0.4;
  const phrase = 0.7 + 0.3 * Math.sin(seconds * 1.1 + 0.5);
  const breath = seconds % 3.4 > 3 ? 0.06 : 1;
  return Math.min(1, syllables * phrase * breath * (0.72 + Math.random() * 0.36));
}

/** The shape a still picture shows: a few words' worth of voice. */
const STILL_SHAPE = [
  0, 0, 0, 0.08, 0.2, 0.42, 0.3, 0.62, 0.5, 0.78, 0.4, 0.22, 0.05, 0, 0.14, 0.36, 0.7, 0.92, 0.66, 0.48, 0.74, 0.58,
  0.3, 0.12, 0, 0, 0.1, 0.28, 0.5, 0.84, 0.62, 0.4, 0.66, 0.9, 0.7, 0.44, 0.24, 0.5, 0.36, 0.16, 0.06, 0, 0.18, 0.46,
  0.72, 0.56, 0.8, 0.64, 0.38,
];

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** Sets one bar to a level, centred on the middle line: its two round ends move apart and the stretch between grows. */
function setBar(bar: Element, level: number) {
  const tall = DOT + clamp(level, 0, 1) * (TALL - DOT);
  const top = (TALL - tall) / 2;
  const [head, body, foot] = bar.children as HTMLCollectionOf<HTMLElement>;
  head.style.transform = `translateY(${top}px)`;
  body.style.transform = `translateY(${top + DOT / 2}px) scaleY(${(tall - DOT) / TALL})`;
  foot.style.transform = `translateY(${top + tall - DOT}px)`;
}

/** Sets one bar of the edge wave: it rises from the foot of the box, and a louder one is brighter. */
function setEdgeBar(bar: HTMLElement, level: number) {
  const loud = clamp(level, 0, 1);
  bar.style.transform = `translateY(${(EDGE_TALL - loud * EDGE_MAX).toFixed(2)}px)`;
  bar.style.opacity = (0.42 + loud * 0.58).toFixed(3);
}

/**
 * Where along the edge the voice is loudest, at x (0 at the left, 1 at the right) and t seconds: two slow swells
 * that drift across at different speeds and ways, so the loud part wanders and never repeats as a stiff wave.
 */
function swell(x: number, t: number) {
  const slow = Math.sin((x * 1.25 - t * 0.11) * Math.PI * 2);
  const slower = Math.sin((x * 2.7 + t * 0.07) * Math.PI * 2 + 1.7);
  return clamp(0.5 + 0.3 * slow + 0.2 * slower, 0, 1);
}

/** A bar's own grain in a still picture, the same on every render. */
const grainAt = (index: number) => 0.7 + 0.3 * Math.abs((Math.sin(index * 12.9898) * 43758.5453) % 1);

/**
 * The edge wave: one ribbon of voice the full width of the box, every bar moving at once. A bar's height is how loud
 * the voice is now, times where the swell is, times a grain of its own that keeps changing. Silence lays the whole
 * ribbon down to the line. One animation frame loop writes each bar's transform: React draws nothing again.
 */
/** How long a box drawn mid-take takes to ease from the still picture's ribbon into the live one. */
const WARM_MS = 400;

/** The edge bar a still picture shows. */
const stillEdge = (index: number, count: number) => 0.8 * swell(index / (count - 1), 3.2) * grainAt(index);

const Ribbon = memo(function Ribbon({
  live,
  still,
  level,
  at,
}: {
  live: boolean;
  still: boolean;
  level?: () => number;
  /** Seconds it has already listened: past 0 it starts from the still picture's ribbon, not from silence. */
  at: number;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(76);
  const reading = useRef(level);
  useEffect(() => {
    reading.current = level;
  }, [level]);

  useLayoutEffect(() => {
    const node = strip.current;
    if (!node) return;
    const measure = () => setCount(Math.max(8, Math.floor((node.clientWidth + STEP - 3) / STEP)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!still || !strip.current) return;
    const bars = strip.current.children as HTMLCollectionOf<HTMLElement>;
    for (let index = 0; index < bars.length; index++) setEdgeBar(bars[index], stillEdge(index, bars.length));
  }, [still, count]);

  useEffect(() => {
    if (!live || still || !strip.current) return;
    const bars = strip.current.children as HTMLCollectionOf<HTMLElement>;
    const grain = Array.from({ length: bars.length }, (_, index) => grainAt(index));
    const aim = grain.slice();
    const calm = reducedMotion();
    const started = performance.now();
    const warm = at > 0;
    let rolled = started;
    // Mid-take the voice is already up, as loud as the still picture draws it.
    let loud = warm ? 0.33 : 0;
    let frame = 0;
    for (let index = 0; index < bars.length; index++) setEdgeBar(bars[index], warm ? stillEdge(index, bars.length) : 0);
    const tick = (now: number) => {
      const heard = reading.current?.() ?? madeUpVoice(at + (now - started) / 1000);
      // Quick to rise with the voice, slower to settle, so a word swells and a pause lays it down.
      loud += (heard - loud) * (heard > loud ? 0.35 : 0.08);
      // A voice is mostly quiet in level terms: lifted, an ordinary word fills most of the strip where the swell is. The
      // hush of a room is cut, so a pause lays the ribbon flat.
      const voice = Math.min(1, Math.sqrt(Math.max(0, loud - 0.03)) * 1.45);
      if (!calm && now - rolled >= SAMPLE_MS) {
        rolled = now;
        for (let index = 0; index < aim.length; index++) aim[index] = 0.6 + Math.random() * 0.4;
      }
      const seconds = calm ? 3.2 : (warm ? 3.2 : 0) + (now - started) / 1000;
      const blend = warm ? Math.min(1, (now - started) / WARM_MS) : 1;
      for (let index = 0; index < bars.length; index++) {
        grain[index] += (aim[index] - grain[index]) * 0.25;
        const heardHere = voice * (0.22 + 0.78 * swell(index / (bars.length - 1), seconds)) * grain[index];
        setEdgeBar(
          bars[index],
          blend < 1 ? stillEdge(index, bars.length) * (1 - blend) + heardHere * blend : heardHere,
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, count, at]);

  return (
    <span ref={strip} className="tt-ribbon" aria-hidden>
      {Array.from({ length: count }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  );
});

/**
 * The voice as it is heard: the newest bar enters at the right while the rest slide left. Each bar is moved by a
 * transform from an animation frame, so React draws nothing again while it listens.
 */
/** The bars a still picture shows, its newest at the right. */
const stillShape = (count: number) => {
  const offset = STILL_SHAPE.length * 4 - count;
  return Array.from({ length: count }, (_, index) => STILL_SHAPE[(offset + index) % STILL_SHAPE.length]);
};

const Wave = memo(function Wave({
  live,
  still,
  level,
  at,
}: {
  live: boolean;
  still: boolean;
  level?: () => number;
  /** Seconds it has already listened: past 0 it starts from the still picture's bars, not from silence. */
  at: number;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(48);
  const reading = useRef(level);
  useEffect(() => {
    reading.current = level;
  }, [level]);
  useLayoutEffect(() => {
    const node = strip.current;
    if (!node) return;
    const measure = () => setCount(Math.max(8, Math.ceil(node.clientWidth / STEP) + 1));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  // A still picture: one fixed shape, its newest bars at the right.
  useLayoutEffect(() => {
    if (!still || !row.current) return;
    const bars = row.current.children;
    const shape = stillShape(bars.length);
    for (let index = 0; index < bars.length; index++) setBar(bars[index], shape[index]);
    row.current.style.transform = '';
  }, [still, count]);

  useEffect(() => {
    if (!live || still || !row.current) return;
    const bars = row.current.children;
    const history = at > 0 ? stillShape(bars.length) : new Array<number>(bars.length).fill(0);
    const calm = reducedMotion();
    const started = performance.now();
    let pushed = started;
    let frame = 0;
    const draw = () => {
      for (let index = 0; index < bars.length; index++) setBar(bars[index], history[index]);
    };
    draw();
    const tick = (now: number) => {
      if (now - pushed >= SAMPLE_MS) {
        pushed = now;
        history.shift();
        const heard = reading.current?.();
        history.push(heard === undefined ? madeUpVoice(at + (now - started) / 1000) : heard);
        draw();
      }
      // Between two bars the whole row slides on, so the wave moves at an even speed instead of in steps.
      const slide = calm ? 0 : ((now - pushed) / SAMPLE_MS) * STEP;
      if (row.current) row.current.style.transform = `translateX(${-slide}px)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, count, at]);

  return (
    <span ref={strip} className="tt-wave" aria-hidden>
      <span ref={row} className="tt-wave-row">
        {Array.from({ length: count }, (_, index) => (
          <i key={index} style={{ left: index * STEP }}>
            <b />
            <b />
            <b />
          </i>
        ))}
      </span>
    </span>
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
  useEffect(() => {
    if (!live || still) return;
    const started = performance.now();
    let shown = -1;
    let frame = 0;
    const tick = (now: number) => {
      const seconds = stillAt + Math.floor((now - started) / 1000);
      if (seconds !== shown && node.current) {
        shown = seconds;
        node.current.textContent = format(seconds);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, stillAt, format]);
  return (
    <span ref={node} className="tt-time" aria-hidden>
      {format(stillAt)}
    </span>
  );
}

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * A prompt box you can talk into. Hold the mic and the words land in the box as they are said; slide left to throw
 * them away, slide up or tap to keep it listening hands-free. Nothing is sent until the person has read the words.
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
  waveStyle = 'inline',
  pull: shownPull,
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
  const shown = live && guess ? (text ? `${text} ${guess}` : guess) : text;
  const ready = shown.trim().length > 0;
  const edge = waveStyle === 'edge';

  // What the box held when the mic was pressed: Discard goes back to it, and its words do not land again.
  const [take, setTake] = useState({ live, base: text });
  if (take.live !== live) setTake({ live, base: text });
  const baseWords = countWords(take.base);
  const settledWords = countWords(text);

  const field = useRef<HTMLTextAreaElement>(null);
  const mic = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLSpanElement>(null);
  /** When the mic went down, by pointer or key; null while it is not held. */
  const pressedAt = useRef<number | null>(null);
  /** The press that stopped a hands-free take: letting it go must start nothing. */
  const swallowUp = useRef(false);
  /** Set when the person stops listening: once it has stopped, the caret goes to the end of the words. */
  const toText = useRef(false);
  const [said, setSaid] = useState('');
  /** Held by a key, which cannot slide: the hint names the key instead. */
  const [byKey, setByKey] = useState(false);

  // The drag of a held mic: where it went down, which way it was first moved, and how far it is now.
  const origin = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<'x' | 'y' | null>(null);
  const [drag, setDrag] = useState<Pull | null>(null);
  /** How far the hint can slide left before it meets the clock. Measured when a hold begins. */
  const room = useRef(DISCARD_AT * 2);
  const pull = held ? (shownPull ?? drag) : null;
  const travel = pull ? clamp(pull.x, -room.current, 0) : 0;
  const discarding = Boolean(pull) && -travel >= Math.min(DISCARD_AT, room.current * 0.8);
  const locking = pull ? clamp(-pull.y / LOCK_AT, 0, 1) : 0;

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
    setByKey(key);
    setSaid(key ? words.listeningKey : words.listening);
    onListen?.();
  };
  const stop = () => {
    letGo();
    toText.current = true;
    setSaid(words.heard);
    onStop?.();
  };
  const lock = () => {
    letGo();
    setSaid(words.listeningLocked);
    onLock?.();
  };
  const discard = () => {
    letGo();
    toText.current = true;
    setSaid(words.discarded);
    onDiscard?.();
    write(take.base);
  };

  // Once it stops listening, the words are the person's to fix: the caret waits at their end.
  useLayoutEffect(() => {
    if (live || !toText.current) return;
    toText.current = false;
    const node = field.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    node.setSelectionRange(node.value.length, node.value.length);
  }, [live]);

  // The hint slides from its place to the row's start, and no further: the clock fades out of its way.
  useLayoutEffect(() => {
    if (!held || !row.current || !slider.current) return;
    room.current = Math.max(24, row.current.clientWidth - slider.current.offsetWidth - 30);
  }, [held, edge, byKey]);

  // Escape: while held it throws the take away, as a slide to the left would, since a held key cannot slide; once
  // hands-free it stops and keeps the words. The up arrow, while held, keeps it listening, as a slide up would.
  const keys = useRef({ held, stop, discard, lock });
  useEffect(() => {
    keys.current = { held, stop, discard, lock };
  });
  useEffect(() => {
    if (!live || still) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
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
      swallowUp.current = true;
      stop();
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pressedAt.current = performance.now();
    origin.current = { x: event.clientX, y: event.clientY };
    start(false);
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
    setDrag(axis.current === 'x' ? { x: Math.min(0, x), y: 0 } : { x: 0, y: Math.min(0, y) });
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
    if (live) {
      swallowUp.current = true;
      stop();
      return;
    }
    pressedAt.current = performance.now();
    start(true);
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
    if (live) stop();
    else {
      start(true);
      lock();
    }
  };

  const send = () => {
    if (!ready) {
      field.current?.focus();
      return;
    }
    if (live) {
      letGo();
      onStop?.();
    }
    onSend?.(shown.trim());
    setSaid('');
    if (value === undefined) setOwn('');
    field.current?.focus();
  };

  const onFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  // A click on the box's own surface goes to the text, unless the box is listening.
  const onBoxClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!live && !(event.target as HTMLElement).closest('button, textarea')) field.current?.focus();
  };

  // While it listens the words are drawn one by one, so each can land; the field under them holds their place.
  let word = -1;
  const drawn = live
    ? shown.split(/(\s+)/).map((piece, at) => {
        if (!piece || /^\s+$/.test(piece)) return <Fragment key={`s${at}`}>{piece}</Fragment>;
        word += 1;
        return (
          <span
            key={`${word}:${piece}`}
            className="tt-word"
            data-old={word < baseWords}
            data-guess={word >= settledWords}
          >
            {piece}
          </span>
        );
      })
    : text;

  return (
    <div
      className="tt"
      data-listening={listening ?? 'no'}
      data-wave={waveStyle}
      data-pulling={Boolean(pull) && (pull?.x !== 0 || pull?.y !== 0)}
      data-sliding={travel < 0}
      data-discarding={discarding}
      data-still={still}
    >
      <div className="tt-box" onClick={onBoxClick}>
        {/* The edge wave: the foot of the box itself, clipped to its round corners, under everything else in it. */}
        {edge && (
          <div className="tt-edge" data-on={live} aria-hidden>
            <Ribbon live={live} still={still} level={level} at={stillAt} />
            <span className="tt-edge-hue" />
          </div>
        )}

        {/* The box grows with the words. The drawn copy sits in the field's cell and gives the height. */}
        <div className="tt-field">
          <div className="tt-mirror" aria-hidden>
            {drawn}
            {'​'}
          </div>
          <textarea
            ref={field}
            className="tt-input"
            rows={1}
            value={text}
            readOnly={live}
            placeholder={live ? '' : (placeholder ?? words.placeholder)}
            aria-label={words.message}
            onChange={(event) => write(event.target.value)}
            onKeyDown={onFieldKey}
          />
        </div>

        <div className="tt-bar">
          <div ref={row} className="tt-listen" data-on={live} inert={!live}>
            <Clock live={live} still={still} stillAt={stillAt} format={words.time} />
            {edge ? (
              <span className="tt-room" />
            ) : (
              <span className="tt-inline" style={{ clipPath: travel ? `inset(0 ${-travel - 2}px 0 0)` : undefined }}>
                <Wave live={live} still={still} level={level} at={stillAt} />
              </span>
            )}
            {/* Each opens its own room beside the wave, so the wave always reaches the words after it. */}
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
                <button type="button" className="tt-discard" aria-label={words.discardTake} onClick={discard}>
                  {words.discard}
                </button>
              </span>
            </span>
          </div>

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
              ref={mic}
              type="button"
              className="tt-round tt-mic"
              aria-label={listening === 'locked' ? words.stopListening : listening ? words.release : words.talk}
              aria-pressed={live}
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
          <button
            type="button"
            className="tt-round tt-send"
            data-ready={ready && !live}
            aria-label={live ? words.stopAndSend : words.send}
            data-tip={live ? words.stopAndSend : words.send}
            onClick={send}
          >
            <ArrowUp />
          </button>
        </div>
      </div>

      <span className="tt-sr" role="status">
        {still ? '' : said}
      </span>
    </div>
  );
}
