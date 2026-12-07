'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { TeachRule, type RuleScope, type RuleState } from './teach-rule';

const RULE = 'Greet customers by their first name';
/** What it now does, said once saved, for each reach. */
const SUMMARY: Record<string, string> = {
  one: 'Greets Anna Keller by first name',
  all: 'Greets all customers by first name',
};
const SCOPES: RuleScope[] = [
  { id: 'one', label: 'Anna Keller', reach: 'Her replies only' },
  { id: 'all', label: 'All customers', reach: 'About 140 replies a week' },
];

/** A recording: when it widens the reach, and when it answers. */
const WIDEN_AT = 1900;
const ANSWER_AT = 3600;

interface Frame {
  state: RuleState;
  rule: string;
  scope: string;
}

const START: Frame = { state: 'asking', rule: RULE, scope: 'one' };

const STATES: Record<string, Frame> = {
  asking: START,
  wider: { ...START, scope: 'all' },
  saved: { state: 'saved', rule: RULE, scope: 'all' },
  dismissed: { ...START, state: 'dismissed' },
};

export function TeachRuleDemo({
  view,
  nonce,
  auto,
  frozen = false,
}: {
  /** "play", or one state: "asking", "wider", "saved", "dismissed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "save" widens the reach and saves, "skip" presses Not now, by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(state ?? START);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);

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

  useEffect(() => {
    clear();
    put(state ?? START);
    if (state || !auto) return clear;
    if (auto === 'save') later(WIDEN_AT, () => put({ ...now.current, scope: 'all' }));
    later(ANSWER_AT, () => put({ ...now.current, state: auto === 'save' ? 'saved' : 'dismissed' }));
    return clear;
  }, [state, nonce, auto, clear, later, put]);

  return (
    <TeachRule
      key={shot}
      before="Dear Ms Keller,"
      after="Hi Anna,"
      rule={frame.rule}
      onRuleChange={(rule) => put({ ...now.current, rule })}
      scopes={SCOPES}
      scope={frame.scope}
      onScopeChange={(scope) => put({ ...now.current, scope })}
      summary={frame.rule === RULE ? SUMMARY[frame.scope] : undefined}
      state={frame.state}
      onSave={() => put({ ...now.current, state: 'saved' })}
      onDismiss={() => put({ ...now.current, state: 'dismissed' })}
      onUndo={() => put({ ...now.current, state: 'asking' })}
      onReopen={() => put({ ...now.current, state: 'asking' })}
      still={Boolean(state) && frozen}
    />
  );
}
