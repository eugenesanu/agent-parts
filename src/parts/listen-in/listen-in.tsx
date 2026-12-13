'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './listen-in.css';

export type ListenState = 'agent' | 'yours' | 'ended';
export type Speaker = 'agent' | 'caller' | 'you';

export type ListenItem =
  /**
   * Something said. `said` is how many of its characters show so far; leave it out to show them all. `final: false`
   * while its words may still change (live speech recognition, a line still being said): a screen reader hears each
   * line once, when it is final. Left out, a line is final once all of it shows.
   */
  | { id: string; kind: 'line'; from: Speaker; text: string; said?: number; final?: boolean }
  /** Where the call went past what the agent may decide alone. */
  | { id: string; kind: 'flag'; text: string }
  /** A moment in the call, with the call time it happened at, in seconds. */
  | { id: string; kind: 'mark'; mark: 'joined' | 'back' | 'ended'; at: number };

export interface ListenInProps {
  /** Who is on the line, "Maya Lindqvist". */
  caller: string;
  /** What the call is about, "Refund request". */
  about?: string;
  /** Seconds since the call began. */
  seconds: number;
  /** Who speaks for your side: the agent, you, or nobody any more. */
  state: ListenState;
  /** The transcript so far, oldest first. */
  items: ListenItem[];
  /** Who is talking now. While anyone talks, the meter in the pill is up. */
  speaking?: Speaker;
  /** A flag waits for a person: the key turns white. Taking over is open at any moment either way. */
  waiting?: boolean;
  /**
   * How loud whoever talks is right now, from 0 to 1, read once a frame. Without it the meter stands still while
   * anyone talks: the part never makes up a voice.
   */
  level?: () => number;
  /**
   * Flip `state` to "yours" as soon as this is called. A press within 400ms of the last one, or of the key turning, is
   * ignored, and so is a held Enter: one press never takes over and hands straight back. Return a promise and the key
   * waits until it settles.
   */
  onTake?: () => void | Promise<unknown>;
  /** Flip `state` to "agent" as soon as this is called. Presses are guarded as for onTake. */
  onHandBack?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  agent: 'Agent on call',
  yours: 'You’re on',
  ended: 'Ended',
  /** Who says a line, in the transcript. */
  agentName: 'Agent',
  you: 'You',
  callerName: (caller: string) => caller.split(' ')[0]!,
  /** Between what the call is about and the call time. */
  join: ', ',
  take: 'Take over',
  back: 'Hand back',
  /** The key on the keyboard that takes over, printed on the key. */
  shortcut: 'T',
  clock: (seconds: number) => {
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  },
  joined: (time: string) => `You joined at ${time}`,
  handed: (time: string) => `Handed back at ${time}`,
  over: (time: string) => `Call ended at ${time}`,
  /** The transcript's name, for screen readers. */
  transcript: 'Transcript',
  /** Read once by screen readers, as each line is final. */
  line: (who: string, text: string) => `${who}: ${text}`,
  flag: (text: string) => `Needs you. ${text}`,
};

const PHASES: ListenState[] = ['agent', 'yours', 'ended'];

/* The live meter in the pill ------------------------------------------------------------------------------ */

/** How much of the level each of the three bars takes, and how fast it follows, so they never move as one. */
const SHARE = [0.75, 1, 0.6];
const EASE = [0.4, 0.25, 0.15];
const REST = 0.3;

/**
 * Three bars that follow the app's level while anyone talks, moved by transform in a frame loop, never by a render.
 * With no level, with reduced motion or in a picture, they stand still, up while anyone talks and short while nobody
 * does.
 */
function LiveMeter({ live, level, still }: { live: boolean; level?: (() => number) | undefined; still: boolean }) {
  const row = useRef<HTMLSpanElement>(null);
  const read = useRef(level);
  useLayoutEffect(() => {
    read.current = level;
  });
  const follows = Boolean(level);

  // A layout effect, so the bars start from rest in the first frame drawn, not from where the CSS stands them.
  useLayoutEffect(() => {
    if (!live || !follows || still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bars = Array.from(row.current?.children ?? []) as HTMLElement[];
    const shown = SHARE.map(() => REST);
    let frame = 0;
    const tick = () => {
      const value = Math.min(1, Math.max(0, read.current?.() || 0));
      bars.forEach((bar, index) => {
        shown[index]! += (REST + (1 - REST) * value * SHARE[index]! - shown[index]!) * EASE[index]!;
        bar.style.transform = `scaleY(${shown[index]})`;
      });
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      // The CSS takes them back to rest, easing down from where the voice left them.
      bars.forEach((bar) => bar.style.removeProperty('transform'));
    };
  }, [live, follows, still]);

  return (
    <span ref={row} className="li-live" data-live={live} data-follow={follows && !still} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

/* Words ------------------------------------------------------------------------------------------------------ */

/** One digit of the call time: a new one rolls in from below as the old one rolls out above, like a counter's wheel. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
  }
  return (
    <span className="li-digit">
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="li-digit-gone">
          {gone}
        </span>
      )}
      <span key={now.turn} className="li-digit-now" data-fresh={now.turn > 0}>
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
        return /\d/.test(char) ? <Digit key={place} value={char} /> : <span key={place}>{char}</span>;
      })}
    </>
  );
}

/** What of a line shows. The agent's letters are typed; a person's words land one at a time. */
function Said({ from, text, said }: { from: Speaker; text: string; said?: number | undefined }) {
  const upTo = Math.min(said ?? text.length, text.length);
  if (from === 'agent') {
    return (
      <>
        {text.slice(0, upTo)}
        {/* The words still to come hold their room, so the line never jumps as it fills. */}
        <span className="li-untyped">{text.slice(upTo)}</span>
      </>
    );
  }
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
 * T, takes over; the same key, in the same place, hands back. The app owns the call: it flips `state` when told to,
 * and hands in the transcript, who is talking and, if it has it, how loud.
 *
 *   <ListenIn
 *     caller="Maya Lindqvist" about="Refund request" seconds={call.seconds}
 *     state={call.state} items={call.items} speaking={call.speaking} waiting={call.flagged}
 *     level={call.level} onTake={call.takeOver} onHandBack={call.handBack}
 *   />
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
  const lines = useRef<HTMLDivElement>(null);
  const tall = useRef(0);
  const following = useRef(true);
  const lastTop = useRef(0);
  const [edge, setEdge] = useState({ top: false, end: false });

  // The key folds away once the call ends. A keyboard on it lands on the pill, the line that says what happened.
  useLayoutEffect(() => {
    if (ended && document.activeElement === key.current) pill.current?.focus({ preventScroll: true });
  }, [ended]);

  /** Fades the edges that have more past them. */
  const edges = useCallback(() => {
    const view = box.current;
    if (!view) return;
    const next = { top: view.scrollTop > 1, end: view.scrollHeight - view.clientHeight - view.scrollTop > 1 };
    setEdge((old) => (old.top === next.top && old.end === next.end ? old : next));
  }, []);

  /** Keeps the newest words in view while you read at the foot. Never run from a scroll, so it never fights one. */
  const follow = useCallback(() => {
    const view = box.current;
    if (view && following.current) view.scrollTop = view.scrollHeight;
    edges();
  }, [edges]);

  // When the transcript grows at the foot it slides up into place instead of jumping. Scrolled up, it stays put.
  useLayoutEffect(() => {
    const node = lines.current;
    if (!node) return;
    const height = node.offsetHeight;
    const grew = height - tall.current;
    tall.current = height;
    follow();
    if (!following.current || still || grew <= 0 || grew > 80) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    node.animate([{ transform: `translateY(${grew}px)` }, { transform: 'none' }], {
      duration: 320,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  }, [items, still, follow]);

  // A narrower card or a late font wraps the lines again: the foot stays in view.
  useEffect(() => {
    const view = box.current;
    const node = lines.current;
    if (!view || !node) return;
    const watch = new ResizeObserver(() => {
      tall.current = node.offsetHeight;
      follow();
    });
    watch.observe(view);
    watch.observe(node);
    return () => watch.disconnect();
  }, [follow]);

  // Back at the foot it follows again; any step up, however small, lets you read back.
  const onScroll = () => {
    const view = box.current;
    if (!view) return;
    const top = view.scrollTop;
    if (view.scrollHeight - view.clientHeight - top <= 2) following.current = true;
    else if (top < lastTop.current) following.current = false;
    lastTop.current = top;
    edges();
  };

  // The key turns under the pointer: the tail of the press that took the call must not hand it straight back.
  const press = usePress(state);
  const pass = (event: { detail: number } | null) => {
    if (!ended) press(event, () => (yours ? onHandBack : onTake)?.());
  };
  // T takes over from anywhere in the card; a click on the card gives it the keyboard.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key.toLowerCase() !== words.shortcut.toLowerCase()) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || state !== 'agent') return;
    if ((event.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
    pass(null);
  };

  const heard = items.filter(
    (item) => item.kind !== 'line' || (item.final ?? (item.said === undefined || item.said >= item.text.length)),
  );

  return (
    <div className="li" data-state={state} data-still={still} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="li-head">
        <div className="li-who">
          <div className="li-title">{caller}</div>
          <div className="li-detail">
            {about && (
              <>
                <span className="li-about">{about}</span>
                <span className="li-join">{words.join}</span>
              </>
            )}
            <span className="li-time" aria-hidden>
              <Clock text={words.clock(seconds)} />
            </span>
          </div>
        </div>
        {/* The three words share one cell, so the pill keeps one width while they swap. */}
        <span ref={pill} className="li-pill" tabIndex={-1}>
          {PHASES.map((phase) => (
            <span key={phase} className="li-turn" data-on={state === phase} aria-hidden={state !== phase || undefined}>
              {phase !== 'ended' && (
                <LiveMeter live={state === phase && Boolean(speaking)} level={level} still={still} />
              )}
              {words[phase]}
            </span>
          ))}
        </span>
      </div>

      <div className="li-transcript">
        <div
          ref={box}
          className="li-window"
          data-top={edge.top}
          data-end={edge.end}
          role="log"
          aria-live="polite"
          aria-label={words.transcript}
          tabIndex={0}
          onScroll={onScroll}
        >
          <div className="li-log" aria-hidden>
            <div ref={lines} className="li-lines">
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
          {/* What a screen reader hears: each line once it is final, each flag and moment once. Never a word at a time. */}
          <div className="li-sr">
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
        </div>
      </div>

      {/* The one key, as wide as the card. It folds away once the call ends. */}
      <div className="li-fold" data-open={!ended} inert={ended}>
        <div className="li-fold-in">
          <div className="li-foot">
            {/* One key in one place: it turns from Take over into Hand back, so the hand never looks for it. */}
            <button
              ref={key}
              type="button"
              className="li-key"
              data-main={yours || waiting}
              aria-label={yours ? words.back : words.take}
              aria-keyshortcuts={state === 'agent' ? words.shortcut : undefined}
              onClick={pass}
              onKeyDown={holdOnce}
            >
              <span className="li-turn" data-on={!yours} aria-hidden>
                {words.take}
                <kbd className="li-kbd">{words.shortcut}</kbd>
              </span>
              <span className="li-turn" data-on={yours} aria-hidden>
                {words.back}
              </span>
            </button>
          </div>
        </div>
      </div>

      <span className="li-sr" role="status">
        {words[state]}
      </span>
    </div>
  );
}
