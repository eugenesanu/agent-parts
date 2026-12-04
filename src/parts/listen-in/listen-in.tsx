'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import './listen-in.css';

export type ListenState = 'agent' | 'yours' | 'ended';
export type Speaker = 'agent' | 'caller' | 'you';

export type ListenItem =
  /** Something said. `said` is how many characters are out so far; leave it out once the whole line is said. */
  | { id: string; kind: 'line'; from: Speaker; text: string; said?: number }
  /** Where the call went past what the agent may decide alone. */
  | { id: string; kind: 'flag'; text: string }
  /** A moment in the call, with the call time it happened at, in seconds. */
  | { id: string; kind: 'mark'; mark: 'joined' | 'back' | 'ended'; at: number };

export interface ListenInProps {
  /** Who is on the line, "Maya Lindqvist". */
  caller: string;
  /** What the call is about, "Billing · refund". */
  about?: string;
  /** Seconds since the call began. */
  seconds: number;
  /** Who speaks for your side: the agent, you, or nobody any more. */
  state: ListenState;
  /** The transcript so far, oldest first. */
  items: ListenItem[];
  /** Who is talking now. Their voice is drawn at the foot. */
  speaking?: Speaker;
  /** A flag waits for a person: the key turns white. Taking over is open at any moment either way. */
  waiting?: boolean;
  /** How loud whoever talks is right now, from 0 to 1, read once a frame. Leave out for a calm made-up voice. */
  level?: () => number;
  onTake?: () => void;
  onHandBack?: () => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  agent: 'Agent on call',
  yours: 'You’re on',
  ended: 'Ended',
  /** Who says a line, in the transcript and beside the voice at the foot. */
  agentName: 'Agent',
  you: 'You',
  callerName: (caller: string) => caller.split(' ')[0],
  take: 'Take over',
  back: 'Hand back',
  /** The key on the keyboard that takes over, printed beside the key. */
  shortcut: 'T',
  clock: (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  joined: (time: string) => `You joined · ${time}`,
  handed: (time: string) => `Handed back · ${time}`,
  over: (time: string) => `Call ended · ${time}`,
  /** Read once by screen readers, as each line is said in full. */
  line: (who: string, text: string) => `${who}: ${text}`,
  flag: (text: string) => `Needs you. ${text}`,
};

/* The voice at the foot -------------------------------------------------------------------------------------- */

/** Bars 3px wide, 3px apart, from a 3px dot to the strip's height. One more bar waits past the right edge. */
const TALL = 20;
const DOT = 3;
const STEP = 6;
const BARS = 18;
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

/**
 * Whoever talks, as their voice, scrolling from right to left: the agent grey, a person white. Each bar keeps the
 * colour of who made it, so when the voice changes hands the old bars scroll away in their own colour. Moved by
 * transform in a frame loop, never by a render. At rest the bars sit as dots and the loop stops.
 */
function Voice({
  speaker,
  live,
  level,
  still,
}: {
  speaker?: Speaker;
  live: boolean;
  level?: () => number;
  still: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  const kept = useRef({ history: new Float32Array(BARS), agent: new Uint8Array(BARS), amp: 0, frac: 0, peak: 0 });
  const now = useRef({ speaker, live, level });
  useLayoutEffect(() => {
    now.current = { speaker, live, level };
  });

  useEffect(() => {
    const node = row.current;
    if (!node) return;
    const bars = Array.from(node.children) as HTMLElement[];
    const s = kept.current;

    // A bar is two round ends and the stretch between them, so it stays round at every height: a dot when quiet.
    const draw = (shift: number) => {
      node.style.transform = `translateX(${-shift * STEP}px)`;
      bars.forEach((bar, index) => {
        const tall = DOT + (TALL - DOT) * Math.min(1, s.history[index]) * s.amp;
        const top = (TALL - tall) / 2;
        const [head, body, foot] = Array.from(bar.children) as HTMLElement[];
        head.style.transform = `translateY(${top}px)`;
        foot.style.transform = `translateY(${top + tall - DOT}px)`;
        body.style.transform = `translateY(${top + DOT / 2}px) scaleY(${(tall - DOT) / TALL})`;
        const agent = String(s.agent[index] === 1);
        if (bar.dataset.agent !== agent) bar.dataset.agent = agent;
      });
    };

    if (still) {
      const agent = speaker === 'agent';
      for (let index = 0; index < BARS; index++) {
        s.history[index] = live ? speechLevel(index * 0.075 + (agent ? 3.1 : 8.4)) : 0;
        s.agent[index] = agent ? 1 : 0;
      }
      s.amp = live ? 1 : 0;
      s.frac = 0;
      draw(0);
      return;
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = performance.now();
    const tick = (time: number) => {
      const dt = Math.min(64, time - last);
      last = time;
      const at = now.current;
      const value = at.live ? (at.level?.() ?? speechLevel(time / 1000 + (at.speaker === 'agent' ? 0 : 11))) : 0;
      // The loudest moment of each 70ms is what its bar shows, so a short peak from a real microphone is not lost.
      s.peak = Math.max(s.peak, value);
      s.frac += dt / PERIOD;
      while (s.frac >= 1) {
        s.history.copyWithin(0, 1);
        s.history[BARS - 1] = s.peak;
        s.agent.copyWithin(0, 1);
        s.agent[BARS - 1] = at.speaker === 'agent' ? 1 : 0;
        s.peak = 0;
        s.frac -= 1;
      }
      // When the call ends the bars glide down to dots, never drop.
      const ease = reduce ? 1 : 1 - Math.exp(-dt / 110);
      s.amp += ((at.live ? 1 : 0) - s.amp) * ease;
      // With reduced motion the bars step instead of sliding.
      draw(reduce ? 0 : s.frac);
      if (!at.live && s.amp < 0.002) return;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // A loop that stopped at rest starts again when the voice comes back.
  }, [still, live, speaker]);

  return (
    <div className="li-voice" aria-hidden>
      <div ref={row} className="li-voice-row">
        {Array.from({ length: BARS }, (_, index) => (
          <span key={index} className="li-bar" style={{ left: index * STEP }}>
            <i className="li-end" />
            <i className="li-body" />
            <i className="li-end" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* Words ------------------------------------------------------------------------------------------------------ */

/**
 * Swaps one piece of text for the next in the same place: the old one leaves upward as the new one rises in.
 * With fit, the room it takes eases to the new width, so the pill round it never jumps.
 */
function Swap({ value, roll = false, fit = false }: { value: string; roll?: boolean; fit?: boolean }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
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
      className="li-swap"
      data-roll={roll}
      data-fit={fit}
      style={fit && wide !== undefined ? { width: wide } : undefined}
    >
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="li-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} ref={node} className="li-swap-now" data-fresh={now.turn > 0}>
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

const whole = (item: { text: string; said?: number }) => item.said === undefined || item.said >= item.text.length;

/** What of a line is out. The agent's letters are typed, with a caret; a person's words land one at a time. */
function Said({ from, text, said }: { from: Speaker; text: string; said?: number }) {
  const upTo = Math.min(said ?? text.length, text.length);
  if (from === 'agent') {
    return (
      <>
        {text.slice(0, upTo)}
        {upTo < text.length && <span className="li-caret" />}
        {/* The words still to come hold their room, so the line never jumps as it fills. */}
        <span className="li-untyped">{text.slice(upTo)}</span>
      </>
    );
  }
  // Every word is there from the start, the ones still to come unseen, so the line holds its room as it fills.
  return (
    <>
      {[...text.matchAll(/\S+/g)].map((word, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <span className={(word.index ?? 0) + word[0].length <= upTo ? 'li-word' : 'li-untyped'}>{word[0]}</span>
        </span>
      ))}
    </>
  );
}

/**
 * A supervisor listens in on a live call between an agent and a customer. The transcript runs as it is said; when
 * the call goes past what the agent may decide alone, one amber line says so and the key turns white. One press, or
 * T, takes over; the same key, in the same place, hands back.
 */
export function ListenIn({
  caller,
  about,
  seconds,
  state,
  items,
  speaking,
  waiting = false,
  level,
  onTake,
  onHandBack,
  still = false,
  words: ownWords,
}: ListenInProps) {
  const words = { ...WORDS, ...ownWords };
  const ended = state === 'ended';
  const yours = state === 'yours';
  const who = (from: Speaker) =>
    from === 'agent' ? words.agentName : from === 'you' ? words.you : words.callerName(caller);
  const markText = (mark: 'joined' | 'back' | 'ended', at: number) => {
    const time = words.clock(at);
    return mark === 'joined' ? words.joined(time) : mark === 'back' ? words.handed(time) : words.over(time);
  };

  const key = useRef<HTMLButtonElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const tall = useRef(0);
  const [more, setMore] = useState(false);

  // The key folds away once the call ends. A keyboard on it lands on the pill, the line that says what happened.
  useLayoutEffect(() => {
    if (ended && document.activeElement === key.current) pill.current?.focus({ preventScroll: true });
  }, [ended]);

  // The newest words sit at the foot. When the transcript grows it slides up into place instead of jumping, and a
  // fade comes in at the top once older lines run out of view.
  useLayoutEffect(() => {
    const node = log.current;
    const frame = box.current;
    if (!node || !frame) return;
    const height = node.offsetHeight;
    const grew = height - tall.current;
    tall.current = height;
    const over = height > frame.clientHeight + 1;
    if (over !== more) setMore(over);
    if (still || grew <= 0 || grew > 80 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    node.animate([{ transform: `translateY(${grew}px)` }, { transform: 'none' }], {
      duration: 320,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  }, [items, more, still]);

  const take = () => {
    if (state === 'agent') onTake?.();
  };
  // T takes over from anywhere in the card; a click on the card gives it the keyboard.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key.toLowerCase() !== words.shortcut.toLowerCase()) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || state !== 'agent') return;
    if ((event.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
    take();
  };

  // What a screen reader hears: each line once it is whole, each flag and moment once. Never a word at a time.
  const heard = items.filter((item) => item.kind !== 'line' || whole(item));

  return (
    <div className="li" data-state={state} data-still={still} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="li-head">
        <div className="li-who">
          <div className="li-title">{caller}</div>
          <div className="li-detail">
            {about && `${about} · `}
            <span className="li-time" aria-hidden>
              <Clock text={words.clock(seconds)} />
            </span>
          </div>
        </div>
        <span ref={pill} className="li-pill" tabIndex={-1}>
          <Swap value={words[state]} fit />
        </span>
      </div>

      <div className="li-transcript" aria-hidden>
        <div ref={box} className="li-window" data-more={more}>
          <div ref={log} className="li-log">
            {items.map((item) => {
              if (item.kind === 'mark') {
                return (
                  <div key={item.id} className="li-mark">
                    <span>{markText(item.mark, item.at)}</span>
                  </div>
                );
              }
              if (item.kind === 'flag') {
                return (
                  <div key={item.id} className="li-item li-flag">
                    <span className="li-label">
                      {/* A flag is a ring with a point in it, so it is not told by colour alone. */}
                      <svg viewBox="0 0 18 18">
                        <circle className="li-ring" cx="9" cy="9" r="6" />
                        <circle className="li-point" cx="9" cy="9" r="2" />
                      </svg>
                    </span>
                    <p className="li-text">{item.text}</p>
                  </div>
                );
              }
              return (
                <div key={item.id} className="li-item" data-from={item.from}>
                  <span className="li-label">{who(item.from)}</span>
                  <p className="li-text">
                    <Said from={item.from} text={item.text} said={item.said} />
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* The voice of whoever talks, and the one key. Both fold away once the call ends. */}
      <div className="li-fold" data-open={!ended} inert={ended}>
        <div className="li-fold-in">
          <div className="li-foot">
            <div className="li-now" aria-hidden>
              <Voice speaker={speaking} live={!ended && Boolean(speaking)} level={level} still={still} />
              <span className="li-speaker">{speaking && <Swap value={who(speaking)} />}</span>
            </div>
            <span className="li-hint" data-shown={state === 'agent'} aria-hidden>
              {words.shortcut}
            </span>
            {/* One key in one place: it turns from Take over into Hand back, so the hand never looks for it. Both
                words share its cell, so it keeps the width of the longer one and never moves. */}
            <button
              ref={key}
              type="button"
              className="li-key"
              data-main={yours || waiting}
              aria-label={yours ? words.back : words.take}
              aria-keyshortcuts={state === 'agent' ? words.shortcut : undefined}
              onClick={yours ? onHandBack : take}
            >
              <span className="li-key-word" data-on={!yours} aria-hidden>
                {words.take}
              </span>
              <span className="li-key-word" data-on={yours} aria-hidden>
                {words.back}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="li-sr" role="log" aria-live="polite">
        {heard.map((item) => (
          <p key={item.id}>
            {item.kind === 'line'
              ? words.line(who(item.from), item.text)
              : item.kind === 'flag'
                ? words.flag(item.text)
                : markText(item.mark, item.at)}
          </p>
        ))}
      </div>
      <span className="li-sr" role="status">
        {words[state]}
      </span>
    </div>
  );
}
