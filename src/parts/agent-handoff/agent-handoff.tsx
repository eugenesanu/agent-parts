'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';

import { BotIcon } from '@/parts/kit/icons';
import { CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';
import './agent-handoff.css';

/** Waiting: handed over, nobody has it yet. Picked: the person has it. Back: the agent carries out what they chose. */
export type HandoffPhase = 'waiting' | 'picked' | 'back' | 'done';

export interface HandoffPerson {
  name: string;
  /** Two letters for the round badge. */
  initials: string;
  /** The team or role: "Billing". */
  role: string;
}

export interface HandoffOutcome {
  /** "Refund sent". */
  title: string;
  /** "Anna was notified by email." */
  body: string;
  /** Declined draws a quiet cross instead of the green tick; failed, a red "!" for a job the agent could not finish. */
  kind?: 'done' | 'declined' | 'failed';
}

export interface AgentHandoffProps {
  title: string;
  /** Why the agent stopped and handed over, in one line: "The refund is €840. The agent may refund up to €500." */
  reason: string;
  agent?: string;
  person: HandoffPerson;
  /** The packet the person needs to decide without digging: who, what, what was tried, what the agent would do. */
  packet: { label: string; value: string }[];
  phase: HandoffPhase;
  /** The agent's pick, on the light key: "Approve €840". */
  approve: string;
  decline?: string;
  /** What the agent is doing once it has the job back: "Refunding €840 to Anna's card". */
  working?: string;
  /** Once the agent is through, the whole card folds into this one line. */
  outcome?: HandoffOutcome;
  /**
   * Called once: more presses, on any key of the card, are ignored until `phase` changes or the promise it returns
   * settles. Return the request's promise, so a failed one can be pressed again. So do the two below.
   */
  onPickUp: () => void | Promise<unknown>;
  onApprove: () => void | Promise<unknown>;
  onDecline: () => void | Promise<unknown>;
  /** Give it to put a dismiss button on the finished card. Called once the card has left. If you then remove it, move the keyboard focus first: it may sit on that button. */
  onDismiss?: () => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  waiting: (name: string) => `Waiting for ${name}`,
  picked: (name: string) => `${name} has it`,
  back: 'Back with the agent',
  /** What a screen reader hears while the agent works: the pill, then what the agent is doing. */
  backDoing: (back: string, doing: string) => `${back}. ${doing}.`,
  pickUp: 'Pick it up',
  decline: 'Decline',
  agent: 'Agent',
  details: 'Show details',
  hide: 'Hide details',
  dismiss: 'Dismiss',
};

/** How long the card takes to leave before onDismiss is called. */
const LEAVE_MS = 200;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Types the words in, one letter after the other, in half a second at most. The old ones go at once. Screen readers hear them in the pill. */
function Typed({ text, shine = false }: { text: string; shine?: boolean }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <Shimmer key={text} on={shine} className="ah-typed">
      <span aria-hidden style={{ '--ah-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="ah-letter" style={{ '--ah-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </Shimmer>
  );
}

/** A key's words: the old ones go at once, the new ones rise 6px into place. */
function Label({ text }: { text: string }) {
  const [first] = useState(text);
  return (
    <span key={text} className="ah-label" data-fresh={text !== first}>
      {text}
    </span>
  );
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="ah-fold" data-open={open}>
      <div className="ah-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

/**
 * An agent hands a job to a person. It says why it stopped, hands over a short packet (who, what it found, what was
 * tried, what it would do), and waits. The person picks it up and decides; the agent takes the job back and finishes
 * it. Then the whole card folds into one line, with the details a tap away and a button to dismiss it.
 */
export function AgentHandoff({
  title,
  reason,
  agent,
  person,
  packet,
  phase,
  approve,
  decline,
  working,
  outcome,
  onPickUp,
  onApprove,
  onDecline,
  onDismiss,
  words: ownWords,
  still = false,
}: AgentHandoffProps) {
  const words = { ...WORDS, ...ownWords };
  const [expanded, setExpanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // A new hand-off shown in the same place comes back in sight.
  const [shown, setShown] = useState(phase);
  if (shown !== phase) {
    setShown(phase);
    setLeaving(false);
  }
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const root = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  // The keys fold away once the person has decided, so the keyboard follows the job: to the pill, then to the last line.
  const refocus = useRef(false);

  const first = person.name.split(' ')[0]!;
  const deciding = phase === 'waiting' || phase === 'picked';
  const done = phase === 'done' && Boolean(outcome);
  const pills = { waiting: words.waiting(first), picked: words.picked(first), back: words.back };
  const pill = pills[phase === 'done' ? 'back' : phase];
  // What the agent is doing once it has the job back, while there is no outcome yet. The pill says it to a screen reader.
  const doing = phase === 'back' || (phase === 'done' && !outcome) ? working || undefined : undefined;

  useEffect(() => {
    if (deciding) return;
    const at = document.activeElement;
    const want = (refocus.current && (!at || at === document.body)) || Boolean(at && root.current?.contains(at));
    refocus.current = false;
    if (want) (done ? endRef.current : pillRef.current)?.focus({ preventScroll: true });
  }, [deciding, done]);

  const decide = (then: () => void | Promise<unknown>) => {
    refocus.current = Boolean(root.current?.contains(document.activeElement));
    return then();
  };
  // The light key turns from Pick it up into Approve and Decline grows in under the pointer: the tail of a double
  // click, or a press just after the keys changed, must not press any key.
  const press = usePress(phase);
  // Focus lands on a line that does nothing; a Space still held from the key that left must not scroll the page.
  const quietSpace = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === ' ' && event.target === event.currentTarget) event.preventDefault();
  };

  const dismiss = () => {
    if (leaving) return;
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => onDismiss?.(), reducedMotion() ? 0 : LEAVE_MS);
  };

  return (
    <div
      ref={root}
      className="ah"
      data-phase={phase}
      data-kind={outcome?.kind ?? 'done'}
      data-done={done}
      data-leaving={leaving}
      data-still={still}
      onKeyDown={holdOnce}
    >
      {/* It comes on when the agent has the job back. */}
      <CornerGlow on={phase === 'back'} />
      <Fold open={done}>
        {outcome && (
          <div ref={endRef} className="ah-end" role="status" tabIndex={-1} onKeyDown={quietSpace}>
            <span className="ah-end-icon" data-kind={outcome.kind ?? 'done'} aria-hidden>
              <svg viewBox="0 0 20 20">
                {outcome.kind === 'declined' ? (
                  <>
                    <path d="M7 7l6 6" pathLength={1} />
                    <path d="M13 7l-6 6" pathLength={1} />
                  </>
                ) : outcome.kind === 'failed' ? (
                  <>
                    <path d="M10 5.5v5" pathLength={1} />
                    <path d="M9.7 13.7a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" pathLength={1} />
                  </>
                ) : (
                  <path d="M5.6 10.4l3 3 5.8-6.4" pathLength={1} />
                )}
              </svg>
            </span>
            <span className="ah-end-words">
              <span className="ah-end-head">
                <span className="ah-end-title">{outcome.title}</span>
                <button
                  type="button"
                  className="ah-icon ah-more"
                  data-tip={expanded ? words.hide : words.details}
                  aria-label={expanded ? words.hide : words.details}
                  aria-expanded={expanded}
                  data-turned={expanded}
                  onClick={(event) => press(event, () => setExpanded(!expanded))}
                >
                  <ChevronDown aria-hidden />
                </button>
              </span>
              <span className="ah-end-body">{outcome.body}</span>
            </span>
            {onDismiss && (
              <button
                type="button"
                className="ah-icon"
                data-tip={words.dismiss}
                aria-label={words.dismiss}
                onClick={(event) => press(event, dismiss)}
              >
                <X aria-hidden />
              </button>
            )}
          </div>
        )}
      </Fold>

      <Fold open={!done}>
        <div className="ah-head">
          <div className="ah-title">{title}</div>
          <span
            ref={pillRef}
            className="ah-pill"
            role={done ? undefined : 'status'}
            tabIndex={-1}
            onKeyDown={quietSpace}
          >
            {/* The pill keeps the width of its longest words, so the title beside it never wraps anew and moves the
                keys under it as the job changes hands. */}
            {[...new Set(Object.values(pills))].map((text) => (
              <span key={text} className="ah-pill-words ah-pill-room" aria-hidden>
                {text}
              </span>
            ))}
            <span key={pill} className="ah-pill-words" title={pill} aria-hidden={doing ? true : undefined}>
              {pill}
            </span>
            {doing && <span className="ah-sr">{words.backDoing(pill, doing)}</span>}
          </span>
        </div>
        <div className="ah-reason">{reason}</div>
      </Fold>

      {/* Who holds the job and the packet: the card's body while it runs, its details once it is done. */}
      <Fold open={!done || expanded}>
        <div className="ah-body">
          <div className="ah-who">
            <div className="ah-side" data-holds={!deciding}>
              <span className="ah-badge" data-kind="agent">
                <BotIcon aria-hidden />
              </span>
              <span className="ah-name" title={agent ?? words.agent}>
                {agent ?? words.agent}
              </span>
            </div>
            <div className="ah-track" style={{ '--ah-at': deciding ? 1 : 0 } as CSSProperties} aria-hidden>
              <span className="ah-rail">
                <i className="ah-dot" />
              </span>
            </div>
            <div className="ah-side" data-holds={deciding}>
              <span className="ah-badge">{person.initials}</span>
              <span className="ah-person">
                <span className="ah-name" title={person.name}>
                  {person.name}
                </span>
                <span className="ah-role" title={person.role}>
                  {person.role}
                </span>
              </span>
            </div>
          </div>

          {packet.length > 0 && (
            <dl className="ah-packet">
              {packet.map((row) => (
                <div key={row.label} className="ah-row">
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Fold>

      <Fold open={deciding}>
        <div className="ah-keys">
          <button
            type="button"
            className="ah-key"
            data-gone={phase !== 'picked'}
            tabIndex={phase === 'picked' ? undefined : -1}
            aria-hidden={phase === 'picked' ? undefined : true}
            onClick={(event) => press(event, () => decide(onDecline))}
          >
            <Label text={decline ?? words.decline} />
          </button>
          <button
            type="button"
            className="ah-key"
            data-lit="true"
            onClick={(event) => press(event, () => (phase === 'picked' ? decide(onApprove) : onPickUp()))}
          >
            <Label text={phase === 'picked' ? approve : words.pickUp} />
          </button>
        </div>
      </Fold>

      {working && (
        <Fold open={Boolean(doing)}>
          <div className="ah-status" aria-hidden>
            <Typed text={working} shine={phase === 'back'} />
          </div>
        </Fold>
      )}
    </div>
  );
}
