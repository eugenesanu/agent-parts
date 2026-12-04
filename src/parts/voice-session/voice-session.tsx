'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone } from 'lucide-react';

import './voice-session.css';

export type VoicePhase = 'listening' | 'thinking' | 'speaking' | 'interrupted' | 'ended';

export interface VoiceLine {
  /** Who says it. */
  from: 'you' | 'agent';
  text: string;
  /**
   * How many characters of it are said so far. Leave out once all of it is said.
   * The person's words show whole, as they land. The agent's are typed in step with its voice.
   */
  said?: number;
  /** It stopped there because the person cut in. The rest of it is never shown. */
  cut?: boolean;
}

export interface VoiceSessionProps {
  /** Who the person talks to: "Billing agent". */
  title: string;
  /** Seconds since the call began. */
  seconds: number;
  phase: VoicePhase;
  /** The person's microphone is off. The agent can still speak. */
  muted?: boolean;
  /** The line being said now. */
  line?: VoiceLine;
  /** The line before it, drawn faded. */
  previous?: VoiceLine;
  /** How loud whoever speaks is right now, from 0 to 1, read once a frame. Leave out for a calm made-up voice. */
  level?: () => number;
  onMute?: (muted: boolean) => void;
  onEnd?: () => void;
  /** Give it to offer a new call once this one has ended. Without it the keys fold away. */
  onRestart?: () => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  interrupted: 'You cut in',
  muted: 'Muted',
  ended: 'Call ended',
  mute: 'Mute',
  unmute: 'Unmute',
  end: 'End',
  restart: 'Call again',
  you: 'You',
  clock: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  /** Read once by screen readers when a line has been said in full. */
  said: (who: string, text: string) => `${who}: ${text}`,
};

type Status = 'listening' | 'thinking' | 'speaking' | 'interrupted' | 'muted' | 'ended';
/** What the figure draws: the person's voice, the agent's, a row of dots with light passing, or dots at rest. */
type Mode = 'you' | 'agent' | 'think' | 'off';

/* The wave ------------------------------------------------------------------------------------------------- */

/** The strip's height and the bars: 4px wide, 4px apart, one more on each side than the strip shows. */
const TALL = 72;
const DOT = 4;
const STEP = 8;
const BARS = 32;
/** A new bar comes in at the right every 70ms. */
const PERIOD = 70;

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (t: number) => {
  const whole = Math.floor(t);
  const part = t - whole;
  const ease = part * part * (3 - 2 * part);
  return hash(whole) * (1 - ease) + hash(whole + 1) * ease;
};

/** A made-up voice, from 0 to 1: syllables, louder and softer words, and short pauses. For demos and tests. */
export function speechLevel(seconds: number) {
  const syllable = Math.abs(Math.sin(seconds * 8.6 + noise(seconds * 2) * 3)) ** 0.6;
  const phrase = 0.35 + 0.65 * noise(seconds * 1.6 + 7);
  const pause = noise(seconds * 0.9 + 3) < 0.22 ? 0.12 : 1;
  return Math.min(1, 0.06 + 0.9 * syllable * phrase * pause);
}

/** Someone who is quiet: the dots breathe a little, so a live microphone never looks dead. */
const quiet = (seconds: number) => 0.02 + 0.03 * noise(seconds * 3) * (0.5 + 0.5 * Math.sin(seconds * 2.3));

function Wave({ mode, level, still, cutIn }: { mode: Mode; level?: () => number; still: boolean; cutIn: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  // Kept across modes, so a change of speaker carries on from the bars already drawn. Each bar keeps the colour of
  // whoever made it: when the person cuts in, their white bars come in while the agent's grey ones scroll away.
  const live = useRef({
    history: new Float32Array(BARS),
    agent: new Uint8Array(BARS),
    amp: 0,
    band: 0,
    frac: 0,
    peak: 0,
  });
  const modeNow = useRef(mode);
  const levelNow = useRef(level);
  useLayoutEffect(() => {
    modeNow.current = mode;
    levelNow.current = level;
  });

  useEffect(() => {
    const node = row.current;
    if (!node) return;
    const bars = [...node.children] as HTMLElement[];
    const s = live.current;

    // Each bar is two round ends and the stretch between them, so it stays round at every height: a dot when quiet.
    const draw = (shift: number, light: number, dim: number) => {
      node.style.transform = `translateX(${-shift * STEP}px)`;
      bars.forEach((bar, index) => {
        const tall = DOT + (TALL - DOT) * Math.min(1, s.history[index]) * s.amp;
        const top = (TALL - tall) / 2;
        const [head, body, foot] = Array.from(bar.children) as HTMLElement[];
        head.style.transform = `translateY(${top}px)`;
        foot.style.transform = `translateY(${top + tall - DOT}px)`;
        body.style.transform = `translateY(${top + DOT / 2}px) scaleY(${(tall - DOT) / TALL})`;
        const near = Math.exp(-(((index - light) / 2.6) ** 2));
        bar.style.opacity = String(1 - s.band * dim * (1 - near));
        const agent = String(s.agent[index] === 1);
        if (bar.dataset.agent !== agent) bar.dataset.agent = agent;
      });
    };

    if (still) {
      const sounding = mode === 'you' || mode === 'agent';
      // A picture of a cut-in shows the moment itself: the agent's grey bars, then the person's white ones.
      const cutAt = cutIn ? Math.round(BARS * 0.55) : 0;
      for (let index = 0; index < BARS; index++) {
        const agent = mode === 'agent' || index < cutAt;
        s.history[index] = sounding ? speechLevel(index * 0.075 + (agent ? 3.1 : 8.4)) : 0;
        s.agent[index] = agent ? 1 : 0;
      }
      s.amp = sounding ? 1 : 0;
      s.band = mode === 'think' ? 1 : 0;
      s.frac = 0;
      draw(0, BARS * 0.55, 0.72);
      return;
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const at = modeNow.current;
      const seconds = now / 1000;
      const sounding = at === 'you' || at === 'agent';
      const value = sounding ? (levelNow.current?.() ?? (at === 'agent' ? speechLevel(seconds) : quiet(seconds))) : 0;
      // The loudest moment of each 70ms is what its bar shows, so a short peak from a real microphone is not lost.
      s.peak = Math.max(s.peak, value);
      s.frac += dt / PERIOD;
      while (s.frac >= 1) {
        s.history.copyWithin(0, 1);
        s.history[BARS - 1] = s.peak;
        s.agent.copyWithin(0, 1);
        s.agent[BARS - 1] = at === 'agent' ? 1 : 0;
        s.peak = 0;
        s.frac -= 1;
      }
      // Bars glide to a new speaker's heights in about a third of a second, never jump.
      const ease = reduce ? 1 : 1 - Math.exp(-dt / 110);
      s.amp += ((sounding ? 1 : 0) - s.amp) * ease;
      s.band += ((at === 'think' ? 1 : 0) - s.band) * ease;
      // With reduced motion the bars step instead of sliding, and the light stands still.
      const light = reduce ? -100 : ((seconds % 1.9) / 1.9) * (BARS + 10) - 5;
      draw(reduce ? 0 : s.frac, light, reduce ? 0.5 : 0.72);
      // At rest nothing moves, so the loop stops until the mode changes.
      if (at === 'off' && s.amp < 0.002 && s.band < 0.002) return;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [still, mode, cutIn]);

  return (
    <div className="vs-figure" data-mode={mode} aria-hidden>
      <div ref={row} className="vs-row">
        {Array.from({ length: BARS }, (_, index) => (
          <span key={index} className="vs-bar" style={{ left: index * STEP }}>
            <i className="vs-end" />
            <i className="vs-body" />
            <i className="vs-end" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* Words ---------------------------------------------------------------------------------------------------- */

/**
 * Swaps one piece of text for the next in the same place: the old one leaves upward as the new one rises in.
 * With fit, the room it takes eases to the new width, so what sits beside it glides instead of jumping.
 */
function Swap({
  value,
  shine = false,
  roll = false,
  fit = false,
}: {
  value: string;
  shine?: boolean;
  roll?: boolean;
  fit?: boolean;
}) {
  const [now, setNow] = useState({ value, shine, turn: 0 });
  const [gone, setGone] = useState<{ value: string; shine: boolean } | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);
  if (value !== now.value) {
    setGone({ value: now.value, shine: now.shine });
    setNow({ value, shine, turn: now.turn + 1 });
  } else if (shine !== now.shine) {
    setNow({ ...now, shine });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!fit || !element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [fit, now.turn]);

  return (
    <span
      className="vs-swap"
      data-roll={roll}
      data-fit={fit}
      style={fit && wide !== undefined ? { width: wide } : undefined}
    >
      {gone && (
        <span key={`gone-${now.turn}`} className="vs-swap-gone" data-shine={gone.shine} aria-hidden>
          {gone.value}
        </span>
      )}
      <span key={now.turn} ref={node} className="vs-swap-now" data-shine={now.shine} data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** The call time, where only the digit that changed moves. */
function Clock({ text }: { text: string }) {
  const chars = [...text];
  return (
    <>
      {chars.map((char, index) => {
        // Counted from the right, so the last digit stays the same piece while the minutes grow.
        const place = chars.length - index;
        return /\d/.test(char) ? <Swap key={place} value={char} roll /> : <span key={place}>{char}</span>;
      })}
    </>
  );
}

/** What of a line has been said. The person's words land whole; the agent's letters are typed. */
function Said({ line }: { line: VoiceLine }) {
  const upTo = Math.min(line.said ?? line.text.length, line.text.length);
  if (line.from === 'agent') {
    return (
      <>
        {line.cut ? line.text.slice(0, upTo).trimEnd() : line.text.slice(0, upTo)}
        {line.cut && <span className="vs-cut"> —</span>}
      </>
    );
  }
  const landed = [...line.text.matchAll(/\S+/g)].filter((word) => (word.index ?? 0) + word[0].length <= upTo);
  return (
    <>
      {landed.map((word, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <span className="vs-word">{word[0]}</span>
        </span>
      ))}
      {line.cut && <span className="vs-cut"> —</span>}
    </>
  );
}

const keyOf = (line?: VoiceLine) => (line ? `${line.from}:${line.text}` : 'none');
const textOf = (line: VoiceLine) => line.text.slice(0, line.said ?? line.text.length).trim();

/**
 * A live voice call with an agent. One figure says who is talking (the person in white, the agent in grey, a row of
 * dots while it thinks), one word says it, and a caption shows the line in progress. Mute and End stay in place for
 * the whole call.
 */
export function VoiceSession({
  title,
  seconds,
  phase,
  muted = false,
  line,
  previous,
  level,
  onMute,
  onEnd,
  onRestart,
  still = false,
  words: ownWords,
}: VoiceSessionProps) {
  const words = { ...WORDS, ...ownWords };
  const ended = phase === 'ended';
  const status: Status = ended ? 'ended' : muted && phase === 'listening' ? 'muted' : phase;
  // A muted microphone draws nothing of the person. The agent can still think and speak.
  const mode: Mode =
    ended || (muted && (phase === 'listening' || phase === 'interrupted'))
      ? 'off'
      : phase === 'speaking'
        ? 'agent'
        : phase === 'thinking'
          ? 'think'
          : 'you';

  const muteKey = useRef<HTMLButtonElement>(null);
  const endKey = useRef<HTMLButtonElement>(null);
  const said = useRef<HTMLSpanElement>(null);

  // Once the call ends Mute folds away. A keyboard on it goes to the key left in its row, or to the words.
  useLayoutEffect(() => {
    if (!ended || document.activeElement !== muteKey.current) return;
    (onRestart ? endKey.current : said.current)?.focus({ preventScroll: true });
  }, [ended, onRestart]);

  // The caption hangs under the word. Once it outgrows its room, its newest words stay in view at the foot and the
  // lines above slide up into place instead of jumping.
  const room = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const lift = useRef(0);
  useLayoutEffect(() => {
    const box = room.current;
    const node = caption.current;
    if (!box || !node) return;
    const over = Math.max(0, node.offsetHeight - box.clientHeight);
    const moved = over - lift.current;
    lift.current = over;
    box.dataset.over = String(over > 0);
    node.style.marginTop = over ? `${-over}px` : '';
    if (still || moved === 0 || Math.abs(moved) > 60) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    node.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], {
      duration: 300,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  });

  const who = (from: VoiceLine['from']) => (from === 'you' ? words.you : title);
  const finished = previous ? words.said(who(previous.from), textOf(previous)) : '';

  return (
    <div className="vs" data-status={status} data-still={still}>
      <div className="vs-head">
        <div className="vs-title">{title}</div>
        <span className="vs-time" aria-hidden>
          <Clock text={words.clock(seconds)} />
        </span>
      </div>

      <Wave mode={mode} level={level} still={still} cutIn={phase === 'interrupted'} />

      <div className="vs-status">
        <span ref={said} tabIndex={-1} className="vs-status-in">
          <Swap value={words[status]} shine={status === 'thinking'} />
        </span>
      </div>

      {/* The line in progress, and the one before it, faded. Read out once each line is whole, not word by word. */}
      <div ref={room} className="vs-caption" aria-hidden>
        <div ref={caption} className="vs-caption-in">
          {previous && (
            <p key={keyOf(previous)} className="vs-prev">
              <Said line={previous} />
            </p>
          )}
          <p key={keyOf(line)} className="vs-now" data-from={line?.from}>
            {line && <Said line={line} />}
          </p>
        </div>
      </div>

      {/* Both keys stay where they are for the whole call. Once it ends, End takes the row as the way to call again. */}
      <div className="vs-keys" data-ended={ended} data-again={Boolean(onRestart)} inert={ended && !onRestart}>
        <div className="vs-slot" inert={ended}>
          <button ref={muteKey} type="button" className="vs-key" aria-pressed={muted} onClick={() => onMute?.(!muted)}>
            <span key={String(muted)} className="vs-icon">
              {muted ? <MicOff /> : <Mic />}
            </span>
            <Swap value={muted ? words.unmute : words.mute} fit />
          </button>
        </div>
        <div className="vs-slot">
          <button ref={endKey} type="button" className="vs-key" onClick={ended ? onRestart : onEnd}>
            <span key={String(ended)} className="vs-icon">
              {ended ? <Phone /> : <i className="vs-square" />}
            </span>
            <Swap value={ended ? words.restart : words.end} fit />
          </button>
        </div>
      </div>

      <span className="vs-sr" role="status">
        {words[status]}
      </span>
      <span className="vs-sr" aria-live="polite">
        {finished}
      </span>
    </div>
  );
}
