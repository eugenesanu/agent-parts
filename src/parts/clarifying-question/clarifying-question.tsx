'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ArrowDown, ArrowUp, CornerDownLeft, Plus, Search, X } from 'lucide-react';

import { SearchNoneIcon } from '@/parts/kit/icons';
import { composing, holdOnce, usePress } from '@/parts/kit/ui';
import './clarifying-question.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Choice {
  id: string;
  title: string;
  /** The one detail that tells this choice from the other. */
  hint?: string;
  /** Two letters for the round mark. */
  initials?: string;
  /** Colour of the round mark. */
  tint?: string;
  /** A picture of it, 16 by 9, in place of the round mark. Once every choice has one, they stand side by side. */
  picture?: string;
  /** A short video of it, without sound. It plays over the picture while the choice is pointed at. */
  clip?: string;
}

export interface Picked {
  /** The choice's id, or "other" for a typed answer. */
  id: string;
  title: string;
}

export interface ClarifyingQuestionProps {
  question: string;
  /** Three rows at most are drawn: two choices when there is a third row, three without one. */
  choices: Choice[];
  /** Label of the third row, for example "Someone else". Leave out for no third row. */
  other?: string;
  /** Everything the third row can search. Without it the third row takes a typed answer. */
  options?: Choice[];
  otherPlaceholder?: string;
  /** Opens the third row with this text already typed. */
  defaultQuery?: string;
  picked: Picked | null;
  onPick: (picked: Picked) => void;
  /** Shows the question at once instead of typing it. */
  instant?: boolean;
  words?: Partial<typeof WORDS>;
  /** Holds the clips, for a question that is out of sight. */
  paused?: boolean;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  typed: 'Typed by you',
  search: 'Search people',
  type: 'Type a name',
  close: 'Close search',
  none: (typed: string) => `No one called “${typed}”`,
  clear: 'Clear search',
  move: 'move',
  pick: 'pick',
  esc: 'esc',
  back: 'back',
};

const TYPE_MS = 15;
/** How long the search panel takes to leave, in ms: its way out in the CSS. */
const DROP_LEAVE_MS = 150;
const MAX_RESULTS = 4;
const OTHER = 'other';

export function Typed({ text, instant, onDone }: { text: string; instant: boolean; onDone?: () => void }) {
  const [count, setCount] = useState(instant ? text.length : 0);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const reduced = reducedMotion();
    if (instant || reduced) {
      setCount(text.length);
      done.current?.();
      return;
    }
    let shown = 0;
    setCount(0);
    const timer = window.setInterval(() => {
      shown += 1;
      setCount(shown);
      if (shown >= text.length) {
        window.clearInterval(timer);
        done.current?.();
      }
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [text, instant]);

  // The untyped rest stays in the layout, unseen, so the line keeps its height and wrap from the first letter.
  return (
    <>
      <span className="cq-sr">{text}</span>
      <span aria-hidden>
        {text.slice(0, count)}
        {count < text.length && <span className="cq-caret" />}
        <span className="cq-untyped">{text.slice(count)}</span>
      </span>
    </>
  );
}

function Check() {
  return (
    <svg className="cq-check" viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="9" />
      <path d="M6.3 10.3l2.5 2.5 4.9-5.3" />
    </svg>
  );
}

function Mark({ choice }: { choice: Choice }) {
  return (
    <span className="cq-mark" style={{ '--cq-tint': choice.tint } as CSSProperties}>
      {choice.initials ?? initialsOf(choice.title)}
    </span>
  );
}

/** The picture over a choice's name, and its clip over the picture while it plays. The chat can show the picked one with it too. */
export function Preview({
  choice,
  playing,
  still = false,
  children,
}: {
  choice: Choice;
  playing: boolean;
  still?: boolean;
  /** A mark over the picture. */
  children?: ReactNode;
}) {
  const clip = useRef<HTMLVideoElement>(null);
  // How long the clip runs, in seconds, once its first frame is there. Until then the picture stays.
  const [length, setLength] = useState<number | null>(null);

  useEffect(() => {
    const video = clip.current;
    if (!video) return;
    if (playing) {
      video.currentTime = 0;
      // A browser that will not play it leaves the picture.
      video.play().catch(() => {});
    } else {
      video.pause();
      setLength(null);
    }
  }, [playing]);

  return (
    <span className="cq-preview" data-rolling={length !== null}>
      <span className="cq-frame">
        {/* eslint-disable-next-line @next/next/no-img-element -- the part runs in any React app. */}
        <img src={choice.picture} alt="" draggable={false} />
        {choice.clip && !still && (
          <video
            ref={clip}
            src={choice.clip}
            muted
            loop
            playsInline
            disablePictureInPicture
            preload="auto"
            tabIndex={-1}
            aria-hidden
            onPlaying={(event) => playing && setLength(event.currentTarget.duration)}
          />
        )}
        {length !== null && (
          <span className="cq-along" style={{ '--cq-length': `${length}s` } as CSSProperties} aria-hidden />
        )}
      </span>
      {children}
    </span>
  );
}

function Tick() {
  return (
    <span className="cq-tick" aria-hidden>
      <svg viewBox="0 0 12 12">
        <path d="M2.4 6.4l2.4 2.4 4.8-5.3" pathLength={1} />
      </svg>
    </span>
  );
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

/** Names that start with the typed letters come first, then names and details that hold them. */
function search(pool: Choice[], typed: string) {
  const query = typed.trim().toLowerCase();
  if (!query) return [];
  const starts: Choice[] = [];
  const holds: Choice[] = [];
  for (const item of pool) {
    const title = item.title.toLowerCase();
    if (title.split(/\s+/).some((word) => word.startsWith(query))) starts.push(item);
    else if (title.includes(query) || item.hint?.toLowerCase().includes(query)) holds.push(item);
  }
  return [...starts, ...holds].slice(0, MAX_RESULTS);
}

function Highlighted({ title, typed }: { title: string; typed: string }) {
  const query = typed.trim().toLowerCase();
  const at = query ? title.toLowerCase().indexOf(query) : -1;
  if (at < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <b>{title.slice(at, at + query.length)}</b>
      {title.slice(at + query.length)}
    </>
  );
}

export function ClarifyingQuestion({
  question,
  choices,
  other,
  options,
  otherPlaceholder,
  defaultQuery,
  picked,
  onPick,
  instant = false,
  words: ownWords,
  paused = false,
  still = false,
}: ClarifyingQuestionProps) {
  const words = { ...WORDS, ...ownWords };
  const [asked, setAsked] = useState(still || instant);
  const [typing, setTyping] = useState(defaultQuery !== undefined);
  const [text, setText] = useState(defaultQuery ?? '');
  const [active, setActive] = useState(0);
  // True while the arrow keys move the highlight: only then it gets a ring.
  const [byKeys, setByKeys] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Where the keyboard goes once a pick or a closed search has redrawn the rows: a row by its place, or the field.
  const refocus = useRef<number | 'input' | null>(null);
  const listId = useId();

  const shown = choices.slice(0, other ? 2 : 3);
  const pictured = shown.length > 0 && shown.every((choice) => choice.picture);
  // The choice under the pointer or the keyboard: its clip plays, from the start.
  const [pointed, setPointed] = useState<string | null>(null);
  // A touch screen has nothing to point with, so there every clip plays, unless motion is turned down.
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia('(hover: none)').matches && !reducedMotion()), []);
  const open = asked && !picked;
  const searching = typing && !picked;
  // The two choices stay on screen above the field, so the search leaves them out.
  const pool = options ? options.filter((item) => !shown.some((choice) => choice.id === item.id)) : [];
  const results = options ? search(pool, text) : [];
  const dropOpen = searching && Boolean(options) && text.trim().length > 0;
  // The panel stays in the page for its way out, still showing what it last held.
  const [dropShown, setDropShown] = useState(dropOpen);
  const held = useRef({ results, text, active, byKeys });
  if (dropOpen) held.current = { results, text, active, byKeys };
  const drop = dropOpen ? { results, text, active, byKeys } : held.current;
  // The pick shown in the third row: someone found by search, or a typed answer.
  const third: Choice | null =
    picked && !shown.some((choice) => choice.id === picked.id)
      ? (options?.find((item) => item.id === picked.id) ?? { id: OTHER, title: picked.title, hint: words.typed })
      : null;

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  // The rows stand for the choices until one is picked, and the third row turns into a field with its x in place of
  // the key: one press is one answer, and the second click of a double click does not close what the first opened.
  const press = usePress(`${asked} ${typing} ${picked?.id ?? ''}`);

  const choose = (choice: Picked) => {
    if (holdsFocus()) {
      const at = shown.findIndex((item) => item.id === choice.id);
      refocus.current = at < 0 ? shown.length : at;
    }
    setTyping(false);
    onPick({ id: choice.id, title: choice.title });
  };
  const back = () => {
    if (holdsFocus()) refocus.current = shown.length;
    setTyping(false);
    setText('');
    setActive(0);
    setByKeys(false);
  };

  // The number keys answer only while the keyboard is in the question, not from anywhere on the page.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    holdOnce(event);
    if (!open || typing || event.metaKey || event.ctrlKey || event.altKey) return;
    const index = Number(event.key) - 1;
    if (!Number.isInteger(index) || index < 0) return;
    const choice = shown[index];
    if (choice) {
      event.preventDefault();
      if (!event.repeat) press(null, () => choose(choice));
    } else if (other && index === shown.length) {
      event.preventDefault();
      setTyping(true);
    }
  };

  useEffect(() => {
    const want = refocus.current;
    refocus.current = null;
    if (want === null) return;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !root.current?.contains(focused)) return;
    const target =
      want === 'input' ? input.current : root.current?.querySelectorAll<HTMLElement>('.cq-item .cq-row')[want];
    target?.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (dropOpen) {
      setDropShown(true);
      return;
    }
    const timer = window.setTimeout(() => setDropShown(false), DROP_LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [dropOpen]);

  useEffect(() => {
    if (!searching) return;
    const onDown = (event: MouseEvent) => {
      // A press elsewhere closes the search and keeps what was typed in it, for when the row opens again.
      if (root.current && !root.current.contains(event.target as Node)) {
        setTyping(false);
        setActive(0);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [searching]);

  return (
    <div ref={root} className="cq" data-still={still} onKeyDown={onKeyDown}>
      <p className="cq-question">
        <Typed text={question} instant={still || instant} onDone={() => setAsked(true)} />
      </p>

      {asked && (
        <div className="cq-body">
          <ul
            className="cq-list"
            data-picked={Boolean(picked)}
            data-pictures={pictured}
            aria-label={question}
            style={{ '--cq-n': shown.length } as CSSProperties}
          >
            {shown.map((choice, index) => {
              const chosen = picked?.id === choice.id;
              return (
                <li
                  key={choice.id}
                  className="cq-item"
                  data-gone={Boolean(picked) && !chosen}
                  data-picture={pictured}
                  inert={Boolean(picked) && !chosen}
                  style={{ '--cq-i': index } as CSSProperties}
                >
                  <div className="cq-item-in">
                    <button
                      type="button"
                      className="cq-row"
                      tabIndex={picked ? -1 : 0}
                      aria-pressed={chosen}
                      onClick={(event) => {
                        if (!picked) press(event, () => choose(choice));
                      }}
                      onPointerEnter={(event) => event.pointerType !== 'touch' && setPointed(choice.id)}
                      onPointerLeave={() => setPointed(null)}
                      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setPointed(choice.id)}
                      onBlur={() => setPointed(null)}
                    >
                      {pictured ? (
                        <Preview
                          choice={choice}
                          playing={!picked && !paused && (touch || pointed === choice.id)}
                          still={still}
                        >
                          <Tick />
                        </Preview>
                      ) : (
                        <Mark choice={choice} />
                      )}
                      <span className="cq-words">
                        <span className="cq-title">{choice.title}</span>
                        {choice.hint && <span className="cq-hint">{choice.hint}</span>}
                      </span>
                      {chosen && !pictured ? <Check /> : <kbd className="cq-key">{index + 1}</kbd>}
                    </button>
                  </div>
                </li>
              );
            })}

            {other && (
              <li
                className="cq-item"
                data-gone={Boolean(picked) && !third}
                inert={Boolean(picked) && !third}
                style={{ '--cq-i': shown.length } as CSSProperties}
              >
                <div className="cq-item-in">
                  {searching ? (
                    <form
                      className="cq-row cq-row-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (options) {
                          const hit = results[active];
                          if (hit) press(null, () => choose(hit));
                          return;
                        }
                        const value = text.trim();
                        if (value) press(null, () => choose({ id: OTHER, title: value }));
                      }}
                    >
                      <span className="cq-mark cq-mark-plus">{options ? <Search /> : <Plus />}</span>
                      <input
                        ref={input}
                        className="cq-input"
                        autoFocus
                        value={text}
                        placeholder={otherPlaceholder ?? (options ? words.search : words.type)}
                        aria-label={other}
                        role={options ? 'combobox' : undefined}
                        aria-expanded={options ? dropOpen : undefined}
                        aria-controls={options ? listId : undefined}
                        aria-activedescendant={dropOpen && results[active] ? `${listId}-${active}` : undefined}
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(event) => {
                          setText(event.target.value);
                          setActive(0);
                          setByKeys(false);
                        }}
                        onKeyDown={(event) => {
                          // Enter, Escape and the arrows belong to a word still being put together, until it is done.
                          if (composing(event)) {
                            if (event.key === 'Enter') event.preventDefault();
                            return;
                          }
                          if (event.key === 'Escape') back();
                          if (event.key === 'ArrowDown') {
                            event.preventDefault();
                            setByKeys(true);
                            setActive((value) => (value + 1) % Math.max(results.length, 1));
                          }
                          if (event.key === 'ArrowUp') {
                            event.preventDefault();
                            setByKeys(true);
                            setActive(
                              (value) => (value - 1 + Math.max(results.length, 1)) % Math.max(results.length, 1),
                            );
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="cq-close"
                        aria-label={words.close}
                        data-tip={words.close}
                        onClick={(event) => press(event, back)}
                      >
                        <X />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="cq-row"
                      tabIndex={picked ? -1 : 0}
                      aria-pressed={Boolean(third)}
                      onClick={(event) => {
                        if (!picked) press(event, () => setTyping(true));
                      }}
                    >
                      {third ? (
                        <Mark choice={third} />
                      ) : (
                        <span className="cq-mark cq-mark-plus">{options ? <Search /> : <Plus />}</span>
                      )}
                      <span className="cq-words">
                        <span className="cq-title">{third ? third.title : other}</span>
                        {third?.hint && <span className="cq-hint">{third.hint}</span>}
                      </span>
                      {third ? <Check /> : <kbd className="cq-key">{shown.length + 1}</kbd>}
                    </button>
                  )}
                </div>
              </li>
            )}
          </ul>

          {(dropOpen || dropShown) && (
            <div className="cq-drop" data-open={dropOpen}>
              {drop.results.length > 0 ? (
                <ul id={listId} className="cq-results" role="listbox" aria-label={other}>
                  {drop.results.map((item, index) => (
                    <li
                      key={item.id}
                      id={`${listId}-${index}`}
                      className="cq-opt"
                      role="option"
                      aria-selected={index === drop.active}
                      data-keys={drop.byKeys && index === drop.active}
                      onMouseEnter={() => {
                        setActive(index);
                        setByKeys(false);
                      }}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={(event) => press(event, () => choose(item))}
                    >
                      <Mark choice={item} />
                      <span className="cq-opt-title">
                        <Highlighted title={item.title} typed={drop.text} />
                      </span>
                      {item.hint && <span className="cq-opt-hint">{item.hint}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="cq-empty" role="status">
                  <span className="cq-empty-icon">
                    <SearchNoneIcon />
                  </span>
                  <p className="cq-empty-title">{words.none(drop.text.trim())}</p>
                  <button
                    type="button"
                    className="cq-empty-link"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      if (event.currentTarget === document.activeElement) refocus.current = 'input';
                      setText('');
                      setActive(0);
                    }}
                  >
                    {words.clear}
                  </button>
                </div>
              )}
              {drop.results.length > 0 && (
                <div className="cq-drop-foot" aria-hidden>
                  <span>
                    <kbd>
                      <ArrowUp />
                    </kbd>
                    <kbd>
                      <ArrowDown />
                    </kbd>
                    {words.move}
                  </span>
                  <span>
                    <kbd>
                      <CornerDownLeft />
                    </kbd>
                    {words.pick}
                  </span>
                  <span>
                    <kbd>{words.esc}</kbd>
                    {words.back}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface QuestionDockProps {
  /** The question that waits for an answer. Null when there is none: its room folds away and the box stands alone. */
  ask: Pick<ClarifyingQuestionProps, 'question' | 'choices' | 'words'> | null;
  /** The picked choice, while it shows its check. Set `ask` to null a moment later, when the agent goes on. */
  picked: Picked | null;
  onPick: (picked: Picked) => void;
  /**
   * Your prompt box. While a question waits, what is sent from it is the answer: set `ask` to null as it goes into the
   * chat, and put the question there above it. When the answer does not settle it, ask again in the chat.
   */
  children: ReactNode;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

/**
 * The question on top of the prompt box, in one surface with it. It stays in view while the chat scrolls, and the box
 * takes any answer that is not among the choices, so there is no third row.
 */
export function QuestionDock({ ask, picked, onPick, children, still = false }: QuestionDockProps) {
  const room = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // The last question stays drawn while its room folds away.
  const last = useRef({ ask, picked });
  if (ask) last.current = { ask, picked };
  const shown = ask ? { ask, picked } : last.current;
  const open = Boolean(ask);

  // Answered from the keyboard, the question takes its rows away: the box takes the focus. After a tap it does not, so
  // a phone does not raise its keyboard.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (open || !room.current?.contains(focused) || !focused?.matches(':focus-visible')) return;
    box.current?.querySelector<HTMLElement>('textarea, input')?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div className="cq-dock" data-still={still}>
      <span className="cq-sr" role="status">
        {ask?.question}
      </span>
      <div ref={room} className="cq-room" data-open={open} inert={!open}>
        <div className="cq-room-in">
          {shown.ask && (
            <ClarifyingQuestion
              key={shown.ask.question}
              {...shown.ask}
              picked={shown.picked}
              onPick={onPick}
              instant
              paused={!open}
              still={still}
            />
          )}
        </div>
      </div>
      <div ref={box}>{children}</div>
    </div>
  );
}
