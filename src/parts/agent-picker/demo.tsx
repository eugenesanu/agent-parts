'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { Shimmer } from '@/parts/kit/ui';

import { PromptBox } from '@/parts/prompt-box/prompt-box';

import { AgentPicker, type EffortLevel, type PickerModel, type PickerOpen } from './agent-picker';
import './demo.css';

const MODELS: PickerModel[] = [
  { id: 'kestrel', name: 'Kestrel 5.2', role: 'For hard work' },
  { id: 'heron', name: 'Heron 5.5 1M', role: 'For long reads' },
  { id: 'wren', name: 'Wren 5.5', role: 'For everyday work' },
  { id: 'finch', name: 'Finch 5.5', role: 'For small jobs' },
];

const EFFORTS: EffortLevel[] = [
  { id: 'low', name: 'Low' },
  { id: 'medium', name: 'Medium', tag: 'Recommended' },
  { id: 'high', name: 'High' },
  { id: 'max', name: 'Max' },
];

const ASK = 'Why do new members cancel in their first month?';
const REPLY =
  'Three studies agree: members who come twice in their first two weeks stay far longer. The largest followed 4,200 members for a year.';
/** How long the agent works on one message, in ms. */
const WORK_MS = 3800;

interface Message {
  id: number;
  from: 'you' | 'agent';
  text: string;
  /** Who answered, when sub-agents helped. */
  who?: string;
}

interface Frame {
  model: string;
  effort: string;
  subagents: string | null;
  open: PickerOpen;
  point: string | null;
  text: string;
  running: boolean;
  thread: Message[];
}

const START: Frame = {
  model: 'kestrel',
  effort: 'medium',
  subagents: null,
  open: null,
  point: null,
  text: '',
  running: false,
  thread: [],
};
const PICKED: Frame = { ...START, subagents: 'heron' };

const STATES: Record<string, Frame> = {
  closed: START,
  models: { ...START, open: 'models', point: 'subagents' },
  effort: { ...START, open: 'effort' },
  subagents: { ...START, open: 'subagents' },
  picked: PICKED,
  working: { ...PICKED, running: true, thread: [{ id: 1, from: 'you', text: ASK }] },
};

const nameOf = (id: string) => MODELS.find((item) => item.id === id)?.name;

/** The line over the agent's words: who did the work, when sub-agents helped. */
const whoOf = (frame: Frame) => (frame.subagents ? `${nameOf(frame.model)} with 3 sub-agents` : undefined);

export function AgentPickerDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "closed", "models", "effort", "subagents", "picked", "working". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "pick" puts the sub-agents on Heron 5.5 1M, then asks a question. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? START;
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
  const patch = useCallback((next: Partial<Frame>) => setFrame((current) => ({ ...current, ...next })), []);

  // The latest frame, for what runs from a timer or a click and has to read it before it writes.
  const now = useRef(frame);
  now.current = frame;

  const send = useCallback(
    (text: string) => {
      const current = now.current;
      if (current.running) return;
      const who = whoOf(current);
      setFrame({
        ...current,
        text: '',
        open: null,
        running: true,
        thread: [...current.thread, { id: (ids.current += 1), from: 'you', text }],
      });
      later(WORK_MS, () =>
        setFrame((latest) => ({
          ...latest,
          running: false,
          thread: [...latest.thread, { id: (ids.current += 1), from: 'agent', text: REPLY, who }],
        })),
      );
    },
    [later],
  );

  const stop = useCallback(() => {
    clear();
    setFrame((current) => ({
      ...current,
      running: false,
      thread: [...current.thread, { id: (ids.current += 1), from: 'agent', text: 'Stopped.' }],
    }));
  }, [clear]);

  useEffect(() => {
    clear();
    setFrame(first);
    if (state || auto !== 'pick') return clear;
    // A card that rests with the list open picks up from there.
    let at = first.open === 'models' ? 300 : 600;
    if (first.open !== 'models') later(at, () => patch({ open: 'models' }));
    later((at += 700), () => patch({ point: 'subagents' }));
    later((at += 160), () => patch({ open: 'subagents' }));
    later((at += 1100), () => patch({ subagents: 'heron', open: null, point: null }));
    at += 800;
    [...ASK].forEach((_, index) => later(at + index * 38, () => patch({ text: ASK.slice(0, index + 1) })));
    later(at + ASK.length * 38 + 500, () => send(ASK));
    return clear;
  }, [first, state, nonce, auto, clear, later, patch, send]);

  const still = Boolean(state) && frozen;

  return (
    <div key={shot} className="agd" data-still={still}>
      <div className="agd-thread">
        {frame.thread.map((message) =>
          message.from === 'you' ? (
            <div key={message.id} className="agd-user">
              {message.text}
            </div>
          ) : (
            <div key={message.id} className="agd-agent">
              {message.who && <span className="agd-who">{message.who}</span>}
              {message.text}
            </div>
          ),
        )}
        {frame.running && (
          <div className="agd-agent">
            <Shimmer className="agd-working">
              {frame.subagents ? `3 sub-agents on ${nameOf(frame.subagents)} are reading sources` : 'Working on it'}
            </Shimmer>
          </div>
        )}
      </div>

      <PromptBox
        value={frame.text}
        onChange={(text) => patch({ text })}
        running={frame.running}
        stopStyle="replace"
        onAttach={() => undefined}
        onSend={send}
        onStop={stop}
        still={still}
        tools={
          <AgentPicker
            models={MODELS}
            model={frame.model}
            onModelChange={(model) => patch({ model })}
            efforts={EFFORTS}
            effort={frame.effort}
            onEffortChange={(effort) => patch({ effort })}
            subagents={frame.subagents}
            onSubagentsChange={(subagents) => patch({ subagents })}
            open={frame.open}
            onOpenChange={(open) => patch({ open, point: null })}
            point={frame.point}
            still={still}
          />
        }
      />
    </div>
  );
}
