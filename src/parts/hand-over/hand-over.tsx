'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import './hand-over.css';

/**
 * Offered: the agent asks whether to bring in a person. Finding: it looks for who is online. Brief: the person and the
 * brief they get, to read and edit. Waiting: sent, the person joins soon. Joined: the person is in the chat. Back: the
 * agent has the job again. Offline: nobody is online. Left: left for the team. Kept: the agent goes on alone.
 */
export type HandOverStep =
  'offered' | 'finding' | 'brief' | 'waiting' | 'joined' | 'back' | 'offline' | 'left' | 'kept';

export interface HandOverPerson {
  /** First name: "Maya". */
  name: string;
  /** What they do, as it reads after the name: "onboarding specialist". */
  role: string;
  /** Two letters for the round mark. */
  initials: string;
  /** The colour of the mark. */
  tint?: string;
}

/** One line of the brief: what it is about, and the words, which a person may edit before it goes. */
export interface BriefLine {
  id: string;
  label: string;
  text: string;
}

export interface PersonMessage {
  id: string;
  text: string;
  /** True while the person is still writing it: the skeleton holds its place. */
  typing?: boolean;
}

export interface HandOverProps {
  title: string;
  /** How far the job has got, for the corner: "2 of 4 moved". Only the digit that changes moves. */
  progress: string;
  /** What the person asked the agent for. */
  request: string;
  /** Why the agent stopped, in its own words. */
  stuck: string;
  person: HandOverPerson;
  /** How soon the person joins: "about 2 min". */
  joinsIn: string;
  /** When nobody is online: when the team will answer, "tomorrow 10:00". */
  replyBy: string;
  brief: BriefLine[];
  step: HandOverStep;
  /** What the agent does meanwhile, while it waits: "Moving Support while you wait". */
  working?: string;
  /** True once that work is through: the line stops shimmering. */
  worked?: boolean;
  /** The person's messages so far. */
  messages: PersonMessage[];
  /** The agent's one line on what the person did, once it has the job back. */
  outcome?: string;
  onBring: () => void;
  onKeep: () => void;
  onBrief: (id: string, text: string) => void;
  onSend: () => void;
  onCancel: () => void;
  onLeave: () => void;
  onHandBack: () => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  ask: 'Want a person on this?',
  bring: 'Bring in a person',
  keep: 'Keep going',
  who: (person: HandOverPerson) => `${person.name}, ${person.role}`,
  caption: 'This goes with it, so nobody asks you again.',
  sent: 'Brief sent',
  send: (name: string) => `Send to ${name}`,
  cancel: 'Cancel',
  joinsIn: (name: string, when: string) => `${name} joins in ${when}`,
  offline: 'Nobody is online',
  replyBy: (when: string) => `Reply by ${when}`,
  leave: 'Leave it for the team',
  left: 'Left for the team',
  kept: 'No person on this',
  joined: (name: string) => `${name} joined`,
  listening: 'Agent is listening',
  handBack: 'Hand back',
  back: 'Back with the agent',
};
type Words = typeof WORDS;

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Typed({ text, wait = 0 }: { text: string; wait?: number }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <span key={text} className="ho-typed">
      <span className="ho-sr">{text}</span>
      <span aria-hidden style={{ '--ho-tick': `${tick}ms`, '--ho-wait': `${wait}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="ho-letter" style={{ '--ho-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}

/** Something that changes in place, the way the house skeleton hands over: both layers fade across each other. */
function Line({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const [now, setNow] = useState({ id, turn: 0 });
  const [gone, setGone] = useState<ReactNode>(null);
  const last = useRef<ReactNode>(children);
  if (id !== now.id) {
    setGone(last.current);
    setNow({ id, turn: now.turn + 1 });
  }
  useLayoutEffect(() => {
    last.current = children;
  });
  return (
    <span className={`ho-line ${className ?? ''}`}>
      {gone !== null && (
        <span
          key={`gone-${now.turn}`}
          className="ho-line-gone"
          aria-hidden
          // Once faded it goes, so the loops inside it (a skeleton, the ear) stop with it.
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === 'ho-conceal') setGone(null);
          }}
        >
          {gone}
        </span>
      )}
      <span key={now.turn} className="ho-line-now" data-fresh={now.turn > 0}>
        {children}
      </span>
    </span>
  );
}

function Fold({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={`ho-fold ${className ?? ''}`} data-open={open}>
      <div className="ho-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

function Bone({ width }: { width: number | string }) {
  return <span className="ho-bone" style={{ width }} aria-hidden />;
}

/** The person's round mark: their initials on their colour. The agent has none. */
function Mark({ person, size = 'big' }: { person: HandOverPerson; size?: 'big' | 'small' }) {
  return (
    <span
      className="ho-mark"
      data-size={size}
      style={{ '--ho-tint': person.tint ?? '#c9a2ff' } as CSSProperties}
      aria-hidden
    >
      {person.initials}
    </span>
  );
}

/** A check that draws itself. */
function Check() {
  return (
    <span className="ho-check" aria-hidden>
      <svg viewBox="0 0 20 20">
        <path d="M5.8 10.4l2.9 2.9 5.6-6.2" pathLength={1} />
      </svg>
    </span>
  );
}

/** A brief line a person may edit until it is sent. The field grows with its words, so nothing hides behind a scroll. */
function BriefField({
  line,
  locked,
  onChange,
}: {
  line: BriefLine;
  locked: boolean;
  onChange: (text: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const label = useId();
  // Grows with its words. Measured again when its width changes: the box opens from a narrower column.
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    let wide = -1;
    const fit = () => {
      wide = node.clientWidth;
      node.style.height = '0px';
      node.style.height = `${node.scrollHeight}px`;
    };
    fit();
    const watch = new ResizeObserver(() => {
      if (node.clientWidth !== wide) fit();
    });
    watch.observe(node);
    return () => watch.disconnect();
  }, [line.text]);
  return (
    <label className="ho-brief-row">
      <span id={label} className="ho-brief-label">
        {line.label}
      </span>
      <textarea
        ref={field}
        className="ho-brief-text"
        rows={1}
        value={line.text}
        readOnly={locked}
        aria-labelledby={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/** Who gets the job: a skeleton while the agent looks, then the person, or the news that nobody is online. */
function Who({
  step,
  person,
  props,
  words,
}: {
  step: HandOverStep;
  person: HandOverPerson;
  props: HandOverProps;
  words: Words;
}) {
  const id =
    step === 'finding' ? 'finding' : step === 'offline' ? 'offline' : step === 'waiting' ? 'waiting' : 'person';
  return (
    <div className="ho-who" role="status" tabIndex={-1}>
      <Line id={id} className="ho-who-line">
        {id === 'finding' && (
          <span className="ho-who-in">
            <span className="ho-mark-bone" />
            <Bone width={170} />
          </span>
        )}
        {id === 'person' && (
          <span className="ho-who-in">
            <Mark person={person} />
            <span className="ho-who-name">{words.who(person)}</span>
          </span>
        )}
        {id === 'waiting' && (
          <span className="ho-who-in">
            <span className="ho-mark-wait">
              <Mark person={person} />
            </span>
            <span className="ho-who-name">{words.joinsIn(person.name, props.joinsIn)}</span>
          </span>
        )}
        {id === 'offline' && (
          <span className="ho-who-in">
            <span className="ho-away" aria-hidden>
              <svg viewBox="0 0 20 20">
                <path d="M14.5 12.6A6 6 0 0 1 7.4 5.5a6 6 0 1 0 7.1 7.1Z" />
              </svg>
            </span>
            <span className="ho-who-words">
              <span className="ho-who-name">{words.offline}</span>
              <span className="ho-who-note">{words.replyBy(props.replyBy)}</span>
            </span>
          </span>
        )}
      </Line>
    </div>
  );
}

/** The box the pressed key opens into: who gets it, the brief they get, and one key that is always the next step. */
function Box({ props, words }: { props: HandOverProps; words: Words }) {
  const { step, person, brief } = props;
  const [peek, setPeek] = useState(false);
  const details = useId();
  const waiting = step === 'waiting';
  const ready = step === 'brief' || step === 'offline' || waiting;
  const key = step === 'offline' ? words.leave : waiting ? words.cancel : words.send(person.name);
  const press = step === 'offline' ? props.onLeave : waiting ? props.onCancel : props.onSend;
  // Once sent, the brief folds behind one line; it opens again on a press.
  const showBrief = !waiting || peek;

  return (
    <div className="ho-box-in">
      <div className="ho-brief">
        <Line id={waiting ? 'sent' : 'caption'} className="ho-brief-head">
          {waiting ? (
            <button
              type="button"
              className="ho-peek"
              aria-expanded={peek}
              aria-controls={details}
              onClick={() => setPeek(!peek)}
            >
              {words.sent}
              <ChevronDown className="ho-chev" aria-hidden />
            </button>
          ) : (
            <span className="ho-caption">{words.caption}</span>
          )}
        </Line>
        <Fold open={showBrief}>
          <div id={details} className="ho-brief-rows" data-sent={waiting}>
            {brief.map((line) => (
              <BriefField
                key={line.id}
                line={line}
                locked={waiting}
                onChange={(text) => props.onBrief(line.id, text)}
              />
            ))}
          </div>
        </Fold>
      </div>
      <Fold open={ready}>
        <button
          type="button"
          className="ho-key ho-send"
          data-lit={!waiting}
          onClick={(event) => {
            // Send turns into Cancel and back where it stands: the end of a double click would undo the first.
            if (event.detail > 1) return;
            press();
          }}
        >
          <Line id={key}>{key}</Line>
        </button>
      </Fold>
    </div>
  );
}

/**
 * Two equal keys. The pressed one takes the whole row; "Bring in a person" then opens into the box with the person and
 * the brief, in the place where it stood.
 */
function Offer({ props: given, words }: { props: HandOverProps; words: Words }) {
  // While the offer folds away it keeps the look it had, so the first key never comes back on the way out.
  const step: HandOverStep =
    given.step === 'joined' || given.step === 'back' ? 'waiting' : given.step === 'left' ? 'offline' : given.step;
  const props = { ...given, step };
  const boxed = step === 'finding' || step === 'brief' || step === 'waiting' || step === 'offline';
  return (
    <div className="ho-offer">
      <p className="ho-ask">
        <Typed text={words.ask} wait={560} />
      </p>
      <div className="ho-keys" data-pick={boxed ? 'first' : 'none'}>
        <div className="ho-slot">
          <div className="ho-slab" data-box={boxed}>
            {boxed ? (
              <div className="ho-box-head">
                <Who step={step} person={props.person} props={props} words={words} />
              </div>
            ) : (
              <button type="button" className="ho-key" onClick={props.onBring}>
                {words.bring}
              </button>
            )}
            <Fold open={boxed}>
              <Box props={props} words={words} />
            </Fold>
          </div>
        </div>
        <div className="ho-slot">
          <button
            type="button"
            className="ho-key"
            onClick={props.onKeep}
            tabIndex={boxed ? -1 : undefined}
            aria-hidden={boxed || undefined}
          >
            {words.keep}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The agent reaches something it should not decide alone and offers a person. Pressed, the key opens into who that is
 * and the brief they get, three short lines to read and edit before it goes, so nobody asks again. While the person
 * comes, the agent keeps working on what it can. Once they join, their messages carry their name and mark, and the
 * agent steps back to a quiet strip until it is handed the job again. Nobody online: the job is left for the team.
 */
export function HandOver(props: HandOverProps) {
  const { title, progress, request, stuck, person, step, messages, still = false } = props;
  const words = { ...WORDS, ...props.words };
  const engaged = useRef(false);
  const card = useRef<HTMLDivElement>(null);

  const offered =
    step === 'offered' || step === 'finding' || step === 'brief' || step === 'waiting' || step === 'offline';
  const inChat = step === 'joined' || step === 'back';
  const strip = step === 'waiting' || step === 'joined';

  // Focus follows a press only when a person works in the card, and only while the keyboard is still in it or was
  // dropped by a key that went away; a recording never moves it.
  const was = useRef(step);
  useEffect(() => {
    const before = was.current;
    was.current = step;
    const active = document.activeElement;
    const held = active === document.body || Boolean(card.current?.contains(active));
    if (before === step || !engaged.current || !held || still) return;
    const into = (selector: string) =>
      window.setTimeout(() => card.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }), 80);
    if (step === 'finding') into('.ho-who');
    else if (step === 'brief' || step === 'offline') into('.ho-send');
    else if (step === 'kept') into('.ho-quiet .ho-chip');
    else if (step === 'joined' && before !== 'joined') into('.ho-strip .ho-chip');
    else if (step === 'offered') into('.ho-key');
    else if (step === 'left') into('.ho-quiet[role="status"]');
    else if (step === 'back') into('.ho-back-line');
  }, [step, still]);

  return (
    <div
      ref={card}
      className="ho"
      data-step={step}
      data-still={still}
      onPointerDownCapture={() => (engaged.current = true)}
      onKeyDownCapture={() => (engaged.current = true)}
    >
      <div className="ho-head">
        <div className="ho-title">{title}</div>
        <span className="ho-pill" role="status">
          <Digits text={progress} />
        </span>
      </div>

      <div className="ho-thread">
        <div className="ho-user">{request}</div>
        <p className="ho-agent">
          <Typed text={stuck} />
        </p>

        <Fold open={offered}>
          <Offer props={props} words={words} />
        </Fold>

        <Fold open={step === 'kept'}>
          <div className="ho-quiet">
            <span className="ho-quiet-words">{words.kept}</span>
            <button type="button" className="ho-chip" onClick={props.onBring}>
              {words.bring}
            </button>
          </div>
        </Fold>

        <Fold open={step === 'left'}>
          <div className="ho-quiet" role="status" tabIndex={-1}>
            <Check />
            <span className="ho-quiet-words">
              <span className="ho-quiet-main">{words.left}</span>
              {` · ${words.replyBy(props.replyBy)}`}
            </span>
          </div>
        </Fold>

        <Fold open={inChat}>
          <div className="ho-chat">
            <div className="ho-joined" role="status">
              <Mark person={person} size="small" />
              {words.joined(person.name)}
            </div>
            {messages.length > 0 && (
              <div className="ho-person">
                <Mark person={person} />
                <div className="ho-person-words">
                  <span className="ho-person-name">{person.name}</span>
                  {messages.map((message) => (
                    <div key={message.id} className="ho-bubble">
                      <Line id={message.typing ? 'typing' : 'said'}>
                        {message.typing ? (
                          <span className="ho-bubble-bones">
                            <Bone width={150} />
                          </span>
                        ) : (
                          message.text
                        )}
                      </Line>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <Fold open={step === 'back'}>
              <div className="ho-back">
                <span className="ho-back-line" role="status" tabIndex={-1}>
                  {words.back}
                </span>
                {props.outcome && (
                  <p className="ho-agent">
                    <Typed text={props.outcome} wait={200} />
                  </p>
                )}
              </div>
            </Fold>
          </div>
        </Fold>
      </div>

      {/* The agent's own corner while a person has the job: what it does meanwhile, then that it is listening. */}
      <Fold open={strip}>
        <div className="ho-strip" data-busy={step === 'waiting' && !props.worked}>
          <Line id={step === 'joined' ? 'listening' : (props.working ?? '')} className="ho-strip-words">
            {step === 'joined' ? (
              <span className="ho-listening">
                <span className="ho-ear" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                {words.listening}
              </span>
            ) : (
              <span className="ho-working">{props.working}</span>
            )}
          </Line>
          <span className="ho-strip-key" data-shown={step === 'joined'}>
            <button
              type="button"
              className="ho-chip"
              onClick={props.onHandBack}
              tabIndex={step === 'joined' ? undefined : -1}
              aria-hidden={step === 'joined' ? undefined : true}
            >
              {words.handBack}
            </button>
          </span>
        </div>
      </Fold>
    </div>
  );
}

/** One digit that rolls to the next: in from above when the number falls, in from below when it rises. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }
  return (
    <span className="ho-roll" style={{ '--ho-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="ho-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="ho-roll-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** Text in which only the digit that changed moves. The words around it stay where they are. */
function Digits({ text }: { text: string }) {
  const pieces = text.split(/(\d)/).filter(Boolean);
  return (
    <>
      {pieces.map((piece, index) => {
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? <Digit key={place} value={piece} /> : <span key={place}>{piece}</span>;
      })}
    </>
  );
}
