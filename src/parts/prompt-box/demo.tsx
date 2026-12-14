'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { Shimmer } from '@/parts/kit/ui';

import { PromptBox, type Attachment, type Queued } from './prompt-box';

import './demo.css';

const FILE: Attachment = { id: 'log', name: 'payment-log.csv', meta: '48 KB' };
const FIRST = 'Refund Anna’s duplicate charge';
const SECOND = 'Also email her a receipt';
const REPLIES = ['Done. €48.00 is on its way back to Anna’s Visa.', 'Receipt sent to Anna.', 'Done.'];
/** How long the agent works on one message, in ms. */
const WORK = 3800;

interface Message {
  id: number;
  from: 'you' | 'agent';
  text: string;
  file?: string;
}

interface Frame {
  text: string;
  files: Attachment[];
  running: boolean;
  queued: Queued[];
  thread: Message[];
}

const START: Frame = { text: '', files: [], running: false, queued: [], thread: [] };
const ASKED: Message = { id: 1, from: 'you', text: FIRST, file: FILE.name };

const STATES: Record<string, Frame> = {
  empty: START,
  typing: { ...START, text: FIRST, files: [FILE] },
  running: { ...START, running: true, thread: [ASKED] },
  queued: { ...START, running: true, thread: [ASKED], queued: [{ id: 'q1', text: SECOND }] },
};

export function PromptBoxDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
  from,
}: {
  /** "play", or one state: "empty", "typing", "running", "queued". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "send" types, attaches a file and sends by itself, then sends a second message while the agent works. */
  auto?: string;
  /** "beside": Stop splits off from Send like a drop. "replace": Stop takes Send's place. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  // A card that showed the message typed sends it from there.
  const ready = !state && auto === 'send' && from === 'typing';
  const first = state ?? (ready ? STATES.typing : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  const timers = useRef<number[]>([]);
  const ids = useRef(10);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  // The latest frame, for what runs from a timer or a click and has to read it before it writes.
  const now = useRef(frame);
  now.current = frame;
  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);
  const id = () => (ids.current += 1);

  /** The agent is done with one message: it answers, then takes the next one from the queue. */
  const finish = useCallback(() => {
    const current = now.current;
    const answered = current.thread.filter((item) => item.from === 'agent').length;
    const reply: Message = { id: id(), from: 'agent', text: REPLIES[Math.min(answered, REPLIES.length - 1)] };
    const [next, ...rest] = current.queued;
    if (!next) {
      put({ ...current, running: false, thread: [...current.thread, reply] });
      return;
    }
    put({ ...current, queued: rest, thread: [...current.thread, reply, { id: id(), from: 'you', text: next.text }] });
    later(WORK, finish);
  }, [later, put]);

  const send = useCallback(
    (text: string) => {
      const current = now.current;
      if (current.running) {
        put({ ...current, text: '', queued: [...current.queued, { id: `q${id()}`, text }] });
        return;
      }
      const message: Message = { id: id(), from: 'you', text, file: current.files[0]?.name };
      put({ ...current, text: '', files: [], running: true, thread: [...current.thread, message] });
      later(WORK, finish);
    },
    [later, finish, put],
  );

  const stop = useCallback(() => {
    clear();
    const current = now.current;
    put({
      ...current,
      running: false,
      queued: [],
      thread: [...current.thread, { id: id(), from: 'agent', text: 'Stopped. Nothing was sent.' }],
    });
  }, [clear, put]);

  useEffect(() => {
    clear();
    setFrame(first);
    if (state || auto !== 'send') return clear;
    const type = (from: number, words: string) => {
      [...words].forEach((_, index) => {
        later(from + index * 42, () => setFrame((current) => ({ ...current, text: words.slice(0, index + 1) })));
      });
      return from + words.length * 42;
    };
    if (ready) {
      later(1000, () => send(FIRST));
      later(type(1900, SECOND) + 500, () => send(SECOND));
      return clear;
    }
    const typed = type(700, FIRST);
    later(typed + 400, () => setFrame((current) => ({ ...current, files: [FILE] })));
    later(typed + 1400, () => send(FIRST));
    const again = type(typed + 2300, SECOND);
    later(again + 500, () => send(SECOND));
    return clear;
  }, [first, state, ready, nonce, auto, clear, later, send]);

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} className="pbd" data-still={still}>
      <div className="pbd-thread">
        {frame.thread.map((message) =>
          message.from === 'you' ? (
            <div key={message.id} className="pbd-user">
              {message.text}
              {message.file && <span className="pbd-file">{message.file}</span>}
            </div>
          ) : (
            <div key={message.id} className="pbd-agent">
              {message.text}
            </div>
          ),
        )}
        {frame.running && <Shimmer className="pbd-working">Working on it</Shimmer>}
      </div>

      <PromptBox
        value={frame.text}
        onChange={(text) => setFrame((current) => ({ ...current, text }))}
        running={frame.running}
        stopStyle={variant === 'replace' ? 'replace' : 'beside'}
        attachments={frame.files}
        onAttach={() => setFrame((current) => ({ ...current, files: [FILE] }))}
        onRemove={() => setFrame((current) => ({ ...current, files: [] }))}
        onSend={send}
        onStop={stop}
        queued={frame.queued}
        onUnqueue={(id) =>
          setFrame((current) => ({ ...current, queued: current.queued.filter((item) => item.id !== id) }))
        }
        still={still}
      />
    </div>
  );
}
