'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { ArrowUp, CornerDownLeft, Plus, X } from 'lucide-react';

import { DocIcon } from '@/parts/kit/icons';
import { composing, holdOnce, usePress } from '@/parts/kit/ui';
import './prompt-box.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Attachment {
  id: string;
  name: string;
  /** A quiet detail after the name: "48 KB". */
  meta?: string;
  icon?: ReactNode;
}

export interface Queued {
  id: string;
  text: string;
}

export interface PromptBoxProps {
  /** The text in the box. Leave out to let the part keep it. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  /** True while the agent works. A stop button shows, and what is sent now waits its turn. */
  running?: boolean;
  /**
   * Where Stop goes while the agent works.
   * "beside": it splits off from Send like a drop and sits next to it, so both are always there.
   * "replace": it takes Send's place while there is nothing to send, and gives it back once there is.
   */
  stopStyle?: 'beside' | 'replace';
  attachments?: Attachment[];
  /** Called by the plus button. Open your file picker here. Leave out and the button is not drawn. */
  onAttach?: () => void;
  /** Your own controls in the bar, after the plus: an agent picker, a mode switch. */
  tools?: ReactNode;
  onRemove?: (id: string) => void;
  /**
   * Called with the text. While `running` is true, put it in `queued` instead of sending it. It may return a promise,
   * as may onStop: Send and Stop wait until it settles.
   */
  onSend?: (text: string) => void | Promise<unknown>;
  onStop?: () => void | Promise<unknown>;
  /** Messages sent while the agent was busy, in the order they will go. */
  queued?: Queued[];
  onUnqueue?: (id: string) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  placeholder: 'Ask, or say what to do',
  message: 'Message',
  attach: 'Attach a file',
  remove: 'Remove',
  send: 'Send',
  /** The name of the key that sends, shown beside the button once there is text. */
  sendKey: 'Enter',
  sendLater: 'Send when it is done',
  stop: 'Stop',
  next: 'Next',
  unqueue: 'Take out of the queue',
};

/** How long a removed file takes to close up, in ms. It leaves the list after that. */
const LEAVE_MS = 200;
/** How long Stop and Send take to flow apart or back together, in ms, with a little to spare. */
const FLOW_MS = 760;

export function PromptBox({
  value,
  defaultValue = '',
  onChange,
  placeholder,
  running = false,
  stopStyle = 'beside',
  attachments = [],
  onAttach,
  tools,
  onRemove,
  onSend,
  onStop,
  queued = [],
  onUnqueue,
  words: ownWords,
  still = false,
}: PromptBoxProps) {
  const words = { ...WORDS, ...ownWords };
  const [own, setOwn] = useState(defaultValue);
  const [leaving, setLeaving] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  // A file or queued message whose x was pressed from the keyboard: once it is gone, the keyboard goes to the one after it.
  // A tap or a click leaves focus be, so a phone does not raise its keyboard for the field.
  const refocus = useRef<{ id: string; list: 'files' | 'queue'; at: number } | null>(null);
  const keyed = (x: HTMLElement) => x === document.activeElement && x.matches(':focus-visible');

  const text = value ?? own;
  const ready = text.trim().length > 0 || attachments.length > 0;
  const beside = stopStyle === 'beside';
  // In Send's place: while the agent works and there is nothing to send, the one button is Stop.
  const halts = !beside && running && !ready;
  // Send turns into Stop under the pointer, and Stop comes and goes beside it: one press, one answer.
  const press = usePress(halts ? 'stop' : running ? 'later' : 'send');
  // Enter has a guard of its own. The round key changes as the first letter is typed, and a quick "yes" and Enter must
  // still send. Once the agent starts, Enter is free again, so a follow-up can wait its turn.
  const enter = usePress(running);
  // An x that is pressed takes its file or message away, and the next one's x comes under the pointer.
  const unqueue = usePress(queued.map((item) => item.id).join('\n'));
  const unattach = usePress(
    attachments
      .filter((file) => !leaving.includes(file.id))
      .map((file) => file.id)
      .join('\n'),
  );

  // Stop and Send flow apart and back together like two drops. The filter that joins them is on only while they move.
  const gooId = `pb-goo-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [flow, setFlow] = useState({ running, moving: false });
  if (flow.running !== running) setFlow({ running, moving: beside && !still && !reducedMotion() });
  useEffect(() => {
    if (!flow.moving) return;
    const timer = window.setTimeout(() => setFlow((now) => ({ ...now, moving: false })), FLOW_MS);
    return () => window.clearTimeout(timer);
  }, [flow]);

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  useEffect(() => {
    const want = refocus.current;
    if (!want || (want.list === 'files' ? attachments : queued).some((item) => item.id === want.id)) return;
    refocus.current = null;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !root.current?.contains(focused)) return;
    const left = root.current?.querySelectorAll<HTMLElement>(
      want.list === 'files' ? '.pb-file .pb-x' : '.pb-queued .pb-x',
    );
    (left?.[Math.min(want.at, left.length - 1)] ?? field.current)?.focus({ preventScroll: true });
  });

  // Stop hides once the agent is done. If it held the focus, Send takes it.
  useEffect(() => {
    if (!running && document.activeElement === stopButton.current) sendButton.current?.focus({ preventScroll: true });
  }, [running]);

  const write = (next: string) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };

  const send = () => {
    // With nothing to send the button puts the caret in the box instead of doing nothing.
    if (!ready) {
      field.current?.focus();
      return;
    }
    const answer = onSend?.(text.trim());
    if (value === undefined) {
      setOwn('');
      // A send that fails gives its words back, unless new ones were typed.
      if (answer instanceof Promise) answer.catch(() => setOwn((now) => now || text));
    }
    field.current?.focus();
    return answer;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift and Enter makes a new line. Enter that picks a word (Japanese, Chinese) does neither.
    if (event.key !== 'Enter' || event.shiftKey || composing(event)) return;
    event.preventDefault();
    if (!event.repeat && ready) enter(null, send);
  };

  // A removed file closes up first and leaves the list after.
  const remove = (id: string, x: HTMLElement) => {
    if (leaving.includes(id)) return;
    if (keyed(x)) {
      refocus.current = { id, list: 'files', at: attachments.findIndex((file) => file.id === id) };
    }
    if (still || reducedMotion()) {
      onRemove?.(id);
      return;
    }
    setLeaving((ids) => [...ids, id]);
    timers.current.push(
      window.setTimeout(() => {
        onRemove?.(id);
        setLeaving((ids) => ids.filter((item) => item !== id));
      }, LEAVE_MS),
    );
  };

  // A click on the box's own surface, not on a button in it, goes to the text.
  const onBoxClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target as HTMLElement).closest('button, textarea, .pb-tools')) field.current?.focus();
  };

  return (
    <div ref={root} className="pb" data-still={still}>
      <div className="pb-fold" data-open={queued.length > 0}>
        <div className="pb-fold-in">
          <ul className="pb-queue">
            {queued.map((item) => (
              <li key={item.id} className="pb-queued">
                <span className="pb-queued-label">{words.next}</span>
                <span className="pb-queued-text">{item.text}</span>
                {onUnqueue && (
                  <button
                    type="button"
                    className="pb-x"
                    aria-label={`${words.unqueue}: ${item.text}`}
                    data-tip={words.unqueue}
                    onKeyDown={holdOnce}
                    onClick={(event) =>
                      unqueue(event, () => {
                        if (keyed(event.currentTarget)) {
                          refocus.current = { id: item.id, list: 'queue', at: queued.indexOf(item) };
                        }
                        onUnqueue(item.id);
                      })
                    }
                  >
                    <X />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="pb-box" onClick={onBoxClick}>
        <div className="pb-fold" data-open={attachments.length > 0}>
          <div className="pb-fold-in">
            <ul className="pb-files">
              {attachments.map((file) => (
                <li key={file.id} className="pb-file" data-leaving={leaving.includes(file.id)}>
                  <span className="pb-file-in">
                    <span className="pb-file-icon">{file.icon ?? <DocIcon />}</span>
                    <span className="pb-file-name">{file.name}</span>
                    {file.meta && <span className="pb-file-meta">{file.meta}</span>}
                    {onRemove && (
                      <button
                        type="button"
                        className="pb-x"
                        aria-label={`${words.remove}: ${file.name}`}
                        data-tip={words.remove}
                        onKeyDown={holdOnce}
                        onClick={(event) => unattach(event, () => remove(file.id, event.currentTarget))}
                      >
                        <X />
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* The box grows with the text. An unseen copy of the text sits in the same cell and gives the height. */}
        <div className="pb-field">
          <div className="pb-mirror" aria-hidden>
            {text}
            {'​'}
          </div>
          <textarea
            ref={field}
            className="pb-input"
            rows={1}
            value={text}
            placeholder={placeholder ?? words.placeholder}
            aria-label={words.message}
            onChange={(event) => write(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>

        <div className="pb-bar">
          {onAttach && (
            <button
              type="button"
              className="pb-round pb-attach"
              aria-label={words.attach}
              data-tip={words.attach}
              onClick={onAttach}
            >
              <Plus />
            </button>
          )}
          {tools && <span className="pb-tools">{tools}</span>}
          <span className="pb-space" />
          {/* The shortcut, once there is something to send. The button's own label already says it to a screen reader. */}
          <span className="pb-hint" data-on={ready} data-free={beside && !running} aria-hidden>
            {words.sendKey}
            <CornerDownLeft />
          </span>
          <span className="pb-duo" style={flow.moving ? { filter: `url(#${gooId})` } : undefined}>
            {beside && (
              <button
                ref={stopButton}
                type="button"
                className="pb-round pb-stop"
                data-on={running}
                aria-label={words.stop}
                data-tip={words.stop}
                aria-hidden={!running}
                tabIndex={running ? 0 : -1}
                onKeyDown={holdOnce}
                onClick={(event) => press(event, () => onStop?.())}
              >
                <i />
              </button>
            )}
            <button
              ref={sendButton}
              type="button"
              className="pb-round pb-send"
              data-ready={ready}
              data-kind={halts ? 'stop' : 'send'}
              aria-label={halts ? words.stop : running ? words.sendLater : words.send}
              data-tip={halts ? words.stop : running ? words.sendLater : words.send}
              onKeyDown={holdOnce}
              onClick={(event) => press(event, halts ? () => onStop?.() : send)}
            >
              <ArrowUp />
              <i />
            </button>
          </span>
          {beside && (
            // Joins shapes that touch: blur them, sharpen the edge again, then draw the crisp buttons back on top.
            <svg className="pb-defs" aria-hidden>
              <filter id={gooId} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
                <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
                <feColorMatrix
                  in="blur"
                  mode="matrix"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
                  result="goo"
                />
                <feComposite in="SourceGraphic" in2="goo" operator="atop" />
              </filter>
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
