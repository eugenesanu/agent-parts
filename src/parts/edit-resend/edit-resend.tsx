'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Pencil } from 'lucide-react';

import { composing, holdOnce, PRESS_AGAIN, usePress } from '@/parts/kit/ui';

import './edit-resend.css';

export type EditResendState = 'thread' | 'editing' | 'answering' | 'versions' | 'older';

export interface EditResendVersion {
  /** What the person asked in this version. */
  message: string;
  /** The answer this version got. Leave it out until its first words arrive. */
  answer?: ReactNode;
}

export interface EditResendProps {
  /** Every send of the message, oldest first, each with the answer it got. */
  versions: EditResendVersion[];
  /** Which version is shown, counted from 1. Leave out to let the part keep it: a new version is then shown at once. */
  version?: number;
  onVersion?: (version: number) => void;
  /** Called with the edited message. Add it as a new version at the end and show it; the earlier ones stay. */
  onSend?: (message: string) => void;
  /** Give it to do the copying yourself. */
  onCopy?: (message: string) => void;
  /** The newest answer is still arriving. */
  answering?: boolean;
  /** Whether the message starts open for editing, and what the box holds, for a picture. */
  defaultEditing?: boolean;
  defaultDraft?: string;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  label: 'Your message',
  edit: 'Edit',
  copy: 'Copy',
  copied: 'Copied',
  field: 'Edit your message',
  cancel: 'Cancel',
  send: 'Send',
  empty: 'Write something first',
  versions: 'Versions',
  earlier: 'Earlier version',
  later: 'Later version',
  first: 'No earlier version',
  last: 'No later version',
  of: 'of',
  /** The counter between the chevrons: "2 of 3". */
  counter: (version: ReactNode, versions: ReactNode, of: string): ReactNode => (
    <>
      {version} {of} {versions}
    </>
  ),
  /** Read once by screen readers each time the version changes, and the name of the switch. */
  said: (version: number, versions: number) => `Version ${version} of ${versions}`,
};

/** How long the check stands in for the copy icon, in ms. */
const COPIED_MS = 1500;
/** How long the replaced answer takes to leave, in ms: its words fade, then its room closes. */
const LEAVE_MS = 470;

/** Copies with the Clipboard API, and the old way where that is not allowed. Says whether it worked. */
function copyText(text: string): Promise<boolean> {
  const oldWay = () => {
    const focused = document.activeElement;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      document.body.removeChild(area);
      if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    }
  };
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(oldWay);
  }
  return Promise.resolve(oldWay());
}

/** A number that changes: only it moves, in from below going up and from above going down. The first draw stays put. */
function Roll({ value }: { value: number }) {
  const [roll, setRoll] = useState({ value, gone: null as number | null, way: 1, turn: 0 });
  if (roll.value !== value) {
    setRoll({ value, gone: roll.value, way: value > roll.value ? 1 : -1, turn: roll.turn + 1 });
  }
  return (
    <span className="er-roll" style={{ '--er-way': roll.way } as CSSProperties}>
      {roll.gone !== null && (
        <span
          key={`gone-${roll.turn}`}
          className="er-roll-gone"
          onAnimationEnd={() => setRoll((now) => ({ ...now, gone: null }))}
        >
          {roll.gone}
        </span>
      )}
      <span key={roll.turn} className={roll.turn > 0 ? 'er-roll-now' : undefined}>
        {value}
      </span>
    </span>
  );
}

export function EditResend({
  versions,
  version,
  onVersion,
  onSend,
  onCopy,
  answering = false,
  defaultEditing = false,
  defaultDraft,
  still = false,
  words: ownWords,
}: EditResendProps) {
  const words = { ...WORDS, ...ownWords };
  const count = Math.max(versions.length, 1);
  const [own, setOwn] = useState(count);
  // Left to itself, the part shows each new version as it arrives.
  const [seen, setSeen] = useState(count);
  if (seen !== count) {
    setSeen(count);
    if (count > seen) setOwn(count);
  }
  const shown = Math.min(Math.max(version ?? own, 1), count);
  const current = versions[shown - 1] ?? { message: '' };
  const newest = shown === count;

  const [editing, setEditing] = useState(defaultEditing);
  const [draft, setDraft] = useState(defaultDraft ?? current.message);
  const [width, setWidth] = useState<number | undefined>(undefined);
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState(false);
  // How the shown version came to be there: a step through the versions rises in, a send settles in place.
  const [arrival, setArrival] = useState<'swap' | 'settle' | undefined>(undefined);
  // The answer the last send replaced: it fades and gives up its room before the new one starts.
  const [leaving, setLeaving] = useState<{ from: number; node: ReactNode } | null>(null);

  // One line for screen readers, said once on each change of version, never on the first draw.
  const place = `${shown}/${count}`;
  const [lastPlace, setLastPlace] = useState(place);
  const [said, setSaid] = useState('');
  if (lastPlace !== place) {
    setLastPlace(place);
    setSaid(words.said(shown, count));
  }

  const turn = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const leaveTimer = useRef<number | undefined>(undefined);
  // Where focus goes when the box closes with focus in it: back to Edit after a cancel, to the message after a send.
  const focusAfter = useRef<'edit' | 'turn' | null>(null);
  const opening = useRef(false);
  // Send opens right over the pencil, so the second click of a double click must not send the message as it was.
  const press = usePress(editing);
  // The chevrons come back where Cancel and Send stood. They stay quick to step, so only that moment is closed to them.
  const closed = useRef(-Infinity);

  useEffect(
    () => () => {
      window.clearTimeout(copyTimer.current);
      window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  // A layout effect, so the caret is in the box before it is painted, and focus never drops to the page.
  useLayoutEffect(() => {
    if (editing && opening.current) {
      opening.current = false;
      const box = field.current;
      box?.focus({ preventScroll: true });
      box?.setSelectionRange(box.value.length, box.value.length);
    }
    if (!editing && focusAfter.current) {
      const target = focusAfter.current === 'edit' ? editButton.current : turn.current;
      focusAfter.current = null;
      target?.focus({ preventScroll: true });
    }
  }, [editing]);

  const startEdit = () => {
    // The box takes the bubble's place and width, so nothing else in the thread moves. The computed width keeps its
    // fractions, so no line wraps anew, and ignores a scale on the page round it.
    const box = bubble.current;
    setWidth(box ? parseFloat(getComputedStyle(box).width) : undefined);
    setDraft(current.message);
    setMissing(false);
    setArrival(undefined);
    opening.current = true;
    setEditing(true);
  };

  const holdFocus = (where: 'edit' | 'turn') => {
    if (turn.current?.contains(document.activeElement)) focusAfter.current = where;
  };

  const cancel = () => {
    holdFocus('edit');
    closed.current = performance.now();
    setEditing(false);
  };

  const send = () => {
    const message = draft.trim();
    if (!message) {
      setMissing(true);
      field.current?.focus({ preventScroll: true });
      return;
    }
    holdFocus('turn');
    if (current.answer != null) {
      window.clearTimeout(leaveTimer.current);
      setLeaving({ from: shown, node: current.answer });
      leaveTimer.current = window.setTimeout(() => setLeaving(null), LEAVE_MS + 80);
    }
    closed.current = performance.now();
    setArrival('settle');
    setEditing(false);
    onSend?.(message);
  };

  const go = (to: number) => {
    if (to < 1 || to > count || to === shown || performance.now() - closed.current < PRESS_AGAIN) return;
    setArrival('swap');
    if (version === undefined) setOwn(to);
    onVersion?.(to);
  };

  const copy = () => {
    if (copied) return;
    const show = (worked: boolean) => {
      if (!worked) return;
      setCopied(true);
      setSaid(words.copied);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    };
    if (onCopy) {
      onCopy(current.message);
      show(true);
    } else {
      copyText(current.message).then(show);
    }
  };

  const onFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    } else if (event.key === 'Enter' && !event.shiftKey && !composing(event)) {
      event.preventDefault();
      // An Enter still held from the pencil is not a send.
      if (!event.repeat) press(null, send);
    }
  };

  const onSwitchKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(shown + (event.key === 'ArrowLeft' ? -1 : 1));
  };

  const state: EditResendState = editing
    ? 'editing'
    : answering && newest
      ? 'answering'
      : count > 1
        ? newest
          ? 'versions'
          : 'older'
        : 'thread';
  const atFirst = shown === 1;
  const atLast = shown === count;

  return (
    <div className="er" data-state={state} data-still={still}>
      <div ref={turn} className="er-turn" role="group" aria-label={words.label} tabIndex={-1}>
        {/* The message's room is as tall as its tallest version, so the chevrons under it stay under the pointer. */}
        <div className="er-room">
          {versions.map((each, index) => (
            <div key={`room-${index}`} className="er-ghost" data-value={each.message} aria-hidden />
          ))}
          <div
            key={shown}
            ref={bubble}
            className="er-bubble"
            data-editing={editing}
            data-arrival={arrival}
            style={editing && width ? ({ '--er-width': `${width}px` } as CSSProperties) : undefined}
          >
            {editing ? (
              // The box grows with what is typed: a hidden copy of the words sets its height, so nothing is measured.
              <div className="er-grow" data-value={draft}>
                <textarea
                  ref={field}
                  className="er-field"
                  value={draft}
                  rows={1}
                  aria-label={words.field}
                  aria-invalid={missing || undefined}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    if (missing) setMissing(false);
                  }}
                  onKeyDown={onFieldKey}
                />
              </div>
            ) : (
              current.message
            )}
          </div>
        </div>

        {/*
          The row under the message holds the actions or the box's keys at one height, so nothing below moves. The second
          press of a double click lands on keys that have just changed, so it leaves the caret where the first put it.
        */}
        <div className="er-row" onMouseDown={(event) => event.detail > 1 && event.preventDefault()}>
          {editing ? (
            <div className="er-keys" onKeyDown={holdOnce}>
              {missing && (
                <span className="er-missing" role="alert">
                  {words.empty}
                </span>
              )}
              <button type="button" className="er-key" onClick={(event) => press(event, cancel)}>
                {words.cancel}
              </button>
              <button type="button" className="er-key" data-main="true" onClick={(event) => press(event, send)}>
                {words.send}
              </button>
            </div>
          ) : (
            <div className="er-tools" data-arrival={arrival}>
              <span className="er-actions">
                <button
                  ref={editButton}
                  type="button"
                  className="er-icon"
                  data-act="edit"
                  aria-label={words.edit}
                  data-tip={words.edit}
                  onClick={(event) => press(event, startEdit)}
                  onKeyDown={holdOnce}
                >
                  <Pencil />
                </button>
                <button
                  type="button"
                  className="er-icon"
                  data-act="copy"
                  aria-label={copied ? words.copied : words.copy}
                  data-tip={copied ? words.copied : words.copy}
                  onClick={copy}
                >
                  <span className="er-glyphs">
                    <Copy className="er-glyph" data-on={!copied} aria-hidden />
                    <Check className="er-glyph er-done" data-on={copied} aria-hidden />
                  </span>
                </button>
              </span>

              {count > 1 && (
                <span className="er-switch" role="group" aria-label={words.said(shown, count)} onKeyDown={onSwitchKey}>
                  {/* A chevron with nowhere to go stays in its place, dimmed on purpose, and its name says why. */}
                  <button
                    type="button"
                    className="er-icon"
                    data-step="-1"
                    aria-label={atFirst ? words.first : words.earlier}
                    data-tip={atFirst ? words.first : words.earlier}
                    aria-disabled={atFirst || undefined}
                    onClick={() => go(shown - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <span className="er-count" aria-hidden>
                    {words.counter(<Roll value={shown} />, <Roll value={count} />, words.of)}
                  </span>
                  <button
                    type="button"
                    className="er-icon"
                    data-step="1"
                    aria-label={atLast ? words.last : words.later}
                    data-tip={atLast ? words.last : words.later}
                    aria-disabled={atLast || undefined}
                    onClick={() => go(shown + 1)}
                  >
                    <ChevronRight />
                  </button>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* The answer is keyed by the same version as the message, so the two always switch together. */}
      <div className="er-slot" aria-busy={(answering && newest) || undefined}>
        {leaving && leaving.from !== shown && !still && (
          <div
            key={`leaving-${leaving.from}`}
            className="er-leaving"
            aria-hidden
            onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) => {
              if (event.target === event.currentTarget) setLeaving(null);
            }}
          >
            <div className="er-leaving-in">{leaving.node}</div>
          </div>
        )}
        <div key={shown} className="er-answer" data-arrival={arrival}>
          {current.answer}
        </div>
      </div>

      <span className="er-sr" role="status">
        {said}
      </span>
    </div>
  );
}
