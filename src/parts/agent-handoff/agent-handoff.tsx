'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';

import { BotIcon } from '@/parts/kit/icons';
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
  /** Declined draws a quiet cross instead of the green tick. */
  kind?: 'done' | 'declined';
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
  onPickUp: () => void;
  onApprove: () => void;
  onDecline: () => void;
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
  pickUp: 'Pick it up',
  decline: 'Decline',
  agent: 'Agent',
  details: 'Show details',
  hide: 'Hide details',
  dismiss: 'Dismiss',
};

/** How long the card takes to leave before onDismiss is called. */
const LEAVE_MS = 220;
/** A press on Decline this soon after Pick it up, in ms, is ignored. */
const REPEAT = 400;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Types the words in, one letter after the other, in half a second at most. The old ones go at once. Screen readers get them whole. */
function Typed({ text, shine = false }: { text: string; shine?: boolean }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <span key={text} className="ah-typed" data-shine={shine}>
      <span className="ah-sr">{text}</span>
      <span aria-hidden style={{ '--ah-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="ah-letter" style={{ '--ah-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </span>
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
  const pill = {
    waiting: words.waiting(first),
    picked: words.picked(first),
    back: words.back,
    done: words.back,
  }[phase];

  useEffect(() => {
    if (deciding) return;
    const at = document.activeElement;
    const want =
      (refocus.current && (!at || at === document.body || root.current?.contains(at))) || at === pillRef.current;
    refocus.current = false;
    if (want) (done ? endRef.current : pillRef.current)?.focus({ preventScroll: true });
  }, [deciding, done]);

  const decide = (then: () => void) => {
    refocus.current = Boolean(root.current?.contains(document.activeElement));
    then();
  };
  // Decline grows in under the pointer as the job is picked up: the end of a double click must not press it.
  const pickedAt = useRef(-Infinity);

  const dismiss = () => {
    if (leaving) return;
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => onDismiss?.(), reducedMotion() ? 0 : LEAVE_MS);
  };

  return (
    <div ref={root} className="ah" data-phase={phase} data-done={done} data-leaving={leaving} data-still={still}>
      <Fold open={done}>
        {outcome && (
          <div ref={endRef} className="ah-end" role="status" tabIndex={-1}>
            <span className="ah-end-icon" data-kind={outcome.kind ?? 'done'} aria-hidden>
              <svg viewBox="0 0 20 20">
                {outcome.kind === 'declined' ? (
                  <>
                    <path d="M7 7l6 6" pathLength={1} />
                    <path d="M13 7l-6 6" pathLength={1} />
                  </>
                ) : (
                  <path d="M5.6 10.4l3 3 5.8-6.4" pathLength={1} />
                )}
              </svg>
            </span>
            <span className="ah-end-words">
              <span className="ah-end-title">{outcome.title}</span>
              <span className="ah-end-body">{outcome.body}</span>
            </span>
            <span className="ah-end-tools">
              <button
                type="button"
                className="ah-icon"
                data-tip={expanded ? words.hide : words.details}
                aria-label={expanded ? words.hide : words.details}
                aria-expanded={expanded}
                data-turned={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                <ChevronDown aria-hidden />
              </button>
              {onDismiss && (
                <button
                  type="button"
                  className="ah-icon"
                  data-tip={words.dismiss}
                  aria-label={words.dismiss}
                  onClick={dismiss}
                >
                  <X aria-hidden />
                </button>
              )}
            </span>
          </div>
        )}
      </Fold>

      <Fold open={!done}>
        <div className="ah-head">
          <div className="ah-title">{title}</div>
          <span ref={pillRef} className="ah-pill" role={done ? undefined : 'status'} tabIndex={-1}>
            <span key={pill} className="ah-pill-words">
              {pill}
            </span>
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
              <span className="ah-name">{agent ?? words.agent}</span>
            </div>
            <div className="ah-track" style={{ '--ah-at': deciding ? 1 : 0 } as CSSProperties} aria-hidden>
              <span className="ah-rail">
                <i className="ah-dot" />
              </span>
            </div>
            <div className="ah-side" data-holds={deciding}>
              <span className="ah-badge">{person.initials}</span>
              <span className="ah-person">
                <span className="ah-name">{person.name}</span>
                <span className="ah-role">{person.role}</span>
              </span>
            </div>
          </div>

          <dl className="ah-packet">
            {packet.map((row) => (
              <div key={row.label} className="ah-row">
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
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
            onClick={() => {
              if (performance.now() - pickedAt.current < REPEAT) return;
              decide(onDecline);
            }}
          >
            <Label text={decline ?? words.decline} />
          </button>
          <button
            type="button"
            className="ah-key"
            data-lit="true"
            onClick={(event) => {
              // The same key turns from Pick it up to Approve: the end of a double click must not approve.
              if (event.detail > 1) return;
              if (phase === 'picked') decide(onApprove);
              else {
                pickedAt.current = performance.now();
                onPickUp();
              }
            }}
          >
            <Label text={phase === 'picked' ? approve : words.pickUp} />
          </button>
        </div>
      </Fold>

      <Fold open={phase === 'back' || (phase === 'done' && !outcome)}>
        <div className="ah-status">{working && <Typed text={working} shine={phase === 'back'} />}</div>
      </Fold>
    </div>
  );
}
