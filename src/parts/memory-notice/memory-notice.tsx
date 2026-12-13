'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { ChevronDown, Undo2 } from 'lucide-react';

import { composing, holdOnce, usePress } from '@/parts/kit/ui';

import './memory-notice.css';

export type MemoryNoticeState = 'saved' | 'edited' | 'forgotten' | 'restored' | 'gone';

export interface MemoryNoticeProps {
  /** What was kept about the person, in plain words, for example "Dana is vegetarian". */
  fact: string;
  /** Where and when it was kept, as the app words it, for example "From this chat, just now". */
  source?: string;
  /** "forgotten" while Undo is open; "gone" once the window has run out and the line has folded away. */
  state: MemoryNoticeState;
  /** How long Undo stays after Forget, in seconds. */
  seconds?: number;
  /** Called with the new words. Keep them and set the state to "edited". */
  onSave?: (fact: string) => void;
  /** Drop the fact, keeping it aside for Undo, and set the state to "forgotten". */
  onForget?: () => void;
  /** Put the fact back exactly as it was, and set the state to "restored". */
  onUndo?: () => void;
  /** The Undo window ran out: drop the fact for good and set the state to "gone". */
  onExpire?: () => void;
  /** Whether the card starts open, and in the middle of an edit, for a picture. */
  defaultOpen?: boolean;
  defaultEditing?: boolean;
  defaultDraft?: string;
  /** Draws one moment with no motion and no clock, for a picture or a docs page. */
  still?: boolean;
  /** Seconds of Undo left in a still picture. */
  stillAt?: number;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  saved: 'Saved to memory',
  edited: 'Updated memory',
  restored: 'Back in memory',
  forgotten: 'Forgotten',
  card: 'What is remembered',
  edit: 'Edit',
  forget: 'Forget',
  cancel: 'Cancel',
  save: 'Save',
  field: 'Edit what is remembered',
  empty: 'Write something first',
  undo: 'Undo',
  /** Read once by screen readers on each change. The time left is never read out after the first time. */
  saidSaved: (fact: string) => `Saved to memory: ${fact}`,
  saidEdited: (fact: string) => `Memory updated: ${fact}`,
  saidForgotten: (seconds: number) => `Forgotten. Undo available for ${seconds} seconds`,
  saidRestored: (fact: string) => `Restored: ${fact}`,
};

/** A mouse resting this long on the notice opens its card; away from both this long, a card it opened closes. */
const HOVER_OPEN_MS = 400;
const HOVER_CLOSE_MS = 300;
/** The card's way out, like the house menu: it stays in the page that long, still showing what it held. */
const LEAVE_MS = 150;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A bookmark in the kit's filled style. Emptied, its inside is cut out and only the rim is left. */
function MemoryMark({ empty = false }: { empty?: boolean }) {
  const outer =
    'M7.5 2.75H16.5A2.75 2.75 0 0 1 19.25 5.5V20.05A1 1 0 0 1 17.69 20.88L12 17.05L6.31 20.88A1 1 0 0 1 4.75 20.05V5.5A2.75 2.75 0 0 1 7.5 2.75Z';
  const inner = 'M7.5 4.5H16.5A1 1 0 0 1 17.5 5.5V18.15L12 14.95L6.5 18.15V5.5A1 1 0 0 1 7.5 4.5Z';
  return (
    <svg className="mn-mark" data-empty={empty} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d={empty ? `${outer}${inner}` : outer} />
    </svg>
  );
}

type Opened = 'press' | 'hover' | null;
type Landing = 'first' | 'field' | 'edit' | 'notice' | 'undo' | 'status';

export function MemoryNotice({
  fact,
  source,
  state,
  seconds = 8,
  onSave,
  onForget,
  onUndo,
  onExpire,
  defaultOpen = false,
  defaultEditing = false,
  defaultDraft,
  still = false,
  stillAt,
  words: ownWords,
}: MemoryNoticeProps) {
  const words = { ...WORDS, ...ownWords };
  const kept = state === 'saved' || state === 'edited' || state === 'restored';
  const label = state === 'edited' ? words.edited : state === 'restored' ? words.restored : words.saved;

  // A card a press opened stays until a press elsewhere or Escape; one a resting mouse opened goes when it leaves.
  const [opened, setOpened] = useState<Opened>(kept && defaultOpen ? 'press' : null);
  if (!kept && opened) setOpened(null);
  const [shown, setShown] = useState(opened !== null);
  if (opened && !shown) setShown(true);
  const [editing, setEditing] = useState(kept && defaultOpen && defaultEditing);
  if (!opened && editing) setEditing(false);
  const [draft, setDraft] = useState(defaultDraft ?? fact);
  const [missing, setMissing] = useState(false);
  // Words the person has changed are only dropped by Cancel or Escape: no press beside the card may lose them.
  const changed = editing && draft !== fact;
  // Edit turns into Cancel and Forget into Save under the same finger, and Undo takes the keyboard from Forget.
  const press = usePress(`${kept}|${editing}`);
  // The notice comes back where Undo stood, so the second click of a double click on Undo must not open the card, and
  // one on the notice must not open it and shut it again.
  const toggle = usePress(state);

  // One line for screen readers: each change once, and the notice itself once it has settled in.
  const sayFor = (now: MemoryNoticeState, text: string) =>
    now === 'saved'
      ? words.saidSaved(text)
      : now === 'edited'
        ? words.saidEdited(text)
        : now === 'forgotten'
          ? words.saidForgotten(seconds)
          : now === 'restored'
            ? words.saidRestored(text)
            : '';
  const change = `${state}|${fact}`;
  const [lastChange, setLastChange] = useState(change);
  const [said, setSaid] = useState('');
  // Each Forget opens a new Undo window, so its line starts full again.
  const [round, setRound] = useState(0);
  if (change !== lastChange) {
    setLastChange(change);
    setSaid(sayFor(state, fact));
    if (state === 'forgotten' && !lastChange.startsWith('forgotten|')) setRound(round + 1);
  }
  const firstSaid = useRef(sayFor(state, fact));
  useEffect(() => {
    if (still) return;
    // A live line only speaks of a change after it is in the page, so the first words wait a moment.
    const timer = window.setTimeout(() => setSaid((now) => now || firstSaid.current), 120);
    return () => window.clearTimeout(timer);
  }, [still]);

  const cardId = useId();
  const root = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const landing = useRef<Landing | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  useEffect(() => {
    if (opened || !shown) return;
    const timer = window.setTimeout(() => setShown(false), still || reducedMotion() ? 0 : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [opened, shown, still]);

  // Focus goes where the next thing to do is, before the browser can drop it from a key that has gone.
  useLayoutEffect(() => {
    let land = landing.current;
    landing.current = null;
    // The line folds away: a keyboard still in it lands on the words that say what happened.
    if (!land && state === 'gone' && holdsFocus() && document.activeElement !== status.current) land = 'status';
    if (!land) return;
    if (land === 'field') {
      const box = field.current;
      box?.focus({ preventScroll: true });
      box?.setSelectionRange(box.value.length, box.value.length);
      return;
    }
    const target =
      land === 'first' || land === 'edit'
        ? card.current?.querySelector<HTMLElement>('.mn-key')
        : land === 'notice'
          ? notice.current
          : land === 'undo'
            ? undo.current
            : status.current;
    target?.focus({ preventScroll: true });
  });

  const close = (refocus: boolean) => {
    window.clearTimeout(hoverTimer.current);
    if (refocus) landing.current = 'notice';
    setOpened(null);
  };

  // A press anywhere else closes the card, unless it holds changed words. Escape steps back out of an edit first.
  useEffect(() => {
    if (!opened) return;
    const onDown = (event: globalThis.PointerEvent) => {
      const target = event.target as Node;
      if (changed || card.current?.contains(target) || notice.current?.contains(target)) return;
      if (card.current?.contains(document.activeElement)) landing.current = 'notice';
      window.clearTimeout(hoverTimer.current);
      setOpened(null);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (editing) {
        landing.current = 'edit';
        setEditing(false);
        setMissing(false);
        return;
      }
      if (root.current?.contains(document.activeElement)) landing.current = 'notice';
      window.clearTimeout(hoverTimer.current);
      setOpened(null);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [opened, editing, changed]);

  const onNoticeClick = (event: MouseEvent<HTMLButtonElement>) => {
    window.clearTimeout(hoverTimer.current);
    toggle(event, () => {
      if (changed) {
        field.current?.focus({ preventScroll: true });
        return;
      }
      // A card a resting mouse opened is pinned by the press, not closed by it.
      if (opened === 'hover') {
        setOpened('press');
        return;
      }
      if (opened === 'press') {
        close(false);
        return;
      }
      setMissing(false);
      setOpened('press');
      // From the keyboard, the keyboard goes into the card; a click leaves focus be.
      if (event.detail === 0 && document.activeElement === event.currentTarget) landing.current = 'first';
    });
  };

  const restCloses = () => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setOpened((now) => (now === 'hover' ? null : now)), HOVER_CLOSE_MS);
  };
  const onNoticeEnter = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse' || still) return;
    window.clearTimeout(hoverTimer.current);
    if (opened) return;
    hoverTimer.current = window.setTimeout(() => {
      setMissing(false);
      setOpened((now) => now ?? 'hover');
    }, HOVER_OPEN_MS);
  };
  const onLeave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse') return;
    if (opened === 'hover') restCloses();
    else if (!opened) window.clearTimeout(hoverTimer.current);
  };
  const onCardEnter = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') window.clearTimeout(hoverTimer.current);
  };

  const startEdit = () => {
    setDraft(fact);
    setMissing(false);
    setOpened('press');
    setEditing(true);
    landing.current = 'field';
  };
  const cancelEdit = () => {
    if (holdsFocus()) landing.current = 'edit';
    setEditing(false);
    setMissing(false);
  };
  const save = () => {
    const next = draft.trim().replace(/\s+/g, ' ');
    if (!next) {
      setMissing(true);
      landing.current = 'field';
      return;
    }
    close(holdsFocus());
    if (next !== fact) onSave?.(next);
  };
  const forget = () => {
    if (holdsFocus()) landing.current = 'undo';
    window.clearTimeout(hoverTimer.current);
    setOpened(null);
    onForget?.();
  };
  const restore = () => {
    if (document.activeElement === undo.current) landing.current = 'notice';
    onUndo?.();
  };

  const onFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !composing(event)) {
      event.preventDefault();
      if (!event.repeat) press(null, save);
    }
  };

  // The arrow keys walk the two keys, round and round; Home and End go to either end.
  const onKeysKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('.mn-key'));
    const at = keys.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[event.key];
    if (step) {
      event.preventDefault();
      keys[(at + step + keys.length) % keys.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      keys[event.key === 'Home' ? 0 : keys.length - 1]?.focus();
    }
  };

  // A keyboard that tabs out of the card closes it; one that tabs into a card a mouse opened pins it.
  const onCardBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!changed && next && !card.current?.contains(next) && next !== notice.current) close(false);
  };
  const onCardFocus = () => {
    if (opened === 'hover') setOpened('press');
  };

  const onDrained = (event: AnimationEvent<HTMLSpanElement>) => {
    if (event.animationName === 'mn-drain') onExpire?.();
  };

  const open = opened !== null;
  const phase = kept ? 'kept' : state;

  return (
    <div ref={root} className="mn" data-state={state} data-still={still} onKeyDown={holdOnce}>
      <div className="mn-fold" data-open={state !== 'gone'} data-arrive={!still}>
        <div className="mn-fold-in" inert={state === 'gone'}>
          <div className="mn-row" data-phase={phase}>
            {state === 'forgotten' || state === 'gone' ? (
              <>
                <span className="mn-lead">
                  <MemoryMark empty />
                  <span key="forgotten" className="mn-words">
                    <span className="mn-label">{words.forgotten}</span>
                  </span>
                </span>
                <button ref={undo} type="button" className="mn-undo" onClick={(event) => press(event, restore)}>
                  <Undo2 aria-hidden />
                  {words.undo}
                </button>
                {/* The time left: a line that drains, paused while a pointer or the keyboard rests on the row. */}
                <span className="mn-left" aria-hidden>
                  <span
                    key={round}
                    className="mn-left-fill"
                    style={
                      {
                        '--mn-window': `${seconds}s`,
                        ...(still ? { transform: `scaleX(${Math.min(1, (stillAt ?? seconds) / seconds)})` } : {}),
                      } as CSSProperties
                    }
                    onAnimationEnd={onDrained}
                  />
                </span>
              </>
            ) : (
              <button
                ref={notice}
                type="button"
                className="mn-notice"
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-controls={shown ? cardId : undefined}
                onClick={onNoticeClick}
                onPointerEnter={onNoticeEnter}
                onPointerLeave={onLeave}
              >
                <MemoryMark />
                <span key={`${state}|${fact}`} className="mn-words">
                  <span className="mn-label">
                    {label}
                    <span aria-hidden> · </span>
                  </span>
                  <span className="mn-fact">{fact}</span>
                </span>
                <ChevronDown className="mn-chevron" aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>

      {shown && kept && (
        <div
          ref={card}
          id={cardId}
          className="mn-card"
          role="dialog"
          aria-label={words.card}
          data-open={open}
          inert={!open}
          onPointerEnter={onCardEnter}
          onPointerLeave={onLeave}
          onBlur={onCardBlur}
          onFocus={onCardFocus}
        >
          {/* The fact turns into a field where it stands: the same words at the same place, a box drawn round them. */}
          <div className="mn-box" data-editing={editing}>
            <div className="mn-text" aria-hidden={editing}>
              {editing ? `${draft} ` : fact}
            </div>
            {editing && (
              <textarea
                ref={field}
                className="mn-field"
                value={draft}
                rows={1}
                aria-label={words.field}
                aria-invalid={missing || undefined}
                onChange={(event) => {
                  setDraft(event.target.value.replace(/\n/g, ' '));
                  if (missing) setMissing(false);
                }}
                onKeyDown={onFieldKey}
              />
            )}
          </div>
          <div className="mn-from" data-missing={missing}>
            <span key={missing ? 'missing' : 'from'} className="mn-swap" role={missing ? 'alert' : undefined}>
              {missing ? words.empty : source}
            </span>
          </div>
          {/*
            The same two keys turn into the edit's two, so nothing in the card moves. The second press of a double click
            on Edit leaves the caret in the field.
          */}
          <div
            className="mn-keys"
            onKeyDown={onKeysKey}
            onMouseDown={(event) => event.detail > 1 && event.preventDefault()}
          >
            <button
              type="button"
              className="mn-key"
              onClick={(event) => press(event, editing ? cancelEdit : startEdit)}
            >
              <span key={editing ? 'cancel' : 'edit'} className="mn-swap">
                {editing ? words.cancel : words.edit}
              </span>
            </button>
            <button
              type="button"
              className="mn-key"
              data-main={editing}
              onClick={(event) => press(event, editing ? save : forget)}
            >
              <span key={editing ? 'save' : 'forget'} className="mn-swap">
                {editing ? words.save : words.forget}
              </span>
            </button>
          </div>
        </div>
      )}

      <span ref={status} className="mn-sr" role="status" tabIndex={-1}>
        {said}
      </span>
    </div>
  );
}
