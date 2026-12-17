'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUp, ChevronDown } from 'lucide-react';

import { composing, CornerGlow, holdOnce, Loader, Shimmer, usePress } from '@/parts/kit/ui';
import './connect-sources.css';

/** Asking: the request to an admin is open in the row. Asked and reminded: it went, and the row waits for them. */
export type SourceStatus = 'idle' | 'connecting' | 'connected' | 'failed' | 'asking' | 'asked' | 'reminded';

export interface Source {
  id: string;
  name: string;
  /** A generic line icon. Never a real product's logo. */
  icon: ReactNode;
  /** What the agent will look for there, in a few words: "Personas, roadmaps, strategy". */
  lookFor: string;
  /** What it can read once connected: "Read only, 214 pages". Leave it out while it is being counted: a skeleton holds its place. */
  reach?: string | undefined;
  /** What it reads there, one short line each. */
  reads: string[];
  /** What it never does there: "Edits or posts". */
  never: string[];
  /** Only an admin can connect it: its key asks one instead. */
  admin?: boolean | undefined;
  /** What the person misses while it is not connected, shown once an admin was asked. */
  missing?: string | undefined;
  status: SourceStatus;
  /** While connected: what the agent is looking for there right now ("personas"). Said in place of `reach`. */
  looking?: string | undefined;
  /** Why the last try failed, in one line. */
  error?: string | undefined;
}

export interface Admin {
  name: string;
  /** Two letters for the round badge. */
  initials: string;
  role: string;
}

export interface ConnectSourcesProps {
  title: string;
  sources: Source[];
  /** Who connects the sources only an admin may connect. */
  admin: Admin;
  /** The agent's ready request to the admin. It types itself into the box, and the person can change it before it goes. */
  request: string;
  /**
   * The source whose details were opened last, if any. Several can be open: a row's details stay open until its name is
   * pressed again, and null closes them all.
   */
  open: string | null;
  onOpen: (id: string | null) => void;
  /** May return a promise, as may the five under it: the row's keys wait until it settles or its status changes. */
  onConnect: (id: string) => void | Promise<unknown>;
  /** Stops a connection on its way, or closes the request to the admin. */
  onCancel: (id: string) => void | Promise<unknown>;
  onAsk: (id: string) => void | Promise<unknown>;
  onSend: (id: string, message: string) => void | Promise<unknown>;
  onRemind: (id: string) => void | Promise<unknown>;
  onDisconnect: (id: string) => void | Promise<unknown>;
  /** Called by Continue once a source is connected. With none, Continue lights the rows instead. */
  onContinue: () => void | Promise<unknown>;
  /** Continue was pressed: its key gives way to a line that names what the agent starts with. */
  continued?: boolean;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  /** The pill shows the count alone: the title already says what is counted. */
  connected: (count: number, total: number) => `${count} of ${total}`,
  /** Read after the count by a screen reader. */
  connectedWord: 'connected',
  /** For a screen reader, on the check of a connected source. */
  sourceConnected: (name: string) => `${name} connected`,
  connect: 'Connect',
  cancel: 'Cancel',
  ask: 'Ask an admin',
  retry: 'Try again',
  remind: 'Remind',
  looking: (what: string) => `Looking for ${what}`,
  asked: (name: string) => `Asked ${name}, today`,
  reminded: (name: string) => `Reminded ${name}, just now`,
  reads: 'Reads',
  never: 'Never',
  disconnect: 'Disconnect',
  send: 'Send',
  request: (name: string) => `Request to ${name}`,
  go: 'Continue',
  starting: (names: string[]) => `Starting with ${joined(names)}`,
  first: 'Connect one source first',
};

/** How long Continue lights the rows when nothing is connected, and how far apart the rows light. */
const NUDGE_MS = 760;
const NUDGE_STEP = 72;

function joined(names: string[]) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Types the words in, one letter after the other, in half a second at most. Screen readers get them whole. */
function Typed({ text, shine = false }: { text: string; shine?: boolean }) {
  const tick = Math.min(18, 480 / Math.max(text.length, 1));
  return (
    <Shimmer key={text} on={shine} className="cs-typed">
      <span className="cs-sr">{text}</span>
      <span aria-hidden style={{ '--cs-tick': `${tick}ms` } as CSSProperties}>
        {[...text].map((char, index) => (
          <span key={index} className="cs-letter" style={{ '--cs-k': index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </Shimmer>
  );
}

/**
 * A line that changes from one thing to another in place, the way the house skeleton hands over to content:
 * both layers fade across each other in 250ms, the one leaving going a touch soft. Nothing slides.
 */
function Line({ id, children }: { id: string; children: ReactNode }) {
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
    <span className="cs-line">
      {gone !== null && (
        <span
          key={`gone-${now.turn}`}
          className="cs-line-gone"
          aria-hidden
          // Let go once it has faded, so a hidden shimmer does not run on.
          onAnimationEnd={(event) => event.target === event.currentTarget && setGone(null)}
        >
          {gone}
        </span>
      )}
      <span key={now.turn} className="cs-line-now" data-fresh={now.turn > 0}>
        {children}
      </span>
    </span>
  );
}

/** A key's words. The old ones go at once, the new ones rise 6px into place, and the key eases to its new width. */
function KeyWords({ text, gone = false }: { text: string; gone?: boolean }) {
  const [now, setNow] = useState({ text, turn: 0 });
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);
  if (text !== now.text) setNow({ text, turn: now.turn + 1 });

  useLayoutEffect(() => {
    if (node.current) setWide(node.current.offsetWidth);
  }, [now.turn]);

  return (
    <span className="cs-words" style={{ width: gone ? 0 : wide }}>
      <span key={now.turn} ref={node} className="cs-words-now" data-fresh={now.turn > 0}>
        {now.text}
      </span>
    </span>
  );
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="cs-fold" data-open={open}>
      <div className="cs-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

function Bone({ width }: { width: number }) {
  return <span className="cs-bone" style={{ width }} aria-hidden />;
}

interface RowProps {
  source: Source;
  admin: Admin;
  request: string;
  open: boolean;
  /** Opens or closes this row's details, and only this row's. */
  onDetails: (open: boolean) => void;
  nudge: number;
  index: number;
  props: ConnectSourcesProps;
  words: typeof WORDS;
  still: boolean;
}

function Row({ source, admin, request, open, onDetails, nudge, index, props, words, still }: RowProps) {
  const { id, status } = source;
  const first = admin.name.split(' ')[0]!;
  const about = useId();
  const row = useRef<HTMLDivElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const typer = useRef<number | undefined>(undefined);
  const [draft, setDraft] = useState(request);
  const [typing, setTyping] = useState(false);
  // Once the person has changed the request it is theirs: closed and opened again, it is as they left it.
  const edited = useRef(false);
  const was = useRef(status);
  // Disconnect leaves with its row's details, so it says it held the keyboard before it goes.
  const held = useRef(false);

  // The row's keys change with its status, and one press gives one answer.
  const press = usePress(status);

  // What is missed until the admin answers, kept while it folds away.
  const missing = (status === 'asked' || status === 'reminded') && source.missing;
  const [shownMissing, setShownMissing] = useState(missing);
  if (missing && missing !== shownMissing) setShownMissing(missing);

  // The request types itself in whenever the box opens, until the person changes it. A press in the field before it is
  // done shows it whole.
  useEffect(() => {
    if (status !== 'asking' || edited.current) return;
    if (still || reducedMotion()) {
      setDraft(request);
      return;
    }
    let count = 0;
    const tick = Math.min(18, 600 / Math.max(request.length, 1));
    setDraft('');
    setTyping(true);
    typer.current = window.setInterval(() => {
      count += 1;
      setDraft(request.slice(0, count));
      if (count >= request.length) {
        window.clearInterval(typer.current);
        setTyping(false);
      }
    }, tick);
    return () => window.clearInterval(typer.current);
  }, [status, request, still]);

  const finishTyping = () => {
    if (!typing) return;
    window.clearInterval(typer.current);
    setTyping(false);
    setDraft(request);
  };

  // Focus follows the press only when the person is working in this row; a recording never moves it.
  useEffect(() => {
    const before = was.current;
    was.current = status;
    const pressed = held.current;
    held.current = false;
    if (before === status || !(pressed || row.current?.parentElement?.contains(document.activeElement))) return;
    if (status === 'asking') field.current?.focus({ preventScroll: true });
    else if (status === 'connected' || status === 'reminded') opener.current?.focus({ preventScroll: true });
    else key.current?.focus({ preventScroll: true });
  }, [status]);

  const label = {
    idle: source.admin ? words.ask : words.connect,
    connecting: words.cancel,
    asking: words.cancel,
    failed: words.retry,
    asked: words.remind,
    reminded: words.remind,
    connected: words.connect,
  }[status];
  const act = () => {
    // Acting on a row closes its own details, so it never holds a box of facts and a box of work at once. The details of
    // other rows stay open: were a box above to shut, the key just pressed would jump up.
    if (open) onDetails(false);
    if (status === 'idle') return (source.admin ? props.onAsk : props.onConnect)(id);
    if (status === 'connecting' || status === 'asking') return props.onCancel(id);
    if (status === 'failed') return props.onConnect(id);
    if (status === 'asked') return props.onRemind(id);
  };
  const keyGone = status === 'connected' || status === 'reminded';

  // One line under the name says where the row stands. What the agent looks for now takes that line too, so nothing
  // under the row moves when it starts and when it is done.
  const line = {
    idle: { id: 'look', node: source.lookFor },
    connecting: { id: 'look', node: source.lookFor },
    asking: { id: 'look', node: source.lookFor },
    connected: source.looking
      ? { id: `looking ${source.looking}`, node: <Typed text={words.looking(source.looking)} shine /> }
      : source.reach
        ? { id: 'reach', node: source.reach }
        : { id: 'bone', node: <Bone width={128} /> },
    failed: { id: 'error', node: source.error },
    asked: { id: 'asked', node: <span className="cs-waits">{words.asked(first)}</span> },
    reminded: { id: 'reminded', node: <span className="cs-waits">{words.reminded(first)}</span> },
  }[status];

  const send = () => {
    // A send while it still types itself in sends the whole request, never the letters typed so far.
    const message = (typing ? request : draft).trim();
    finishTyping();
    if (message) return props.onSend(id, message);
    field.current?.focus();
  };

  return (
    <div className="cs-item" data-open={open}>
      <div ref={row} className="cs-row" data-status={status}>
        {nudge > 0 && (
          <span key={nudge} className="cs-light" style={{ '--cs-i': index } as CSSProperties} aria-hidden />
        )}
        <span className="cs-tile" aria-hidden>
          {source.icon}
          <Loader on={status === 'connecting'} />
        </span>
        <div className="cs-main">
          <button
            ref={opener}
            type="button"
            className="cs-open"
            aria-expanded={open}
            aria-controls={about}
            onClick={() => onDetails(!open)}
          >
            <span className="cs-name">{source.name}</span>
            <ChevronDown className="cs-chev" aria-hidden />
          </button>
          <Line id={line.id}>{line.node}</Line>
          <Fold open={Boolean(missing)}>
            <div className="cs-third">{shownMissing}</div>
          </Fold>
        </div>
        <div className="cs-end">
          <button
            ref={key}
            type="button"
            className="cs-key"
            data-look={status === 'asked' || status === 'reminded' ? 'quiet' : 'key'}
            data-gone={keyGone}
            tabIndex={keyGone ? -1 : undefined}
            aria-hidden={keyGone || undefined}
            aria-label={label === words.ask ? undefined : `${label}: ${source.name}`}
            onClick={(event) => press(event, act)}
          >
            <KeyWords text={label} gone={keyGone} />
          </button>
          <span
            className="cs-done"
            data-on={status === 'connected'}
            role={status === 'connected' ? 'img' : undefined}
            aria-label={status === 'connected' ? words.sourceConnected(source.name) : undefined}
            aria-hidden={status === 'connected' ? undefined : true}
          >
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M5.8 10.4l2.9 2.9 5.6-6.2" pathLength={1} />
            </svg>
          </span>
        </div>
      </div>

      {source.admin && (
        <Fold open={status === 'asking'}>
          <div
            className="cs-ask"
            role="group"
            aria-label={words.request(admin.name)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !composing(event)) props.onCancel(id);
            }}
          >
            <div className="cs-to">
              <span className="cs-badge" aria-hidden>
                {admin.initials}
              </span>
              <span className="cs-to-name">{admin.name}</span>
              <span className="cs-to-role">{admin.role}</span>
            </div>
            <div className="cs-field" data-filled={draft.trim() !== ''}>
              <textarea
                ref={field}
                rows={1}
                value={draft}
                readOnly={typing}
                aria-label={words.request(admin.name)}
                onPointerDown={finishTyping}
                onFocus={finishTyping}
                onChange={(event) => {
                  edited.current = true;
                  setDraft(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.shiftKey || composing(event)) return;
                  event.preventDefault();
                  // A held Enter is the one that opened the request, not the one that sends it.
                  if (!event.repeat) press(null, send);
                }}
              />
              <button
                type="button"
                className="cs-send"
                data-lit={draft.trim() !== ''}
                aria-label={words.send}
                data-tip={words.send}
                onClick={(event) => press(event, send)}
              >
                <ArrowUp aria-hidden />
              </button>
            </div>
          </div>
        </Fold>
      )}

      <Fold open={open}>
        <div id={about} className="cs-about">
          <dl className="cs-facts">
            <dt>{words.reads}</dt>
            <dd>
              {source.reads.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </dd>
            <dt>{words.never}</dt>
            <dd>
              {source.never.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </dd>
          </dl>
          {status === 'connected' && (
            <button
              type="button"
              className="cs-quiet"
              onClick={(event) =>
                press(event, () => {
                  held.current = row.current?.parentElement?.contains(document.activeElement) ?? false;
                  onDetails(false);
                  return props.onDisconnect(id);
                })
              }
            >
              {words.disconnect}
            </button>
          )}
        </div>
      </Fold>
    </div>
  );
}

/**
 * The first step of an agent that reads a team's tools: connect the places it should look in. One row per tool says
 * what the agent will look for there; connecting turns the key into Cancel, then a drawn check, and the same line says
 * what it can read and what it looks for. A tool only an admin may connect asks one, with a ready request to edit and send.
 * Continue works from one source on; pressed with none, it lights the rows.
 */
export function ConnectSources(props: ConnectSourcesProps) {
  const { title, sources, admin, request, open, continued = false, still = false } = props;
  const words = { ...WORDS, ...props.words };
  const [nudge, setNudge] = useState(0);
  const [told, setTold] = useState('');
  const list = useRef<HTMLDivElement>(null);
  // Continue gives way to the line that names the start, so the keyboard goes there.
  const started = useRef<HTMLDivElement>(null);
  const startFocus = useRef(false);

  // A row's details stay open until its name is pressed again: were they to shut as another opens, the name just pressed
  // would jump up by the height of the box above it.
  const [opened, setOpened] = useState({ last: open, ids: open === null ? [] : [open] });
  const others = (id: string) =>
    opened.ids.filter((item) => item !== id && sources.some((source) => source.id === item));
  if (opened.last !== open) setOpened({ last: open, ids: open === null ? [] : [...others(open), open] });
  const details = (id: string, show: boolean) => {
    if (show) {
      setOpened({ last: open, ids: [...others(id), id] });
      props.onOpen(id);
      return;
    }
    const rest = others(id);
    // The box opened last gives way to the one opened before it that is still open.
    const next = id === open ? (rest[rest.length - 1] ?? null) : open;
    setOpened({ last: open, ids: rest });
    if (next !== open) props.onOpen(next);
  };

  const connected = sources.filter((source) => source.status === 'connected');
  // Continue lights the rows while nothing is connected and goes on once something is, so it is a new key when the
  // first source comes in.
  const press = usePress(continued ? 'started' : connected.length ? 'ready' : 'none');
  const pill = words.connected(connected.length, sources.length);

  const go = () => {
    if (connected.length) {
      startFocus.current = started.current?.parentElement?.contains(document.activeElement) ?? false;
      return props.onContinue();
    }
    setNudge((value) => value + 1);
    setTold(words.first);
    const target = list.current?.querySelector<HTMLButtonElement>('.cs-key:not([data-gone="true"])');
    target?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!nudge) return;
    const timer = window.setTimeout(() => setTold(''), NUDGE_MS + NUDGE_STEP * sources.length);
    return () => window.clearTimeout(timer);
  }, [nudge, sources.length]);

  useEffect(() => {
    const want = startFocus.current;
    startFocus.current = false;
    if (want && continued) started.current?.focus({ preventScroll: true });
  }, [continued]);

  return (
    <div className="cs" data-still={still} onKeyDown={holdOnce}>
      {/* Its corner glows while a source connects, and once one is in and Continue is ready. Continue puts it out. */}
      <CornerGlow
        on={!continued && (connected.length > 0 || sources.some((source) => source.status === 'connecting'))}
      />
      <div className="cs-head">
        <div className="cs-title">{title}</div>
        <span className="cs-pill" role="status">
          <Digits text={pill} />
          <span className="cs-sr"> {words.connectedWord}</span>
        </span>
      </div>

      <div ref={list} className="cs-list">
        {sources.map((source, index) => (
          <Row
            key={source.id}
            source={source}
            admin={admin}
            request={request}
            open={opened.ids.includes(source.id)}
            onDetails={(show) => details(source.id, show)}
            nudge={nudge}
            index={index}
            props={props}
            words={words}
            still={still}
          />
        ))}
      </div>

      <div className="cs-foot" data-continued={continued}>
        <button
          type="button"
          className="cs-go"
          tabIndex={continued ? -1 : undefined}
          aria-hidden={continued || undefined}
          onClick={(event) => press(event, go)}
        >
          {words.go}
        </button>
        <div ref={started} className="cs-started" role="status" tabIndex={-1}>
          {continued && (
            <>
              <span className="cs-started-check" aria-hidden>
                <svg viewBox="0 0 20 20">
                  <path d="M5.8 10.4l2.9 2.9 5.6-6.2" pathLength={1} />
                </svg>
              </span>
              {words.starting(connected.map((source) => source.name))}
            </>
          )}
        </div>
        <span className="cs-sr" role="status">
          {told}
        </span>
      </div>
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
    <span className="cs-roll" style={{ '--cs-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="cs-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="cs-roll-now" data-fresh={now.turn > 0}>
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
