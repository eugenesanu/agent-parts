'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { PromptBox } from '../prompt-box/prompt-box';
import { FollowScroll, StreamedAnswer, type Status } from './streamed-answer';

import './demo.css';

const QUESTION = 'What changed in the returns policy?';
const ANSWER = `Three things changed on 1 March.

**The window is longer.** Customers now have 45 days to send an item back, up from 30.

**Refunds are faster.** The money goes back within 3 working days of the parcel reaching the warehouse. It used to take 10.

**Some items are now excluded:**
- Opened software and gift cards
- Anything marked \`final sale\`
- Items made to order

Nothing changed for faulty items. They can still come back at any time in the first two years.

One thing to watch: an order placed before 1 March keeps the old 30 days, even if it arrives after.`;
/** What the demo says to anything typed into the box. */
const REPLY = `This page only shows **how** an answer arrives, so I cannot answer that for real.

Watch the words instead: they come at an even pace, whole, and already formatted, however unevenly the network delivers them.`;

/** How the network delivers: in uneven pieces. Sizes in characters, waits in ms. */
const SIZES = [14, 4, 26, 9, 33, 6, 19, 41, 8, 24];
const WAITS = [110, 260, 70, 380, 140, 90, 300, 160, 520, 80];
/** And once, after this many pieces, with one long gap. */
const GAP_AT = 15;
const GAP = 1400;
/** The question stands alone for a moment before the answer starts. */
const LEAD = 500;
/** On a card that picks the film up mid-answer: how long the words run before the reader scrolls up. */
const SCROLL_AFTER = 1300;

const at = (words: string) => ANSWER.indexOf(words);
/** Where the connection drops, for the recording that shows it. */
const DROP = at('- Anything');

interface Frame {
  question: string;
  /** The whole answer, as the server will send it. */
  source: string;
  /** How many characters of it have arrived. */
  arrived: number;
  /** How many pieces that took. */
  pieces: number;
  status: Status;
}

const START: Frame = { question: QUESTION, source: ANSWER, arrived: 0, pieces: 0, status: 'streaming' };

const STATES: Record<string, Frame> = {
  streaming: { ...START, arrived: at('**Some items') },
  away: { ...START, arrived: at('One thing to watch') },
  done: { ...START, arrived: ANSWER.length, status: 'done' },
  stopped: { ...START, arrived: at('days of the parcel'), status: 'stopped' },
  failed: { ...START, arrived: DROP, status: 'failed' },
};

export function StreamedAnswerDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "streaming", "away", "done", "stopped", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "scroll" scrolls up and jumps back by itself, "stop" stops and continues, "drop" loses the connection and tries again. For a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const start = state ? undefined : from ? STATES[from] : undefined;
  const first = state ?? start ?? START;
  const [frame, setFrame] = useState<Frame>(first);
  // Counts the answers, so a new one starts from an empty line.
  const [turn, setTurn] = useState(0);
  // The server can be done a moment before the last words are out. Stop stays up until they are.
  const [settled, setSettled] = useState(true);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
    setSettled(Boolean(state));
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const drops = useRef(false);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** Waits like a network would, then lets the next piece arrive, and so on to the end. */
  const pump = useCallback(() => {
    const frame = now.current;
    if (frame.status !== 'streaming') return;
    if (frame.arrived >= frame.source.length) {
      put({ ...frame, status: 'done' });
      return;
    }
    const wait = frame.pieces === GAP_AT ? GAP : WAITS[frame.pieces % WAITS.length];
    later(wait, () => {
      const current = now.current;
      if (current.status !== 'streaming') return;
      const next = Math.min(current.source.length, current.arrived + SIZES[current.pieces % SIZES.length]);
      if (drops.current && current.source === ANSWER && next >= DROP) {
        drops.current = false;
        put({ ...current, arrived: DROP, status: 'failed' });
        return;
      }
      put({ ...current, arrived: next, pieces: current.pieces + 1 });
      again.current();
    });
  }, [later, put]);
  const again = useRef(pump);
  useEffect(() => {
    again.current = pump;
  }, [pump]);

  const stop = useCallback(() => {
    const { status } = now.current;
    if (status === 'stopped' || status === 'failed') return;
    clear();
    put({ ...now.current, status: 'stopped' });
  }, [clear, put]);

  const resume = useCallback(() => {
    setSettled(false);
    put({ ...now.current, status: 'streaming' });
    pump();
  }, [put, pump]);

  /** Anything typed into the box gets the same honest reply. */
  const send = useCallback(
    (text: string) => {
      clear();
      setTurn((count) => count + 1);
      setSettled(false);
      put({ question: text, source: REPLY, arrived: 0, pieces: 0, status: 'streaming' });
      later(LEAD, pump);
    },
    [clear, later, put, pump],
  );

  useEffect(() => {
    clear();
    drops.current = false;
    put(first);
    setSettled(Boolean(state) && state?.status !== 'streaming');
    const area = () => stage.current?.querySelector<HTMLElement>('.st-view');
    if (state) {
      // The reader has scrolled up: the view is moved once the text has been drawn and followed to its end.
      const leave = (tries: number) => {
        const element = area();
        const room = element ? element.scrollHeight - element.clientHeight : 0;
        if (element && room > 0 && room - element.scrollTop < 2) element.scrollTo({ top: 0 });
        else if (tries < 50) later(100, () => leave(tries + 1));
      };
      if (view === 'away') later(120, () => leave(0));
      return clear;
    }
    later(start ? 0 : LEAD, pump);
    if (auto === 'drop') {
      drops.current = true;
      // It drops, stands for a moment, and is tried again.
      const watch = () => {
        if (now.current.status === 'failed')
          later(1900, () => stage.current?.querySelector<HTMLElement>('.st-key')?.click());
        else later(200, watch);
      };
      later(LEAD, watch);
    }
    if (auto === 'stop') {
      // Stop clears what was planned, so the press on Continue is planned after it.
      later(LEAD + 3300, () => {
        stop();
        later(2000, () => stage.current?.querySelector<HTMLElement>('.st-key')?.click());
      });
    }
    if (auto === 'scroll') {
      // Once there is more text than fits, the reader scrolls up to read, then jumps back.
      const watch = () => {
        const element = area();
        if (element && element.scrollHeight - element.clientHeight > 44) {
          element.scrollTo({ top: Math.max(0, element.scrollTop - 120), behavior: 'smooth' });
          later(2600, () => stage.current?.querySelector<HTMLElement>('.st-jump')?.click());
        } else {
          later(200, watch);
        }
      };
      // Picked up mid-answer, the words go on for a moment before the reader scrolls.
      later(start ? SCROLL_AFTER : LEAD, watch);
    }
    return clear;
  }, [first, start, state, view, nonce, auto, frozen, clear, later, put, pump, stop]);

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} ref={stage} className="std" data-still={still}>
      <FollowScroll className="std-scroll" still={still}>
        <div className="std-thread">
          <div key={turn} className="std-user">
            {frame.question}
          </div>
          <StreamedAnswer
            key={`answer-${turn}`}
            text={frame.source.slice(0, frame.arrived)}
            status={frame.status}
            onContinue={resume}
            onRetry={resume}
            onSettled={() => setSettled(true)}
            still={still}
          />
        </div>
      </FollowScroll>

      <PromptBox
        running={frame.status === 'streaming' || (frame.status === 'done' && !settled)}
        onSend={send}
        onStop={stop}
        // The plus is drawn as in a real box. This page has no files to attach.
        onAttach={() => {}}
        still={still}
      />
    </div>
  );
}
