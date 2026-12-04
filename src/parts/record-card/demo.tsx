'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { BuildingIcon } from '@/parts/kit/icons';

import { RecordCard, type RecordFact, type RecordState } from './record-card';

import './demo.css';

const QUESTION = 'What’s the latest with Halden Freight?';
const LINE = 'Here’s Halden Freight from your CRM. One invoice is overdue, so it may be worth a call.';
const NOTE = 'Will pay the March invoice on Friday.';

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** The person types the note a letter at a time. */
const NOTE_MS = 34;
/** How long the CRM takes to take the call, and to be read again. */
const SAVING_MS = 700;
const READING_MS = 1100;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  state: RecordState;
  note: string;
  /** A call was logged from the card. */
  logged: boolean;
  read: string;
  stale: boolean;
  reading: boolean;
}

const START: Frame = {
  out: 0,
  card: false,
  state: 'card',
  note: '',
  logged: false,
  read: '2 min ago',
  stale: false,
  reading: false,
};
const WHOLE: Frame = { ...START, out: LINE.length, card: true };
const STALE: Frame = { ...WHOLE, read: '2 hours ago', stale: true };

const STATES: Record<string, Frame> = {
  card: WHOLE,
  logging: { ...WHOLE, state: 'logging', note: NOTE },
  logged: { ...WHOLE, state: 'logged', logged: true },
  stale: STALE,
};

/** The films, after the card is whole. "log": Log a call, a note, Save. "refresh": the stale card is read again. */
const LOG_AT = 1000;
const TYPE_AT = 1600;
const SAVE_AFTER_NOTE = 600;
const REFRESH_AT = 1300;

function factsOf(frame: Frame): RecordFact[] {
  return [
    { id: 'contact', label: 'Contact', value: 'Dana Whitlock' },
    { id: 'plan', label: 'Plan', value: 'Growth, billed yearly' },
    { id: 'invoices', label: 'Invoices', value: '2 open · €3,180', mark: '1 overdue' },
    frame.logged
      ? { id: 'last', label: 'Last contact', value: 'Just now · call', fresh: true }
      : { id: 'last', label: 'Last contact', value: 'Tue 3 Mar · email' },
    { id: 'owner', label: 'Owner', value: 'Anna Keller' },
  ];
}

export function RecordCardDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "card", "logging", "logged", "stale". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "log" logs a call with a note; "refresh" reads a stale card again. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  // The refresh film starts later on: the card has sat in the chat for two hours.
  const first = state ?? (auto === 'refresh' ? STALE : alone ? WHOLE : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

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

    // The line is typed, then the card comes under it.
    const typed = first.card || alone;
    const beats = typed ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = typed ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!typed) later(ready, () => put({ ...now.current, card: true }));

    if (auto === 'log') {
      later(ready + LOG_AT, () => press('.rd-key[data-act="log"]'));
      for (let letter = 1; letter <= NOTE.length; letter += 1) {
        later(ready + TYPE_AT + letter * NOTE_MS, () => put({ ...now.current, note: NOTE.slice(0, letter) }));
      }
      // Save is clicked as a mouse would: the focus leaves the note first.
      later(ready + TYPE_AT + NOTE.length * NOTE_MS + SAVE_AFTER_NOTE, () => {
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && stage.current?.contains(focused)) focused.blur();
        press('.rd-key[data-main="true"]');
      });
    }
    if (auto === 'refresh') later(ready + REFRESH_AT, () => press('.rd-refresh'));
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;

  return (
    <div key={shot} ref={stage} className="rdd" data-alone={alone} data-still={still}>
      {!alone && <div className="rdd-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="rdd-turn">
        {!alone && frame.out > 0 && (
          <p className="rdd-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="rdd-caret" />
                <span className="rdd-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <RecordCard
            title="Halden Freight"
            detail="Customer since 2021"
            icon={<BuildingIcon />}
            facts={factsOf(frame)}
            system="CRM"
            read={frame.read}
            stale={frame.stale}
            reading={frame.reading}
            onRefresh={() => {
              put({ ...now.current, reading: true, stale: false });
              later(READING_MS, () => put({ ...now.current, reading: false, read: 'just now' }));
            }}
            state={frame.state}
            onLog={(open) =>
              put(
                open
                  ? { ...now.current, state: 'logging', note: '' }
                  : { ...now.current, state: now.current.logged ? 'logged' : 'card' },
              )
            }
            note={frame.note}
            onNoteChange={(note) => put({ ...now.current, note })}
            onSave={() => {
              put({ ...now.current, state: 'saving' });
              later(SAVING_MS, () => put({ ...now.current, state: 'logged', logged: true }));
            }}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
