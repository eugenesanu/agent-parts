'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { ChevronDown } from 'lucide-react';

import './hand-over.css';

/**
 * Offered: the agent asks whether to bring in a person. Finding: it looks for who is online. Brief: the person and the
 * brief they get, to read and edit. Unsent: the brief did not go, and the key tries again. Waiting: sent, the person
 * joins soon. Joined: the person is in the chat. Back: the agent has the job again. Offline: nobody is online. Left:
 * left for the team. Kept: the agent goes on alone.
 */
export type HandOverStep =
  'offered' | 'finding' | 'brief' | 'unsent' | 'waiting' | 'joined' | 'back' | 'offline' | 'left' | 'kept';

export interface HandOverPerson {
  /** First name: "Maya". */
  name: string;
  /** What they do, as it reads after the name: "onboarding specialist". */
  role: string;
  /** Two letters for the round mark. */
  initials: string;
  /** The colour of the mark. Unset, it is `--ho-tint` from the CSS. */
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
  /** Who wrote it: the person who joined (the default), or the user, whose replies sit on the right. */
  from?: 'person' | 'user';
  /** True while it is still being written: the skeleton holds its place. */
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
  /**
   * Who gets the job. Optional: until it is known the who line keeps its skeleton and says "Looking for someone online",
   * the key says "Send the brief", and Not sent shows its red line beside the skeleton mark.
   */
  person?: HandOverPerson;
  /** How soon the person joins: "about 2 min". Unset, the line says only that they are on the way. */
  joinsIn?: string;
  /** When nobody is online: when the team will answer, "tomorrow 10:00". Unset, no time is shown. */
  replyBy?: string;
  brief: BriefLine[];
  step: HandOverStep;
  /** What the agent does meanwhile, while it waits: "Moving Support while you wait". */
  working?: string;
  /** True once that work is through: the line stops shimmering. */
  worked?: boolean;
  /** The chat once the person joins: their messages and the user's replies, in order. */
  messages: PersonMessage[];
  /** The agent's one line on what the person did, once it has the job back. */
  outcome?: string;
  onBring: () => void;
  onKeep: () => void;
  onBrief: (id: string, text: string) => void;
  /** Sends the brief; also what the key does in Unsent. */
  onSend: () => void;
  /** Unset, there is no Cancel while the person is on the way. */
  onCancel?: () => void;
  /** Unset, there is no Leave key when nobody is online. */
  onLeave?: () => void;
  onHandBack: () => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  ask: 'Want a person on this?',
  bring: 'Bring in a person',
  keep: 'Keep going',
  /** Said, not shown: the skeleton's words while the agent looks. */
  finding: 'Looking for someone online',
  who: (person: HandOverPerson) => `${person.name}, ${person.role}`,
  caption: 'This goes with it, so nobody asks you again.',
  sent: 'Brief sent',
  send: (name: string) => `Send to ${name}`,
  /** The send key before a person is known. */
  sendBrief: 'Send the brief',
  unsent: 'Not sent',
  retry: 'Try again',
  cancel: 'Cancel',
  joinsIn: (name: string, when: string) => `${name} joins in ${when}`,
  onTheWay: (name: string) => `${name} is on the way`,
  offline: 'Nobody is online',
  replyBy: (when: string) => `Reply by ${when}`,
  leave: 'Leave it for the team',
  left: 'Left for the team',
  /** What follows "Left for the team" when there is a reply time, given the reply line. */
  leftReply: (reply: string) => `· ${reply}`,
  kept: 'No person on this',
  joined: (name: string) => `${name} joined`,
  /** Said, not shown, before each message: who wrote it. */
  wrote: (name: string) => `${name}:`,
  you: 'You',
  listening: 'Agent is listening',
  handBack: 'Hand back',
  back: 'Back with the agent',
};
type Words = typeof WORDS;

/**
 * A press this soon after the last one, on any key of the card, or after the white key changed what it does, is
 * ignored, so a double click or Enter, Enter undoes nothing.
 */
const REPEAT = 400;

/** Wraps a key's action in the card's one guard; `changed` is when that key last changed what it does. */
type Guard = (run?: () => void, changed?: { current: number }) => (event: MouseEvent) => void;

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
function Line({
  id,
  className,
  tabIndex,
  children,
}: {
  id: string;
  className?: string;
  tabIndex?: number;
  children: ReactNode;
}) {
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
    <span className={`ho-line ${className ?? ''}`} tabIndex={tabIndex}>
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
      style={person.tint ? ({ '--ho-tint': person.tint } as CSSProperties) : undefined}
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
        // Sent, the lines are only read: no Tab stop.
        tabIndex={locked ? -1 : undefined}
        aria-labelledby={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/** Who gets the job: a skeleton while the agent looks, then the person, or the news that nobody is online. */
function Who({ step, props, words }: { step: HandOverStep; props: HandOverProps; words: Words }) {
  const { person } = props;
  const id =
    step === 'offline'
      ? 'offline'
      : step === 'unsent'
        ? 'unsent'
        : step === 'finding' || !person
          ? 'finding'
          : step === 'waiting'
            ? 'waiting'
            : 'person';
  return (
    <div className="ho-who" role="status" tabIndex={-1}>
      <Line id={id} className="ho-who-line">
        {id === 'finding' && (
          <span className="ho-who-in">
            <span className="ho-sr">{words.finding}</span>
            <span className="ho-mark-bone" aria-hidden />
            <Bone width={170} />
          </span>
        )}
        {person && id === 'person' && (
          <span className="ho-who-in">
            <Mark person={person} />
            <span className="ho-who-name">{words.who(person)}</span>
          </span>
        )}
        {id === 'unsent' && (
          <span className="ho-who-in">
            {person ? <Mark person={person} /> : <span className="ho-mark-bone" aria-hidden />}
            <span className="ho-who-words">
              {person && <span className="ho-who-name">{words.who(person)}</span>}
              <span className="ho-who-note" data-tone="failed">
                {words.unsent}
              </span>
            </span>
          </span>
        )}
        {person && id === 'waiting' && (
          <span className="ho-who-in">
            <span className="ho-mark-wait">
              <Mark person={person} />
            </span>
            <span className="ho-who-name">
              {props.joinsIn ? words.joinsIn(person.name, props.joinsIn) : words.onTheWay(person.name)}
            </span>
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
              {props.replyBy && <span className="ho-who-note">{words.replyBy(props.replyBy)}</span>}
            </span>
          </span>
        )}
      </Line>
    </div>
  );
}

/** The box the pressed key opens into: who gets it, the brief they get, and one key that is always the next step. */
function Box({ props, words, guard }: { props: HandOverProps; words: Words; guard: Guard }) {
  const { step, person, brief } = props;
  const [peek, setPeek] = useState(false);
  const details = useId();
  const waiting = step === 'waiting';
  const key =
    step === 'offline'
      ? words.leave
      : waiting
        ? words.cancel
        : step === 'unsent'
          ? words.retry
          : person
            ? words.send(person.name)
            : words.sendBrief;
  const press = step === 'offline' ? props.onLeave : waiting ? props.onCancel : props.onSend;
  const ready = (step === 'brief' || step === 'unsent' || step === 'offline' || waiting) && Boolean(press);
  // Once sent, the brief folds behind one line; it opens again on a press.
  const showBrief = !waiting || peek;

  // The key turns into the next thing it can do in place, so a second press must not undo the first.
  const changedAt = useRef(0);
  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [key]);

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
              onClick={guard(() => setPeek(!peek))}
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
        <button type="button" className="ho-key ho-send" data-lit={!waiting} onClick={guard(press, changedAt)}>
          <Line id={key}>{key}</Line>
        </button>
      </Fold>
    </div>
  );
}

/**
 * Two equal keys. The pressed one takes the whole row; "Bring in a person" then opens into the box with the person and
 * the brief, in the place where it stood. When a label does not fit beside the other, the keys stand one over another.
 */
function Offer({ props: given, words, guard }: { props: HandOverProps; words: Words; guard: Guard }) {
  // While the offer folds away it keeps the look it had, so the first key never comes back on the way out.
  const step: HandOverStep =
    given.step === 'joined' || given.step === 'back' ? 'waiting' : given.step === 'left' ? 'offline' : given.step;
  const props = { ...given, step };
  const boxed = step === 'finding' || step === 'brief' || step === 'unsent' || step === 'waiting' || step === 'offline';

  const keys = useRef<HTMLDivElement>(null);
  const [stack, setStack] = useState(false);
  useLayoutEffect(() => {
    const node = keys.current;
    if (!node) return;
    const fit = () => {
      // A row of 340px or less is too narrow for two keys.
      const narrow = node.clientWidth <= 340;
      // Once a key holds the row, the layout stays as it was until the keys come back.
      if (node.dataset.pick === 'first') {
        if (narrow) setStack(true);
        return;
      }
      const labels = Array.from(node.querySelectorAll<HTMLElement>('.ho-key-label'));
      if (labels.length < 2) return;
      labels.forEach((label) => (label.style.whiteSpace = 'nowrap'));
      const widest = Math.max(...labels.map((label) => label.offsetWidth));
      labels.forEach((label) => (label.style.whiteSpace = ''));
      // 24px of padding inside each key, 8px between the two.
      setStack(narrow || widest + 24 > (node.clientWidth - 8) / 2);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(node);
    document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [words.bring, words.keep, boxed]);

  return (
    <div className="ho-offer">
      <p className="ho-ask" tabIndex={-1}>
        <Typed text={words.ask} wait={560} />
      </p>
      <div ref={keys} className="ho-keys" data-pick={boxed ? 'first' : 'none'} data-stack={stack}>
        <div className="ho-slot">
          <div className="ho-slab" data-box={boxed}>
            {boxed ? (
              <div className="ho-box-head">
                <Who step={step} props={props} words={words} />
              </div>
            ) : (
              <button type="button" className="ho-key" onClick={guard(props.onBring)}>
                <span className="ho-key-label">{words.bring}</span>
              </button>
            )}
            <Fold open={boxed}>
              <Box props={props} words={words} guard={guard} />
            </Fold>
          </div>
        </div>
        <div className="ho-slot">
          <button
            type="button"
            className="ho-key"
            onClick={guard(props.onKeep)}
            tabIndex={boxed ? -1 : undefined}
            aria-hidden={boxed || undefined}
          >
            <span className="ho-key-label">{words.keep}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Consecutive messages by the same writer, drawn as one group. */
function runsOf(messages: PersonMessage[]) {
  const runs: { from: 'person' | 'user'; list: PersonMessage[] }[] = [];
  for (const message of messages) {
    const from = message.from ?? 'person';
    const last = runs[runs.length - 1];
    if (last && last.from === from) last.list.push(message);
    else runs.push({ from, list: [message] });
  }
  return runs;
}

/** One message's words, or a skeleton while it is written. A screen reader hears who wrote it first. */
function Said({ message, writer, words }: { message: PersonMessage; writer: string; words: Words }) {
  return (
    <Line id={message.typing ? 'typing' : 'said'}>
      {message.typing ? (
        <span className="ho-bubble-bones">
          <Bone width={150} />
        </span>
      ) : (
        <>
          <span className="ho-sr">{`${words.wrote(writer)} `}</span>
          {message.text}
        </>
      )}
    </Line>
  );
}

/**
 * The agent reaches something it should not decide alone and offers a person. Pressed, the key opens into who that is
 * and the brief they get, three short lines to read and edit before it goes, so nobody asks again. While the person
 * comes, the agent keeps working on what it can. Once they join, their messages carry their name and mark, the user's
 * replies sit on the right, and the agent steps back to a quiet strip until it is handed the job again. Nobody online:
 * the job is left for the team.
 */
export function HandOver(props: HandOverProps) {
  const { title, progress, request, stuck, person, step, messages, still = false } = props;
  const words = { ...WORDS, ...props.words };
  const engaged = useRef(false);
  const card = useRef<HTMLDivElement>(null);

  const offered =
    step === 'offered' ||
    step === 'finding' ||
    step === 'brief' ||
    step === 'unsent' ||
    step === 'waiting' ||
    step === 'offline';
  const inChat = step === 'joined' || step === 'back';
  const strip = step === 'waiting' || step === 'joined';
  // One guard for every key of the card: the second click of a double click, and any press within REPEAT of the last
  // one taken, wherever it lands.
  const pressedAt = useRef(-Infinity);
  const guard: Guard = (run, changed) => (event) => {
    if (event.detail > 1) return;
    const at = performance.now();
    if (at - pressedAt.current < REPEAT || (changed && at - changed.current < REPEAT)) return;
    pressedAt.current = at;
    run?.();
  };

  // When the key that held focus goes away or folds shut, focus moves to the line that says what happened, never onto
  // a key. Only when a person works in the card and the keyboard was still in it; a recording never moves it.
  const was = useRef(step);
  useEffect(() => {
    const before = was.current;
    was.current = step;
    const active = document.activeElement;
    const held = active === document.body || Boolean(card.current?.contains(active));
    if (before === step || !engaged.current || !held || still) return;
    const target =
      step === 'offered'
        ? '.ho-ask'
        : step === 'kept'
          ? '.ho-kept'
          : step === 'left'
            ? '.ho-quiet[role="status"]'
            : step === 'joined'
              ? '.ho-strip-words'
              : step === 'back'
                ? '.ho-back-line'
                : '.ho-who';
    const timer = window.setTimeout(() => {
      const now = document.activeElement;
      const dropped =
        !now || now === document.body || !now.isConnected || Boolean(now.closest('[inert], [aria-hidden="true"]'));
      if (dropped) card.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [step, still]);

  // A message log that comes into view already full is often not read, so it fills a moment after the chat opens.
  const [live, setLive] = useState(inChat);
  if (!inChat && live) setLive(false);
  useEffect(() => {
    if (!inChat || live) return;
    const timer = window.setTimeout(() => setLive(true), 150);
    return () => window.clearTimeout(timer);
  }, [inChat, live]);

  // Said once each, from a line that is always on the page: how far the job has got, who joined, what the agent
  // finished meanwhile, and what the person did once the job is back. The focused "Back with the agent" says itself.
  const said =
    step === 'joined' && person
      ? words.joined(person.name)
      : step === 'waiting' && props.worked
        ? (props.working ?? '')
        : step === 'back'
          ? (props.outcome ?? '')
          : '';

  // A held Enter or Space presses a key once. Space on a line that focus was moved to does nothing, rather than scroll
  // the page.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    engaged.current = true;
    const target = event.target as HTMLElement;
    if (event.repeat && target.matches('button') && (event.key === 'Enter' || event.key === ' '))
      event.preventDefault();
    if (event.key === ' ' && target.tabIndex === -1 && !target.matches('button, textarea')) event.preventDefault();
  };

  return (
    <div
      ref={card}
      className="ho"
      data-step={step}
      data-still={still}
      onPointerDownCapture={() => (engaged.current = true)}
      onKeyDownCapture={onKeyDown}
    >
      <div className="ho-head">
        <div className="ho-title">{title}</div>
        <span className="ho-pill">
          <Digits text={progress} />
        </span>
      </div>

      <div className="ho-thread">
        <div className="ho-user">{request}</div>
        <p className="ho-agent">
          <Typed text={stuck} />
        </p>

        <Fold open={offered}>
          <Offer props={props} words={words} guard={guard} />
        </Fold>

        <Fold open={step === 'kept'}>
          <div className="ho-quiet">
            <span className="ho-quiet-words ho-kept" tabIndex={-1}>
              {words.kept}
            </span>
            <button type="button" className="ho-chip" onClick={guard(props.onBring)}>
              {words.bring}
            </button>
          </div>
        </Fold>

        <Fold open={step === 'left'}>
          <div className="ho-quiet" role="status" tabIndex={-1}>
            <Check />
            <span className="ho-quiet-words">
              <span className="ho-quiet-main">{words.left}</span>
              {props.replyBy && ` ${words.leftReply(words.replyBy(props.replyBy))}`}
            </span>
          </div>
        </Fold>

        <Fold open={inChat}>
          <div className="ho-chat">
            {person && (
              <div className="ho-joined">
                <Mark person={person} size="small" />
                {words.joined(person.name)}
              </div>
            )}
            <div className="ho-log" role="log" aria-live="polite">
              {runsOf(live || still ? messages : []).map((run) =>
                run.from === 'user' ? (
                  run.list.map((message) => (
                    <div key={message.id} className="ho-user ho-reply">
                      <Said message={message} writer={words.you} words={words} />
                    </div>
                  ))
                ) : (
                  <div key={run.list[0].id} className="ho-person">
                    {person && <Mark person={person} />}
                    <div className="ho-person-words">
                      {person && (
                        <span className="ho-person-name" aria-hidden>
                          {person.name}
                        </span>
                      )}
                      {run.list.map((message) => (
                        <div key={message.id} className="ho-bubble">
                          <Said message={message} writer={person?.name ?? ''} words={words} />
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              )}
            </div>
            <Fold open={step === 'back'}>
              <div className="ho-back">
                <span className="ho-back-line" tabIndex={-1}>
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
          <Line id={step === 'joined' ? 'listening' : (props.working ?? '')} className="ho-strip-words" tabIndex={-1}>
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
              onClick={guard(props.onHandBack)}
              tabIndex={step === 'joined' ? undefined : -1}
              aria-hidden={step === 'joined' ? undefined : true}
            >
              {words.handBack}
            </button>
          </span>
        </div>
      </Fold>

      <span className="ho-sr" role="status">
        <span>{said}</span> <span>{progress}</span>
      </span>
    </div>
  );
}

/** One digit that rolls to the next, the way the whole number went: in from below when it rises, from above when it falls. */
function Digit({ value, way }: { value: string; way: number }) {
  const [now, setNow] = useState({ value, turn: 0, way });
  const [gone, setGone] = useState<string | null>(null);
  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way });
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
  // Which way the first number went, read whole: 9 to 10 rises, though its last digit falls from 9 to 0.
  const first = Number(text.match(/\d+/)?.[0] ?? Number.NaN);
  const [seen, setSeen] = useState({ first, way: 1 });
  if (first !== seen.first && !(Number.isNaN(first) && Number.isNaN(seen.first))) {
    setSeen({ first, way: first < seen.first ? -1 : 1 });
  }
  const pieces = text.split(/(\d)/).filter(Boolean);
  return (
    <>
      {pieces.map((piece, index) => {
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? (
          <Digit key={place} value={piece} way={seen.way} />
        ) : (
          <span key={place}>{piece}</span>
        );
      })}
    </>
  );
}
