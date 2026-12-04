'use client';

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { ArrowUp, Mic } from 'lucide-react';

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

export type Listening = 'held' | 'locked';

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
  /** The press was a quick tap: keep listening, hands-free, and set `listening` to "locked". */
  onLock?: () => void;
  /** Let go, tapped again, or Escape: stop listening, settle `guess` into `value`, and clear `listening`. */
  onStop?: () => void;
  /** Throw away what was heard since the mic was pressed. The part also puts the box back as it was before. */
  onDiscard?: () => void;
  onSend?: (text: string) => void;
  /** How loud the mic is now, 0 to 1, read on every frame. Leave out and the wave follows a calm made-up voice. */
  level?: () => number;
  placeholder?: string;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** In a still picture: how many seconds it has listened. */
  stillAt?: number;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  placeholder: 'Ask, or say what to do',
  message: 'Message',
  talk: 'Hold to talk',
  release: 'Release to stop',
  stopListening: 'Stop listening',
  discard: 'Discard',
  discardTake: 'Discard what was just heard',
  send: 'Send',
  stopAndSend: 'Stop and send',
  /** How long it has listened. */
  time: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  /** Read once by screen readers on each change. */
  listening: 'Listening. Let go to stop.',
  listeningLocked: 'Listening. Press the mic again to stop.',
  heard: 'Check the words, then send.',
  discarded: 'Discarded what was just heard.',
};

/** Reduced motion: the wave keeps showing the voice, but stops sliding. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A voice that is not there: syllables, a rise and fall over a phrase, and a breath now and then. */
function madeUpVoice(seconds: number) {
  const syllables = Math.abs(Math.sin(seconds * 9.3)) * 0.6 + Math.abs(Math.sin(seconds * 3.7 + 1.3)) * 0.4;
  const phrase = 0.55 + 0.45 * Math.sin(seconds * 1.1 + 0.5);
  const breath = seconds % 2.6 > 2.2 ? 0.06 : 1;
  return Math.min(1, syllables * phrase * breath * (0.72 + Math.random() * 0.36));
}

/** The shape a still picture shows: a few words' worth of voice. */
const STILL_SHAPE = [
  0, 0, 0, 0.08, 0.2, 0.42, 0.3, 0.62, 0.5, 0.78, 0.4, 0.22, 0.05, 0, 0.14, 0.36, 0.7, 0.92, 0.66, 0.48, 0.74, 0.58,
  0.3, 0.12, 0, 0, 0.1, 0.28, 0.5, 0.84, 0.62, 0.4, 0.66, 0.9, 0.7, 0.44, 0.24, 0.5, 0.36, 0.16, 0.06, 0, 0.18, 0.46,
  0.72, 0.56, 0.8, 0.64, 0.38,
];

/** Sets one bar to a level, centred on the middle line: its two round ends move apart and the stretch between grows. */
function setBar(bar: Element, level: number) {
  const tall = DOT + Math.max(0, Math.min(1, level)) * (TALL - DOT);
  const top = (TALL - tall) / 2;
  const [head, body, foot] = bar.children as HTMLCollectionOf<HTMLElement>;
  head.style.transform = `translateY(${top}px)`;
  body.style.transform = `translateY(${top + DOT / 2}px) scaleY(${(tall - DOT) / TALL})`;
  foot.style.transform = `translateY(${top + tall - DOT}px)`;
}

/**
 * The voice as it is heard: bars centred on a line, the newest entering at the right while the rest slide left.
 * Each bar is moved by a transform from an animation frame, so React draws nothing again while it listens.
 */
function Wave({ live, still, level }: { live: boolean; still: boolean; level?: () => number }) {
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
    const offset = STILL_SHAPE.length * 4 - bars.length;
    for (let index = 0; index < bars.length; index++) {
      setBar(bars[index], STILL_SHAPE[(offset + index) % STILL_SHAPE.length]);
    }
    row.current.style.transform = '';
  }, [still, count]);

  useEffect(() => {
    if (!live || still || !row.current) return;
    const bars = row.current.children;
    const history = new Array<number>(bars.length).fill(0);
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
        history.push(heard === undefined ? madeUpVoice((now - started) / 1000) : heard);
        draw();
      }
      // Between two bars the whole row slides on, so the wave moves at an even speed instead of in steps.
      const slide = calm ? 0 : ((now - pushed) / SAMPLE_MS) * STEP;
      if (row.current) row.current.style.transform = `translateX(${-slide}px)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, count]);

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
}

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
      const seconds = Math.floor((now - started) / 1000);
      if (seconds !== shown && node.current) {
        shown = seconds;
        node.current.textContent = format(seconds);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still, format]);
  return (
    <span ref={node} className="tt-time" aria-hidden>
      {format(still ? stillAt : 0)}
    </span>
  );
}

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * A prompt box you can talk into. Hold the mic and the words land in the box as they are said; a quick tap keeps it
 * listening hands-free. Nothing is sent until the person has read the words and fixed what was misheard.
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
  placeholder,
  still = false,
  stillAt = 0,
  words: ownWords,
}: TalkToTypeProps) {
  const words = { ...WORDS, ...ownWords };
  const [own, setOwn] = useState(defaultValue);
  const text = value ?? own;
  const live = Boolean(listening);
  const shown = live && guess ? (text ? `${text} ${guess}` : guess) : text;
  const ready = shown.trim().length > 0;

  // What the box held when the mic was pressed: Discard goes back to it, and its words do not land again.
  const [take, setTake] = useState({ live, base: text });
  if (take.live !== live) setTake({ live, base: text });
  const baseWords = countWords(take.base);
  const settledWords = countWords(text);

  const field = useRef<HTMLTextAreaElement>(null);
  const mic = useRef<HTMLButtonElement>(null);
  /** When the mic went down, by pointer or key; null while it is not held. */
  const pressedAt = useRef<number | null>(null);
  /** The press that stopped a hands-free take: letting it go must start nothing. */
  const swallowUp = useRef(false);
  /** Set when the person stops listening: once it has stopped, the caret goes to the end of the words. */
  const toText = useRef(false);
  const [said, setSaid] = useState('');

  const write = (next: string) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };

  const start = () => {
    setSaid(words.listening);
    onListen?.();
  };
  const stop = () => {
    pressedAt.current = null;
    toText.current = true;
    setSaid(words.heard);
    onStop?.();
  };
  const lock = () => {
    pressedAt.current = null;
    setSaid(words.listeningLocked);
    onLock?.();
  };
  const discard = () => {
    pressedAt.current = null;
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

  // Escape stops listening and keeps the words, wherever the keyboard is.
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });
  useEffect(() => {
    if (!live || still) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') stopRef.current();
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
    start();
  };
  const onMicUp = () => {
    if (swallowUp.current) {
      swallowUp.current = false;
      return;
    }
    if (pressedAt.current === null) return;
    if (performance.now() - pressedAt.current < TAP_MS) lock();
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
    start();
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
      start();
      lock();
    }
  };

  const send = () => {
    if (!ready) {
      field.current?.focus();
      return;
    }
    if (live) {
      pressedAt.current = null;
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
    <div className="tt" data-listening={listening ?? 'no'} data-still={still}>
      <div className="tt-box" onClick={onBoxClick}>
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
          <div className="tt-listen" data-on={live} inert={!live}>
            <Clock live={live} still={still} stillAt={stillAt} format={words.time} />
            <Wave live={live} still={still} level={level} />
            {/* Each opens its own room beside the wave, so the wave always reaches the words after it. */}
            <span className="tt-end tt-end-hint" data-on={listening === 'held'} aria-hidden>
              <span className="tt-end-in">
                <span className="tt-hint">{words.release}</span>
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

          <button
            ref={mic}
            type="button"
            className="tt-round tt-mic"
            aria-label={listening === 'locked' ? words.stopListening : listening ? words.release : words.talk}
            aria-pressed={live}
            data-tip={listening === 'locked' ? words.stopListening : words.talk}
            onPointerDown={onMicDown}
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
