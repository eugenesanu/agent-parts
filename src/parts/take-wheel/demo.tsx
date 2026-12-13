'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { composing } from '@/parts/kit/ui';

import { TakeTheWheel, type WheelState } from './take-wheel';

import './demo.css';

const TO = 'Okapi Print Studio, Unit 3';
const DAY = 'Friday 6 Dec';
const REASON = 'Stopped at the sign-in. It never types your password.';
const OUTCOME = 'Pickup booked for Friday 6 Dec';

/** Where the agent's pointer rests on the made-up page, as shares of the screen. */
const SPOTS = {
  start: { x: 0.62, y: 0.2 },
  to: { x: 0.47, y: 0.44 },
  day: { x: 0.86, y: 0.44 },
  code: { x: 0.42, y: 0.78 },
  confirm: { x: 0.8, y: 0.78 },
};

/** How long the pointer takes to reach a spot, one letter, and the rests between steps. */
const MOVE = 760;
const LETTER = 34;
const REST = 520;
/** A recording: when it takes over, types, signs in and hands back. */
const TAKE_AT = 1500;
/** The same, when the film starts with the agent already stopped at the sign-in. */
const TAKE_SOON = 900;
const TYPE_AT = 900;
const SIGN_AT = 900;
const BACK_AT = 1100;

interface Form {
  to: string;
  day: boolean;
  /** How many letters stand in the password field. The page never keeps the letters themselves. */
  code: number;
  signedIn: boolean;
  booked: boolean;
}

interface Frame {
  state: WheelState;
  form: Form;
  at: { x: number; y: number };
  clicks: number;
  doing: string;
  /** The field the agent is typing in, so its caret shows. */
  typing?: boolean;
}

const EMPTY: Form = { to: '', day: false, code: 0, signedIn: false, booked: false };
const START: Frame = { state: 'agent', form: EMPTY, at: SPOTS.start, clicks: 0, doing: 'Opening the booking page' };
const FILLED: Form = { ...EMPTY, to: TO, day: true };

const STATES: Record<string, Frame> = {
  driving: {
    state: 'agent',
    form: { ...EMPTY, to: TO.slice(0, 17) },
    at: SPOTS.to,
    clicks: 0,
    doing: 'Typing the delivery address',
    typing: true,
  },
  asking: { state: 'asking', form: FILLED, at: SPOTS.code, clicks: 0, doing: '' },
  yours: { state: 'yours', form: { ...FILLED, code: 9 }, at: SPOTS.code, clicks: 0, doing: '' },
  back: {
    state: 'agent',
    form: { ...FILLED, signedIn: true },
    at: SPOTS.confirm,
    clicks: 0,
    doing: 'Confirming the pickup',
  },
  done: { state: 'done', form: { ...FILLED, signedIn: true, booked: true }, at: SPOTS.confirm, clicks: 0, doing: '' },
};

/** The made-up site the agent works on. Its sizes follow the screen's width, so it holds at any size. */
function Page({
  form,
  typing,
  onCode,
  onSignIn,
}: {
  form: Form;
  typing: boolean;
  onCode: (letters: number) => void;
  onSignIn: () => void;
}) {
  return (
    <div className="twd-page">
      <div className="twd-top">
        <b>Parcelhop</b>
        <span>Book a pickup</span>
      </div>
      {form.booked ? (
        <div className="twd-booked">
          <svg viewBox="0 0 18 18" aria-hidden>
            <path d="M4.6 9.4l2.9 2.9 5.9-6.3" />
          </svg>
          <b>Pickup booked</b>
          <span>{DAY}, 9:00 to 12:00</span>
        </div>
      ) : (
        <div className="twd-body">
          <div className="twd-row">
            <div className="twd-field">
              <span>Deliver to</span>
              <div className="twd-input" data-caret={typing}>
                {form.to}
              </div>
            </div>
            <div className="twd-field">
              <span>Pickup day</span>
              <div className="twd-input">{form.day ? DAY : ''}</div>
            </div>
          </div>
          <div className="twd-row">
            {form.signedIn ? (
              <div className="twd-as">Signed in as Dana Whitlock</div>
            ) : (
              <label className="twd-field">
                <span>Password</span>
                {/* Dots stand for the letters, and the page keeps only their count: a demo must not ask a browser to save a password. */}
                <input
                  className="twd-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={'•'.repeat(form.code)}
                  onChange={(event) => onCode(event.target.value.length)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || event.repeat || composing(event)) return;
                    onSignIn();
                  }}
                />
              </label>
            )}
            <button type="button" className="twd-btn" onClick={form.signedIn ? undefined : onSignIn}>
              {form.signedIn ? 'Confirm pickup' : 'Sign in'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TakeTheWheelDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "driving", "asking", "yours", "back", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "take" takes the wheel, signs in and hands back by itself, for a recording. */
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

  /** The agent's next move, read from what the page still lacks. Every step checks that it still holds the wheel. */
  const drive = useCallback(() => {
    const step = (run: (frame: Frame) => void) => () => {
      if (now.current.state === 'agent') run(now.current);
    };
    const { form } = now.current;
    if (now.current.state !== 'agent') return;

    if (form.to.length < TO.length) {
      put({ ...now.current, at: SPOTS.to, doing: 'Typing the delivery address' });
      const letter = step((frame) => {
        const to = TO.slice(0, frame.form.to.length + 1);
        put({ ...frame, form: { ...frame.form, to }, typing: to.length < TO.length });
        later(to.length < TO.length ? LETTER : REST, to.length < TO.length ? letter : drive);
      });
      later(
        MOVE,
        step((frame) => {
          put({ ...frame, clicks: frame.clicks + 1, typing: true });
          later(260, letter);
        }),
      );
    } else if (!form.day) {
      put({ ...now.current, at: SPOTS.day, doing: 'Picking the pickup day', typing: false });
      later(
        MOVE,
        step((frame) => {
          put({ ...frame, clicks: frame.clicks + 1, form: { ...frame.form, day: true } });
          later(REST + 200, drive);
        }),
      );
    } else if (!form.signedIn) {
      put({ ...now.current, at: SPOTS.code, doing: 'Going to the sign-in', typing: false });
      later(
        MOVE + 200,
        step((frame) => put({ ...frame, state: 'asking' })),
      );
    } else {
      put({ ...now.current, at: SPOTS.confirm, doing: 'Confirming the pickup', typing: false });
      later(
        MOVE + 200,
        step((frame) => {
          put({ ...frame, clicks: frame.clicks + 1, form: { ...frame.form, booked: true } });
          later(700, () => put({ ...now.current, state: 'done' }));
        }),
      );
    }
  }, [later, put]);

  const take = useCallback(() => {
    if (now.current.state !== 'agent' && now.current.state !== 'asking') return;
    clear();
    put({ ...now.current, state: 'yours', typing: false });
  }, [clear, put]);

  const handBack = useCallback(() => {
    if (now.current.state !== 'yours') return;
    put({ ...now.current, state: 'agent', doing: 'Picking up where you left it' });
    later(REST + 400, drive);
  }, [drive, later, put]);

  const setCode = useCallback(
    (letters: number) => {
      if (now.current.state === 'yours') put({ ...now.current, form: { ...now.current.form, code: letters } });
    },
    [put],
  );

  const signIn = useCallback(() => {
    const frame = now.current;
    if (frame.state === 'yours' && frame.form.code > 0) put({ ...frame, form: { ...frame.form, signedIn: true } });
  }, [put]);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    if (first.state === 'agent') later(REST + 300, drive);
    if (auto !== 'take') return clear;
    const stopped = first.state === 'asking';
    // A recording waits for the stop, then does what a person would: take over, type, sign in, hand back.
    const watch = window.setInterval(() => {
      if (now.current.state !== 'asking') return;
      window.clearInterval(watch);
      later(stopped ? TAKE_SOON : TAKE_AT, () => {
        take();
        const type = () => {
          const code = now.current.form.code + 1;
          setCode(code);
          later(code < 9 ? 70 : SIGN_AT, code < 9 ? type : sign);
        };
        const sign = () => {
          signIn();
          later(BACK_AT, handBack);
        };
        later(TYPE_AT, type);
      });
    }, 120);
    return () => {
      window.clearInterval(watch);
      clear();
    };
  }, [first, state, nonce, auto, clear, later, put, drive, take, setCode, signIn, handBack]);

  return (
    <TakeTheWheel
      key={shot}
      title="Booking a courier"
      site="parcelhop.example/book"
      state={frame.state}
      doing={frame.doing}
      reason={REASON}
      outcome={OUTCOME}
      pointer={frame.at}
      clicks={frame.clicks}
      onTake={take}
      onHandBack={handBack}
      still={Boolean(state) && frozen}
    >
      <Page
        form={frame.form}
        typing={Boolean(frame.typing) && frame.state === 'agent'}
        onCode={setCode}
        onSignIn={signIn}
      />
    </TakeTheWheel>
  );
}
