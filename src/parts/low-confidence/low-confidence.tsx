'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Check, Pencil, X } from 'lucide-react';

import { composing, Finished, holdOnce, usePress } from '@/parts/kit/ui';

import './low-confidence.css';

export interface Field {
  id: string;
  label: string;
  /** What the agent read. With `doubt`, this is its best guess. */
  value: string;
  /** Set it when the agent is not sure of this field. */
  doubt?: {
    /** Why it is not sure, in a few words: "The month is smudged in the scan". */
    why: string;
    /** The other way it could be read. */
    other?: string;
  };
}

export interface LowConfidenceProps {
  title: string;
  /** Where the fields were read from: "Read from invoice-0412.pdf". */
  source?: string;
  fields: Field[];
  /** What the person settled on, by field id. Leave out to let the part keep it. */
  answers?: Record<string, string>;
  /** Called with the chosen value, or with null when a settled field is opened again. */
  onAnswer?: (id: string, value: string | null) => void;
  /**
   * Called with every field's final value once nothing is left to check. Return the request and Save takes no second
   * press until it has settled.
   */
  onSave?: (values: Record<string, string>) => void | Promise<unknown>;
  saved?: boolean;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  left: (count: number) => `${count} to check`,
  clear: 'All checked',
  /** The row the card folds into once saved. */
  saved: (title: string) => `${title} saved`,
  save: 'Save',
  type: 'Type it',
  confirm: 'Use this',
  cancel: 'Back to the choices',
  change: 'Change',
};

const LETTER = /[A-Za-zÀ-ÿ]/;

/**
 * Where one reading differs from the other: what they share before, the part in doubt, what they share after.
 * Among digits only the digits that differ are in doubt. Inside a word the whole word is ("Mar", not "r").
 * With no second reading the whole value is in doubt.
 */
function doubtIn(value: string, other?: string) {
  if (!other || other === value) return { before: '', part: value, after: '' };
  const shortest = Math.min(value.length, other.length);
  let start = 0;
  while (start < shortest && value[start] === other[start]) start += 1;
  let shared = 0;
  while (shared < shortest - start && value[value.length - 1 - shared] === other[other.length - 1 - shared])
    shared += 1;
  let stop = value.length - shared;
  if (LETTER.test(value.slice(start, stop))) {
    while (start > 0 && LETTER.test(value[start - 1]!)) start -= 1;
    while (stop < value.length && LETTER.test(value[stop]!)) stop += 1;
  }
  return { before: value.slice(0, start), part: value.slice(start, stop), after: value.slice(stop) };
}

/** Swaps one piece of text for the next, and eases its box to the new width. */
function Swap({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [now.turn]);

  return (
    <span className="lc-swap" style={wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="lc-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} ref={node} className="lc-swap-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

/** One field. It keeps its height from the first press to the save, so the next field stays where it was. */
function Row({
  field,
  mine,
  typing,
  draft,
  nag,
  saved,
  words,
  onDraft,
  onEdit,
  onStop,
  onAnswer,
}: {
  field: Field;
  /** What the person settled on. */
  mine?: string | undefined;
  typing: boolean;
  draft: string;
  nag: boolean;
  saved: boolean;
  words: typeof WORDS;
  onDraft: (value: string) => void;
  onEdit: () => void;
  onStop: () => void;
  onAnswer: (value: string | null) => void;
}) {
  const { doubt } = field;
  const open = Boolean(doubt) && mine === undefined;
  const mode = typing ? 'edit' : open ? 'keys' : 'value';
  // A settled value stays drawn while it fades, after its field is opened again.
  const [last, setLast] = useState(mine);
  if (mine !== undefined && mine !== last) setLast(mine);
  // The keys and the value they settle on share one place, so a second press must not land on what came in.
  const press = usePress(mode);
  const submit = () => {
    const value = draft.trim();
    if (value) press(null, () => onAnswer(value));
  };

  return (
    <div className="lc-row" data-id={field.id} data-doubt={doubt ? (open ? 'open' : 'settled') : 'none'} data-nag={nag}>
      <div className="lc-label">{field.label}</div>
      <div className="lc-main">
        {doubt ? (
          <div className="lc-cell" data-mode={mode}>
            {/* Settled: the value, with a check. Until it is saved, a click opens the choices again, so a slip is not final. */}
            <button
              type="button"
              className="lc-value lc-value-btn"
              inert={mode !== 'value'}
              disabled={saved}
              aria-label={saved ? `${field.label}: ${mine ?? ''}` : `${field.label}: ${mine ?? ''}. ${words.change}`}
              onClick={(event) => press(event, () => onAnswer(null))}
            >
              <span className="lc-value-text">{mine ?? last ?? field.value}</span>
              <svg className="lc-check" viewBox="0 0 12 12" aria-hidden>
                <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
              </svg>
            </button>

            {/* Open: both readings as keys of the same weight, and a way to type a third.
                Only the part where the two differ is lit, so the eye does not have to compare them. */}
            <div className="lc-keys kit-finished-until" inert={mode !== 'keys'}>
              <div className="lc-readings">
                {[field.value, doubt.other].map((option, index) => {
                  if (!option) return null;
                  const { before, part, after } = doubtIn(option, index === 0 ? doubt.other : field.value);
                  return (
                    <button
                      key={index}
                      type="button"
                      className="lc-key"
                      data-reading={option}
                      onClick={(event) => press(event, () => onAnswer(option))}
                    >
                      {before}
                      <mark className="lc-part">{part}</mark>
                      {after}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="lc-key lc-key-icon"
                aria-label={`${words.type}: ${field.label}`}
                data-tip={words.type}
                onClick={(event) => press(event, onEdit)}
              >
                <Pencil />
              </button>
            </div>

            <form
              className="lc-edit kit-finished-until"
              inert={mode !== 'edit'}
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <input
                className="lc-input"
                value={draft}
                aria-label={field.label}
                onChange={(event) => onDraft(event.target.value)}
                onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                  // Enter and Escape belong to a word still being put together, until it is done.
                  if (composing(event)) return;
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    if (!event.repeat) submit();
                  }
                  if (event.key !== 'Escape') return;
                  event.stopPropagation();
                  onStop();
                }}
              />
              <button type="submit" className="lc-mini" aria-label={words.confirm} data-tip={words.confirm}>
                <Check />
              </button>
              <button
                type="button"
                className="lc-mini"
                aria-label={words.cancel}
                data-tip={words.cancel}
                onClick={(event) => press(event, onStop)}
              >
                <X />
              </button>
            </form>
          </div>
        ) : (
          <div className="lc-cell">
            <div className="lc-value">
              <span className="lc-value-text">{field.value}</span>
            </div>
          </div>
        )}

        {/* Settled, the reason goes quiet and stays until the card is saved. */}
        {doubt && <div className="lc-why kit-finished-until">{doubt.why}</div>}
      </div>
    </div>
  );
}

export function LowConfidence({
  title,
  source,
  fields,
  answers,
  onAnswer,
  onSave,
  saved = false,
  words: ownWords,
  still = false,
}: LowConfidenceProps) {
  const words = { ...WORDS, ...ownWords };
  const [own, setOwn] = useState<Record<string, string>>({});
  // Every field being typed in, and what was typed in each, so opening one does not close another or lose its words.
  const [editing, setEditing] = useState<ReadonlySet<string>>(() => new Set());
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [nagging, setNagging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // Where the keyboard goes after a change: the same row, on whatever took the pressed button's place.
  const refocus = useRef<{ id: string; on: 'value' | 'key' | 'input' } | null>(null);
  const nagTimer = useRef<number | undefined>(undefined);

  const settled = answers ?? own;
  const left = fields.filter((field) => field.doubt && settled[field.id] === undefined).length;
  const clear = left === 0;
  // A field the app settles while it is being typed in closes its editor, so opening it again shows the choices.
  if ([...editing].some((id) => settled[id] !== undefined))
    setEditing(new Set([...editing].filter((id) => settled[id] === undefined)));

  useEffect(() => () => window.clearTimeout(nagTimer.current), []);

  const focusOn = (want: { id: string; on: 'value' | 'key' | 'input' }) => {
    const row = root.current?.querySelector(`[data-id="${CSS.escape(want.id)}"]`);
    const target = row?.querySelector<HTMLElement>(
      want.on === 'value' ? '.lc-value-btn' : want.on === 'input' ? '.lc-input' : '.lc-key',
    );
    target?.focus({ preventScroll: true });
    if (!(want.on === 'input' && target instanceof HTMLInputElement)) return;
    // The agent's reading is there to be typed over. What the person typed before is there to go on with.
    const field = fields.find((each) => each.id === want.id);
    if (target.value === field?.value) target.select();
    else target.setSelectionRange(target.value.length, target.value.length);
  };

  useEffect(() => {
    const want = refocus.current;
    refocus.current = null;
    if (want) focusOn(want);
  });

  const editOff = (id: string) =>
    setEditing((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });

  const answer = (id: string, value: string | null, focus: 'value' | 'key') => {
    if (root.current?.contains(document.activeElement)) refocus.current = { id, on: focus };
    if (answers === undefined) {
      setOwn((current) => {
        const next = { ...current };
        if (value === null) delete next[id];
        else next[id] = value;
        return next;
      });
    }
    editOff(id);
    onAnswer?.(id, value);
  };

  const startEdit = (field: Field) => {
    setDrafts((current) => (field.id in current ? current : { ...current, [field.id]: field.value }));
    setEditing((current) => new Set(current).add(field.id));
    refocus.current = { id: field.id, on: 'input' };
  };

  const stopEdit = (id: string) => {
    editOff(id);
    refocus.current = { id, on: 'key' };
  };

  const press = usePress(clear);
  const save = (event: MouseEvent) => {
    // With something left to check, Save points at it instead of doing nothing.
    if (!clear) {
      const first = fields.find((field) => field.doubt && settled[field.id] === undefined);
      // Focused here and now: a second early press changes no state, so no render would come to do it.
      if (first) focusOn({ id: first.id, on: editing.has(first.id) ? 'input' : 'key' });
      setNagging(true);
      window.clearTimeout(nagTimer.current);
      nagTimer.current = window.setTimeout(() => setNagging(false), 700);
      return;
    }
    press(event, () =>
      onSave?.(Object.fromEntries(fields.map((field) => [field.id, settled[field.id] ?? field.value]))),
    );
  };

  return (
    <div ref={root} className="lc" data-still={still} onKeyDown={holdOnce}>
      {/* Saved, the card is one row. A press opens the fields as they were saved. */}
      <Finished done={saved} words={words.saved(title)}>
        <div className="lc-head">
          <div className="lc-title">{title}</div>
          <span className="lc-pill" data-tone={clear ? 'done' : 'wait'} role="status">
            <Swap value={clear ? words.clear : words.left(left)} />
          </span>
        </div>
        {source && <div className="lc-source">{source}</div>}

        <div className="lc-rows">
          {fields.map((field) => {
            const open = Boolean(field.doubt) && settled[field.id] === undefined;
            return (
              <Row
                key={field.id}
                field={field}
                mine={settled[field.id]}
                typing={open && editing.has(field.id)}
                draft={drafts[field.id] ?? field.value}
                nag={open && nagging}
                saved={saved}
                words={words}
                onDraft={(value) => setDrafts((current) => ({ ...current, [field.id]: value }))}
                onEdit={() => startEdit(field)}
                onStop={() => stopEdit(field.id)}
                onAnswer={(value) => answer(field.id, value, value === null ? 'key' : 'value')}
              />
            );
          })}
        </div>

        <div className="lc-foot kit-finished-until">
          <button type="button" className="lc-save" data-ready={clear} onClick={save}>
            {words.save}
          </button>
        </div>
      </Finished>

      <span className="kit-sr" role="status">
        {saved ? words.saved(title) : ''}
      </span>
    </div>
  );
}
