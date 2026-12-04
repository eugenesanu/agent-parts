'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { DraftSend, type DraftSendState } from './draft-send';

import './demo.css';

const ASK = 'Write to Dana at Halden Freight: our March invoice will be a week late. Say sorry.';
const LINE = 'Here’s a draft. Change anything before it goes.';
const TO = { name: 'Dana Whitlock', address: 'dana@haldenfreight.example' };
const SUBJECT = 'March invoice: one week late';
const SENT_AT = '14:02';

const FIRST = `Hi Dana,

I’m sorry, but our March invoice will reach you a week later than usual, on April 9. We’re moving to a new billing tool that week and want the first invoices from it to be right.

The amounts and payment terms stay the same. If the delay causes any trouble on your side, tell me and we’ll sort it out.

Best,
Anna`;

const EDITED = FIRST.replace('\n\nBest,', '\n\nThanks for bearing with us.\n\nBest,');

const REWRITES: Record<string, string> = {
  shorter: `Hi Dana,

Sorry, our March invoice will be a week late: it reaches you on April 9, while we move to a new billing tool. Amounts and terms stay the same.

Best,
Anna`,
  warmer: `Hi Dana,

I hope March has been kind to you. I’m sorry to say our invoice will be about a week late this time, arriving on April 9. We’re moving to a new billing tool and want everything from it to be just right.

Nothing changes in the amounts or the terms. If the delay makes anything harder for you, just tell me and we’ll work it out together.

Warmly,
Anna`,
  formal: `Dear Dana,

Please accept our apologies: the March invoice will reach you one week later than usual, on April 9. We are moving to a new billing system that week and wish to make sure the first invoices from it are correct.

The amounts and payment terms remain unchanged. Should the delay cause any difficulty, please let me know and we will find a solution.

Kind regards,
Anna Keller`,
};

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
/** A rewrite starts once the words it replaces have faded. */
const REWRITE_LEAD = 380;
/** How long the email takes to be handed over. */
const SENDING_MS = 1100;

interface Frame {
  /** How many characters of the agent's line are out. */
  line: number;
  card: boolean;
  /** The whole words of each version, oldest first. */
  bodies: string[];
  /** How many characters of the newest version are out while it is rewritten. */
  typed: number;
  rewriting: string | null;
  /** The version shown, from 1. */
  shown: number;
  state: DraftSendState;
  editing?: boolean;
}

const START: Frame = { line: 0, card: false, bodies: [FIRST], typed: 0, rewriting: null, shown: 1, state: 'draft' };
const READY: Frame = { ...START, line: LINE.length, card: true };

/** The card on the home page: the email alone, and short, so its keys show. */
const TILE: Frame = {
  ...READY,
  bodies: [
    `Hi Dana,

Sorry, our March invoice will be a week late: it reaches you on April 9. Amounts and terms stay the same.

Anna`,
  ],
};

const STATES: Record<string, Frame> = {
  draft: READY,
  editing: { ...READY, bodies: [EDITED], editing: true },
  rewriting: { ...READY, bodies: [FIRST, REWRITES.shorter], typed: 92, rewriting: 'shorter', shown: 2 },
  sent: { ...READY, state: 'sent' },
  done: { ...READY, state: 'done' },
};

/** What the agent says, typed. The words still to come hold their room, so no line jumps. */
function Said({ text, out }: { text: string; out: number }) {
  const typing = out < text.length;
  return (
    <p className="dsd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="dsd-caret" />
          <span className="dsd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

export function DraftSendDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "draft", "editing", "rewriting", "sent", "done". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "send" sends the draft and lets the undo window run out; "tweak" makes it shorter and steps between the two. */
  auto?: string;
  /** "tile" for the card on the home page. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const tile = variant === 'tile';
  const state = tile ? null : (STATES[view] ?? null);
  const first = tile ? TILE : (state ?? (auto === 'tweak' ? READY : START));
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${variant ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const typer = useRef<number | undefined>(undefined);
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
    window.clearTimeout(typer.current);
  }, []);

  const press = useCallback((selector: string) => stage.current?.querySelector<HTMLElement>(selector)?.click(), []);

  /** Types the newest version of a rewrite, a few characters a beat. One loop at a time: a new tweak restarts it. */
  const type = useCallback(() => {
    const frame = now.current;
    const whole = frame.bodies[frame.bodies.length - 1].length;
    if (!frame.rewriting) return;
    if (frame.typed >= whole) {
      put({ ...frame, rewriting: null });
      return;
    }
    typer.current = window.setTimeout(() => {
      put({ ...now.current, typed: Math.min(whole, now.current.typed + TYPE_CHARS) });
      again.current();
    }, TYPE_MS);
  }, [put]);
  const again = useRef(type);
  useEffect(() => {
    again.current = type;
  }, [type]);

  const tweak = useCallback(
    (id: string) => {
      window.clearTimeout(typer.current);
      const frame = now.current;
      const bodies = [...frame.bodies, REWRITES[id] ?? REWRITES.shorter];
      put({ ...frame, bodies, typed: 0, rewriting: id, shown: bodies.length, editing: false });
      typer.current = window.setTimeout(() => again.current(), REWRITE_LEAD);
    },
    [put],
  );

  const stop = useCallback(() => {
    window.clearTimeout(typer.current);
    const frame = now.current;
    const last = frame.bodies.length - 1;
    // Stopped before a word arrived, the new version is dropped; otherwise what arrived is kept as it stands.
    if (frame.typed === 0) {
      const bodies = frame.bodies.slice(0, last);
      put({ ...frame, bodies, rewriting: null, shown: Math.min(frame.shown, bodies.length) });
      return;
    }
    const bodies = [...frame.bodies];
    bodies[last] = bodies[last].slice(0, frame.typed);
    put({ ...frame, bodies, rewriting: null });
  }, [put]);

  const send = useCallback(() => {
    put({ ...now.current, state: 'sending' });
    later(SENDING_MS, () => {
      if (now.current.state === 'sending') put({ ...now.current, state: 'sent' });
    });
  }, [later, put]);

  useEffect(() => {
    clear();
    put(first);
    if (state && frozen) return clear;
    // A state picked on the stage stays alive: a rewrite it caught halfway goes on.
    if (state) {
      if (first.rewriting) typer.current = window.setTimeout(() => again.current(), 300);
      return clear;
    }

    let at = 0;
    if (auto !== 'tweak' && !tile) {
      // The person's message is in; the agent's line is typed, then the card fills in under it.
      at = 700;
      for (let out = TYPE_CHARS; out < LINE.length + TYPE_CHARS; out += TYPE_CHARS) {
        const line = Math.min(LINE.length, out);
        later(at, () => put({ ...now.current, line }));
        at += TYPE_MS;
      }
      at += 260;
      later(at, () => put({ ...now.current, card: true }));
    }
    if (auto === 'send') {
      const send = at + (tile ? 1000 : 1800);
      later(send, () => press('.ds-key[data-main="true"]'));
      // The undo window runs its five seconds, then the email is shown under the line that says it went.
      if (!tile) later(send + SENDING_MS + 5000 + 1500, () => press('.ds-key[aria-expanded]'));
    }
    if (auto === 'tweak') {
      later(1000, () => press('.ds-chip'));
      const typing = Math.ceil(REWRITES.shorter.length / TYPE_CHARS) * TYPE_MS;
      const done = 1000 + REWRITE_LEAD + typing;
      later(done + 1500, () => press('.ds-icon[data-step="-1"]'));
      later(done + 3300, () => press('.ds-icon[data-step="1"]'));
    }
    return clear;
  }, [first, state, frozen, nonce, auto, tile, clear, later, press, put]);

  const still = Boolean(state) && frozen;
  const last = frame.bodies.length - 1;
  const versions = frame.bodies.map((body, index) =>
    index === last && frame.rewriting ? body.slice(0, frame.typed) : body,
  );

  return (
    <div key={shot} ref={stage} className="dsd" data-still={still}>
      {!tile && <div className="dsd-ask">{ASK}</div>}
      {/* One agent turn: its line and its card, kept close. */}
      <div className="dsd-turn">
        {!tile && <Said text={LINE} out={frame.line} />}
        {frame.card && (
          <DraftSend
            to={TO}
            subject={SUBJECT}
            versions={versions}
            version={frame.shown}
            onVersion={(shown) => put({ ...now.current, shown })}
            onBodyChange={(version, body) => {
              const bodies = [...now.current.bodies];
              bodies[version - 1] = body;
              put({ ...now.current, bodies });
            }}
            onTweak={tweak}
            rewriting={frame.rewriting}
            onStop={stop}
            state={frame.state}
            onSend={send}
            onUndo={() => put({ ...now.current, state: 'draft' })}
            onKeep={() => put({ ...now.current, state: 'done' })}
            sentAt={SENT_AT}
            still={still}
            stillAt={3}
            defaultEditing={frame.editing}
          />
        )}
      </div>
    </div>
  );
}
