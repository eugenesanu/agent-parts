'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { CheckLine, type CheckStatus, type Verdict } from './inline-check';

import './demo.css';

const QUESTION = 'Which of Maya’s emails is deliverable, maya@ferngrove.example or m.okafor@ferngrove.example?';
const LEAD = 'Let me check both on Leadwell.';

const ITEMS: { value: string; says: Partial<Record<Verdict, string>> }[] = [
  { value: 'maya@ferngrove.example', says: { ok: 'is deliverable. Send it here.' } },
  {
    value: 'm.okafor@ferngrove.example',
    says: {
      bad: 'is not deliverable: no mailbox by that name.',
      unsure: 'can’t be confirmed: ferngrove.example accepts any address.',
    },
  },
];

interface Frame {
  /** How much of the agent's first line is typed. */
  out: number;
  /** The two checks, once their lines are there. */
  checks: CheckStatus[] | null;
  copied: boolean;
}

const START: Frame = { out: 0, checks: null, copied: false };
const CHECKING: Frame = { out: LEAD.length, checks: ['checking', 'checking'], copied: false };
const DONE: Frame = { ...CHECKING, checks: ['ok', 'bad'] };

const STATES: Record<string, Frame> = {
  checking: CHECKING,
  one: { ...CHECKING, checks: ['ok', 'checking'] },
  done: DONE,
  unsure: { ...DONE, checks: ['ok', 'unsure'] },
  copied: { ...DONE, copied: true },
};

/** The question stands alone for a moment before the agent answers. */
const WAIT = 600;
const TYPE_MS = 22;
const TYPE_CHARS = 2;
/** After the line, the chips; then each check takes its own time, both running at once. */
const CHIPS_AFTER = 200;
const FIRST_BACK = 1500;
const SECOND_BACK = 2400;
/** On a gallery card the film checks both again from the still: the chips turn back to running first. */
const AGAIN_AT = 500;
const COPY_AT = 900;
const COPIED_FOR = 1400;

export function InlineCheckDemo({
  view,
  nonce,
  auto,
  from,
  frozen = false,
}: {
  /** "play", or one state: "checking", "one", "done", "unsure", "copied". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "check" runs both checks; "copy" presses the deliverable address. For a recording. */
  auto?: string;
  /** On a gallery card: the still the film picks up from. */
  from?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const state = STATES[view] ?? null;
  const picked = !state && from ? STATES[from] : undefined;
  // The copy film presses a chip, so it starts with both checks back.
  const first = state ?? picked ?? (auto === 'copy' ? DONE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    const land = (index: number, status: CheckStatus) =>
      put({ ...now.current, checks: (now.current.checks ?? []).map((old, at) => (at === index ? status : old)) });
    const check = (at: number) => {
      later(at + FIRST_BACK, () => land(0, 'ok'));
      later(at + SECOND_BACK, () => land(1, 'bad'));
    };

    if (auto === 'copy') {
      // A script's press cannot write to the clipboard, so the film shows what a person's press would.
      later(COPY_AT, () => put({ ...now.current, copied: true }));
      later(COPY_AT + COPIED_FOR, () => put({ ...now.current, copied: false }));
      return clear;
    }
    if (picked) {
      // Picked up from a still: the line is there, so the chips simply check again.
      later(AGAIN_AT, () => put({ ...now.current, checks: ['checking', 'checking'], copied: false }));
      check(AGAIN_AT);
      return clear;
    }
    const beats = Math.ceil(LEAD.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(WAIT + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LEAD.length, beat * TYPE_CHARS) }));
    }
    const chips = WAIT + beats * TYPE_MS + CHIPS_AFTER;
    later(chips, () => put({ ...now.current, checks: ['checking', 'checking'] }));
    check(chips);
    return clear;
  }, [first, state, picked, nonce, auto, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LEAD.length;

  return (
    <div key={shot} className="icd" data-still={still}>
      <div className="icd-user">{QUESTION}</div>
      {/* One agent turn: its line, then a line for each address it checks. */}
      {frame.out > 0 && (
        <div className="icd-turn">
          <p className="icd-say">
            {LEAD.slice(0, frame.out)}
            {typing && (
              <>
                <span className="icd-caret" />
                <span className="icd-untyped" aria-hidden>
                  {LEAD.slice(frame.out)}
                </span>
              </>
            )}
          </p>
          {frame.checks && (
            <div className="icd-lines">
              {ITEMS.map((item, index) => (
                <CheckLine
                  key={item.value}
                  value={item.value}
                  status={frame.checks?.[index] ?? 'checking'}
                  says={item.says}
                  copied={index === 0 && frame.copied ? true : undefined}
                  still={still}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
