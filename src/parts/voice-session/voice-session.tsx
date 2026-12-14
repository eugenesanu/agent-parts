'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone } from 'lucide-react';

import { holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

import './voice-session.css';

export type VoicePhase = 'listening' | 'thinking' | 'speaking' | 'interrupted' | 'ended';

export interface VoiceLine {
  /** Stays the same while the line grows, and differs from every other line in the call. */
  id: string;
  /** Who says it. */
  from: 'you' | 'agent';
  text: string;
  /**
   * How many characters of it are out so far; leave it out to show all of it. The person's words show whole as they
   * land. The agent's are typed in step with its voice.
   */
  said?: number;
  /**
   * `false` while its words may still change, as with live speech recognition. A screen reader reads each line once,
   * as soon as it is final and all of it is out, or once it is cut.
   */
  final?: boolean;
  /** It stopped there because the person cut in. The rest of it is never shown. */
  cut?: boolean;
}

export interface VoiceSessionProps {
  /** Who the person talks to: "Billing agent". */
  title: string;
  /** Seconds since the call began. A fraction is dropped. */
  seconds: number;
  phase: VoicePhase;
  /** The person's microphone is off. The agent can still speak. */
  muted?: boolean;
  /** The line being said now. */
  line?: VoiceLine;
  /** The line before it, drawn faded. */
  previous?: VoiceLine;
  /** How loud the person's microphone is right now, from 0 to 1, read once a frame. Without it their voice is flat bars. */
  level?: () => number;
  /** How loud the agent's voice is right now, from 0 to 1, read once a frame. Without it its voice is flat bars. */
  agentLevel?: () => number;
  onMute?: (muted: boolean) => void;
  /** Return a promise and the key waits until it settles, so a slow hang-up is never asked for twice. */
  onEnd?: () => void | Promise<unknown>;
  /**
   * Give it to offer a new call once this one has ended. Without it the keys fade and their row folds away. Return a
   * promise and the key waits until it settles.
   */
  onRestart?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  /** The bars a still picture draws, oldest first, each from 0 to 1. Without them its voice is flat bars. */
  stillLevels?: number[];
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
  /** Where a line stops because the person cut in. */
  cut: ' —',
  /** The call time, from whole seconds. */
  clock: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  /** Read once by screen readers when a line is whole. */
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
/** A voice the app gives no loudness for: bars at one steady height, never a made-up wave. */
const FLAT = 0.18;

const clamp = (value: number) => Math.max(0, Math.min(1, value));

function Wave({
  mode,
  level,
  agentLevel,
  still,
  stillLevels,
  cutIn,
}: {
  mode: Mode;
  level?: (() => number) | undefined;
  agentLevel?: (() => number) | undefined;
  still: boolean;
  stillLevels?: number[] | undefined;
  cutIn: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  // Kept across modes, so a change of speaker carries on from the bars already drawn. Each bar keeps the voice of
  // whoever made it: when the person cuts in, their bright bars come in while the agent's softer ones scroll away.
  const live = useRef({
    history: new Float32Array(BARS),
    agent: new Uint8Array(BARS),
    amp: 0,
    band: 0,
    frac: 0,
    peak: 0,
  });
  const read = useRef({ level, agentLevel });
  useLayoutEffect(() => {
    read.current = { level, agentLevel };
  });

  useEffect(() => {
    const node = row.current;
    if (!node) return;
    const bars = [...node.children] as HTMLElement[];
    const s = live.current;
    const sounding = mode === 'you' || mode === 'agent';

    // Each bar is two round ends and the stretch between them, so it stays round at every height: a dot when quiet.
    const draw = (shift: number, light: number, dim: number) => {
      node.style.transform = `translateX(${-shift * STEP}px)`;
      bars.forEach((bar, index) => {
        const tall = DOT + (TALL - DOT) * s.history[index]! * s.amp;
        const top = (TALL - tall) / 2;
        const [head, body, foot] = Array.from(bar.children) as [HTMLElement, HTMLElement, HTMLElement];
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
      // A picture of a cut-in shows the moment itself: the agent's softer bars, then the person's bright ones.
      const cutAt = cutIn ? Math.round(BARS * 0.55) : 0;
      const given = stillLevels?.slice(-BARS);
      for (let index = 0; index < BARS; index++) {
        const value = given ? (given[index - (BARS - given.length)] ?? 0) : FLAT;
        s.history[index] = sounding ? clamp(value) : 0;
        s.agent[index] = mode === 'agent' || index < cutAt ? 1 : 0;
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
      const voice = mode === 'agent' ? read.current.agentLevel : read.current.level;
      const value = sounding ? clamp(voice ? voice() : FLAT) : 0;
      // The loudest moment of each 70ms is what its bar shows, so a short peak from a real microphone is not lost.
      s.peak = Math.max(s.peak, value);
      s.frac += dt / PERIOD;
      while (s.frac >= 1) {
        s.history.copyWithin(0, 1);
        s.history[BARS - 1] = s.peak;
        s.agent.copyWithin(0, 1);
        s.agent[BARS - 1] = mode === 'agent' ? 1 : 0;
        s.peak = 0;
        s.frac -= 1;
      }
      // Bars glide to a new speaker's heights in about a third of a second, never jump.
      const ease = reduce ? 1 : 1 - Math.exp(-dt / 110);
      s.amp += ((sounding ? 1 : 0) - s.amp) * ease;
      s.band += ((mode === 'think' ? 1 : 0) - s.band) * ease;
      // With reduced motion the bars step instead of sliding, and the light stands still.
      const seconds = now / 1000;
      const light = reduce ? -100 : ((seconds % 1.9) / 1.9) * (BARS + 10) - 5;
      draw(reduce ? 0 : s.frac, light, reduce ? 0.5 : 0.72);
      // At rest nothing moves, so the loop stops until the mode changes. The bars it drew belong to the voice that
      // stopped: an unmute or a new call starts from dots, never from the last call's voice.
      if (mode === 'off' && s.amp < 0.002 && s.band < 0.002) {
        s.history.fill(0);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [still, stillLevels, mode, cutIn]);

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
      <i className="vs-hue" />
    </div>
  );
}

/* Words ---------------------------------------------------------------------------------------------------- */

/** Swaps one piece of text for the next in the same place: the old one leaves upward as the new one rises in. */
function Swap({ value, shine = false, roll = false }: { value: string; shine?: boolean; roll?: boolean }) {
  const [now, setNow] = useState({ value, shine, turn: 0 });
  const [gone, setGone] = useState<{ value: string; shine: boolean } | null>(null);
  if (value !== now.value) {
    setGone({ value: now.value, shine: now.shine });
    setNow({ value, shine, turn: now.turn + 1 });
  } else if (shine !== now.shine) {
    setNow({ ...now, shine });
  }

  return (
    <span className="vs-swap" data-roll={roll}>
      {gone && (
        // Once it has left it goes from the page, so a shimmer it carried does not run on unseen.
        <Shimmer
          key={`gone-${now.turn}`}
          on={gone.shine}
          className="vs-swap-gone"
          aria-hidden
          onAnimationEnd={() => setGone(null)}
        >
          {gone.value}
        </Shimmer>
      )}
      <Shimmer key={now.turn} on={now.shine} className="vs-swap-now" data-fresh={now.turn > 0}>
        {now.value}
      </Shimmer>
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
function Said({ line, cut }: { line: VoiceLine; cut: string }) {
  const upTo = Math.min(line.said ?? line.text.length, line.text.length);
  const end = line.cut && <span className="vs-cut">{cut}</span>;
  if (line.from === 'agent') {
    const shown = line.text.slice(0, upTo);
    return (
      <>
        {line.cut ? shown.trimEnd() : shown}
        {end}
      </>
    );
  }
  // A word keeps its place as more of the line lands, so only the new ones rise in.
  const landed = [...line.text.matchAll(/\S+/g)].filter((word) => (word.index ?? 0) + word[0].length <= upTo);
  return (
    <>
      {landed.map((word, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <span className="vs-word">{word[0]}</span>
        </span>
      ))}
      {end}
    </>
  );
}

const textOf = (line: VoiceLine) => line.text.slice(0, line.said ?? line.text.length).trim();
const isWhole = (line: VoiceLine) =>
  Boolean(line.cut) || (line.final !== false && (line.said ?? line.text.length) >= line.text.length);

/**
 * A live voice call with an agent. One figure says who is talking (the voice in colour, the person bright and the
 * agent softer, a row of dots while it thinks), one word says it, and a caption shows the line in progress. Mute and End stay in place for
 * the whole call. The loudness of each voice comes from the app; without it that voice is drawn as flat bars.
 */
export function VoiceSession({
  title,
  seconds,
  phase,
  muted = false,
  line,
  previous,
  level,
  agentLevel,
  onMute,
  onEnd,
  onRestart,
  still = false,
  stillLevels,
  words: ownWords,
}: VoiceSessionProps) {
  const words = { ...WORDS, ...ownWords };
  const ended = phase === 'ended';
  const again = Boolean(onRestart);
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
  // Said aloud only what the call does not already make heard: the agent's own voice tells that it speaks.
  const aloud = ended ? words.ended : muted ? words.muted : phase === 'interrupted' ? words.interrupted : '';

  // End turns into Call again under the pointer: the tail of the press that hung up must not call back. Mute has its
  // own guard, so a double press neither mutes and unmutes at once nor holds End back.
  const press = usePress(ended);
  const hush = usePress(muted);

  const keys = useRef<HTMLDivElement>(null);
  const endKey = useRef<HTMLButtonElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  // Once the call ends Mute folds away, and with no way to call again so does End. A keyboard on a key that goes
  // moves to the key left in the row, or to the word that says the call has ended.
  useLayoutEffect(() => {
    if (!ended || !keys.current?.contains(document.activeElement)) return;
    const to = again ? endKey.current : word.current;
    if (to !== document.activeElement) to?.focus({ preventScroll: true });
  }, [ended, again]);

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
  // A line is read out once it is whole, or once it is the line before. Moving a line that was read into `previous`
  // keeps its id, so it is not read twice.
  const heard = line && isWhole(line) ? line : previous;

  return (
    <div className="vs" data-status={status} data-still={still}>
      <div className="vs-head">
        <div className="vs-title">{title}</div>
        <span className="vs-time" aria-hidden>
          <Clock text={words.clock(Math.max(0, Math.floor(seconds)))} />
        </span>
      </div>

      <Wave
        mode={mode}
        level={level}
        agentLevel={agentLevel}
        still={still}
        stillLevels={still ? stillLevels : undefined}
        cutIn={phase === 'interrupted'}
      />

      <div className="vs-status">
        <span ref={word} tabIndex={-1} className="vs-status-in">
          <Swap value={words[status]} shine={status === 'thinking'} />
        </span>
      </div>

      {/* The line in progress, and the one before it, faded. Read out once each line is whole, not word by word. */}
      <div ref={room} className="vs-caption" aria-hidden>
        <div ref={caption} className="vs-caption-in">
          {previous && (
            <p key={`previous-${previous.id}`} className="vs-prev">
              <Said line={previous} cut={words.cut} />
            </p>
          )}
          <p key={`now-${line?.id ?? ''}`} className="vs-now" data-from={line?.from}>
            {line && <Said line={line} cut={words.cut} />}
          </p>
        </div>
      </div>

      {/* Both keys stay where they are for the whole call. Once it ends, End takes the row as the way to call again. */}
      <div className="vs-foot" data-gone={ended && !again} inert={ended && !again}>
        <div ref={keys} className="vs-keys" data-ended={ended} data-again={again} onKeyDown={holdOnce}>
          <div className="vs-slot" inert={ended}>
            <button
              type="button"
              className="vs-key"
              data-muted={muted}
              onClick={(event) => hush(event, () => onMute?.(!muted))}
            >
              <span key={String(muted)} className="vs-icon">
                {muted ? <MicOff /> : <Mic />}
              </span>
              <Swap value={muted ? words.unmute : words.mute} />
            </button>
          </div>
          <div className="vs-slot">
            <button
              ref={endKey}
              type="button"
              className="vs-key"
              onClick={(event) => press(event, () => (ended ? onRestart : onEnd)?.())}
            >
              <span key={String(ended)} className="vs-icon">
                {ended ? <Phone /> : <i className="vs-square" />}
              </span>
              <Swap value={ended ? words.restart : words.end} />
            </button>
          </div>
        </div>
      </div>

      <span className="vs-sr" role="status">
        {aloud}
      </span>
      <span className="vs-sr" aria-live="polite">
        {heard && <span key={heard.id}>{words.said(who(heard.from), textOf(heard))}</span>}
      </span>
    </div>
  );
}
