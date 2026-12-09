'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { HandOver, type BriefLine, type HandOverPerson, type HandOverStep, type PersonMessage } from './hand-over';

const PERSON: HandOverPerson = { name: 'Maya', role: 'onboarding specialist', initials: 'MS', tint: '#c9a2ff' };

const BRIEF: BriefLine[] = [
  { id: 'doing', label: 'Doing', text: 'Moving 4 teams to the new workspace' },
  { id: 'stopped', label: 'Stopped at', text: 'Field Ops needs an owner before it can move' },
  { id: 'tried', label: 'Tried', text: 'Emailed Dana on Monday, no reply yet' },
];

const SAID: PersonMessage[] = [
  { id: 'hi', text: 'Hi, I’ve read your brief, so no need to go over it again.' },
  { id: 'owner', text: 'Dana owns Field Ops now. Anything else while I’m here?' },
  { id: 'reply', from: 'user', text: 'No, that’s all. Thanks, Maya!' },
];

const WORKING = 'Moving Support while you wait';
const WORKED = 'Moved Support';
const TOTAL = 4;

interface Frame {
  step: HandOverStep;
  moved: number;
  working?: string;
  worked?: boolean;
  messages: PersonMessage[];
}

const START: Frame = { step: 'offered', moved: 2, messages: [] };
const JOINED: Frame = { step: 'joined', moved: 3, working: WORKED, worked: true, messages: SAID };

const STATES: Record<string, Frame> = {
  offered: START,
  brief: { step: 'brief', moved: 2, messages: [] },
  waiting: { step: 'waiting', moved: 2, working: WORKING, messages: [] },
  joined: JOINED,
  back: { step: 'back', moved: 4, messages: SAID },
  unsent: { step: 'unsent', moved: 2, messages: [] },
  offline: { step: 'offline', moved: 2, messages: [] },
};

/** How long the agent looks for who is online, works while it waits, and how long the person takes to join and write. */
const FIND_MS = 900;
const WORK_MS = 1700;
const JOIN_MS = 3300;
const WRITE_MS = 800;
/** When a recording hands the job back. */
const BACK_AT = 1600;
/** How soon a film that starts further on presses its next key: Send to Maya, or Hand back once she is in. */
const NEXT_AT = 1300;

export function HandOverDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "offered", "brief", "unsent", "waiting", "joined", "back", "offline". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "handoff" brings a person in and sends the brief by itself; "back" hands the job back, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const resumed = (from ? STATES[from] : undefined) ?? null;
  const first = state ?? resumed ?? (auto === 'back' ? JOINED : START);
  const [frame, setFrame] = useState<Frame>(first);
  const [brief, setBrief] = useState(BRIEF);
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
    setBrief(BRIEF);
  }
  const now = useRef(frame);
  const timers = useRef<number[]>([]);

  const put = useCallback((patch: Partial<Frame>) => {
    now.current = { ...now.current, ...patch };
    setFrame(now.current);
  }, []);

  const stop = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** The person joins, then writes: each message holds its place as a skeleton until it is written. Then the user answers. */
  const join = useCallback(() => {
    put({ step: 'joined', messages: [{ ...SAID[0], typing: true }] });
    later(WRITE_MS, () => put({ messages: [SAID[0]] }));
    later(WRITE_MS * 2, () => put({ messages: [SAID[0], { ...SAID[1], typing: true }] }));
    later(WRITE_MS * 3.2, () => put({ messages: SAID.slice(0, 2) }));
    later(WRITE_MS * 4.6, () => put({ messages: SAID }));
  }, [later, put]);

  const bring = useCallback(() => {
    stop();
    put({ step: 'finding' });
    later(FIND_MS, () => put({ step: 'brief' }));
  }, [later, put, stop]);

  const send = useCallback(() => {
    stop();
    put({ step: 'waiting', working: WORKING, worked: false });
    later(WORK_MS, () => put({ working: WORKED, worked: true, moved: Math.max(now.current.moved, 3) }));
    later(JOIN_MS, join);
  }, [join, later, put, stop]);

  const handBack = useCallback(() => {
    stop();
    put({ step: 'back' });
    later(900, () => put({ moved: TOTAL }));
  }, [later, put, stop]);

  useEffect(() => {
    stop();
    if (state) {
      now.current = state;
      setFrame(state);
      return stop;
    }
    now.current = first;
    setFrame(now.current);
    if (resumed && resumed !== START) {
      if (resumed.step === 'brief' || resumed.step === 'unsent') later(NEXT_AT, send);
      if (resumed.step === 'joined') later(NEXT_AT, handBack);
      return stop;
    }
    // Each step clears what is pending, so the next one is set only once the step before it has run.
    if (auto === 'handoff') {
      later(1900, () => {
        bring();
        later(FIND_MS + 1600, send);
      });
    }
    if (auto === 'back') later(BACK_AT, handBack);
    return stop;
  }, [first, state, resumed, view, nonce, auto, stop, later, bring, send, handBack]);

  return (
    <HandOver
      key={shot}
      title="Workspace move"
      progress={`${frame.moved} of ${TOTAL} moved`}
      request="Move our teams to the new workspace."
      stuck="I moved Sales and Design. Field Ops needs an owner first, and picking one isn’t mine to do."
      person={PERSON}
      joinsIn="about 2 min"
      replyBy="tomorrow 10:00"
      brief={brief}
      step={frame.step}
      working={frame.working}
      worked={frame.worked}
      messages={frame.messages}
      outcome="Maya made Dana the owner, so I moved Field Ops."
      onBring={bring}
      onKeep={() => {
        stop();
        put({ step: 'kept' });
      }}
      onBrief={(id, text) => setBrief((lines) => lines.map((line) => (line.id === id ? { ...line, text } : line)))}
      onSend={send}
      onCancel={() => {
        stop();
        put({ step: 'brief', working: undefined, worked: false });
      }}
      onLeave={() => {
        stop();
        put({ step: 'left' });
      }}
      onHandBack={handBack}
      still={Boolean(state) && frozen}
    />
  );
}
