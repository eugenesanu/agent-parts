'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Undo2, X } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './what-changed.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** "proposed": nothing is changed yet, and each change has a box to tick. "applied": it is done, and each change has Undo. */
export type Mode = 'proposed' | 'applied';

export interface Line {
  /** A line that stays, the old line, or the new one. */
  kind: 'same' | 'old' | 'new';
  text: string;
  /** The part of the line that differs: from this character up to, not including, that one. */
  mark?: [number, number];
}

export interface Change {
  id: string;
  /** What was wrong, in one line: "Date filter drops the last day of the range". */
  title: string;
  /** Where it is: "reports/filters.ts". */
  file: string;
  /** Only the lines that change, with a line of what is around them. Keep it to about six. */
  lines: Line[];
  /** Further lines of the same change. They are folded away behind "Show 3 more lines". */
  more?: Line[];
  added: number;
  removed: number;
}

export interface WhatChangedProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: Mode;
  changes: Change[];
  /** In "proposed": the ids ticked to be fixed. Leave out to let the part keep them. It starts with all ticked. */
  picked?: string[];
  onPickedChange?: (ids: string[]) => void;
  /** In "applied": the ids that were undone. Leave out to let the part keep them. */
  undone?: string[];
  onUndoneChange?: (ids: string[]) => void;
  /** In "proposed": called by the main button with the ticked ids. It may return a promise: the button waits until it settles. */
  onApply?: (ids: string[]) => void | Promise<unknown>;
  /** Keeps the panel inside its nearest positioned parent instead of the window: for a frame, a preview, a docs page. */
  contained?: boolean;
  /** Whether the panel takes the keyboard focus when it opens. Turn it off when it opens by itself. */
  autoFocus?: boolean;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  proposed: 'What it would change',
  applied: 'What changed',
  changes: (count: number) => `${count} ${count === 1 ? 'change' : 'changes'}`,
  close: 'Close',
  fix: 'Fix',
  /** The key while changes are picked: the word, then how many. */
  fixLine: (fix: string, count: ReactNode): ReactNode => (
    <>
      {fix} {count}
    </>
  ),
  none: 'Pick what to fix',
  done: 'Done',
  undo: 'Undo',
  redo: 'Redo',
  more: (count: number) => `Show ${count} more ${count === 1 ? 'line' : 'lines'}`,
  previous: 'Previous change',
  next: 'Next change',
  position: (at: number, total: number) => `${at} of ${total}`,
};

/** How long the panel takes to leave, in ms. It stays in the page until then. */
const HIDE_MS = 200;

/** One digit that rolls to the next: in from above when the number falls, in from below when it rises. */
function Digit({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0, way: 1 });
  const [gone, setGone] = useState<string | null>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1, way: Number(value) > Number(now.value) ? 1 : -1 });
  }

  return (
    <span className="wc-roll" style={{ '--wc-way': now.way } as CSSProperties}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="wc-roll-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} className="wc-roll-now" data-fresh={now.turn > 0}>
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
        // Counted from the right, so a digit keeps its piece while the number in front of it grows.
        const place = pieces.length - index;
        return /^\d$/.test(piece) ? <Digit key={place} value={piece} /> : <span key={place}>{piece}</span>;
      })}
    </>
  );
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="wc-fold" data-open={open}>
      <div className="wc-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

/** One line of code: its sign, and the words that differ marked inside it. */
function Row({ line }: { line: Line }) {
  const { kind, text, mark } = line;
  const words = mark ? (
    <>
      {text.slice(0, mark[0])}
      <mark>{text.slice(mark[0], mark[1])}</mark>
      {text.slice(mark[1])}
    </>
  ) : (
    text
  );
  return (
    <div className="wc-line" data-kind={kind}>
      <span className="wc-sign" aria-hidden>
        {kind === 'old' ? '−' : kind === 'new' ? '+' : ''}
      </span>
      <code className="wc-src">
        {kind === 'old' ? <del>{words}</del> : kind === 'new' ? <ins>{words}</ins> : words}
      </code>
    </div>
  );
}

/** Undo, and Redo once the change is off. Each change has its own, with a guard of its own. */
function UndoKey({ off, onPress, children }: { off: boolean; onPress: () => void; children: ReactNode }) {
  const press = usePress(off);
  return (
    <button
      type="button"
      className="wc-undo"
      data-undone={off}
      onClick={(event) => press(event, onPress)}
      onKeyDown={holdOnce}
    >
      <Undo2 aria-hidden />
      {children}
    </button>
  );
}

export function WhatChanged({
  open,
  onOpenChange,
  mode,
  changes,
  picked,
  onPickedChange,
  undone,
  onUndoneChange,
  onApply,
  contained = false,
  autoFocus = true,
  words: ownWords,
  still = false,
}: WhatChangedProps) {
  const words = { ...WORDS, ...ownWords };
  // The part keeps what was unticked, so changes that load later come ticked, as the first ones did.
  const [ownSkipped, setOwnSkipped] = useState<string[]>([]);
  const [ownUndone, setOwnUndone] = useState<string[]>([]);
  // The change that is being read. The arrows at the foot move it.
  const [at, setAt] = useState(0);
  // The changes whose further lines are open.
  const [grown, setGrown] = useState<string[]>([]);
  // A press on the main button with nothing ticked lights the boxes once.
  const [nudge, setNudge] = useState(0);
  // The panel stays in the page while it leaves.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const blocks = useRef(new Map<string, HTMLLIElement>());
  const opener = useRef<HTMLElement | null>(null);
  const placeNow = useRef(0);
  const refocus = useRef<string | null>(null);

  const pickedIds = picked ?? changes.map((change) => change.id).filter((id) => !ownSkipped.includes(id));
  const undoneIds = undone ?? ownUndone;
  const isOff = (id: string) => (mode === 'proposed' ? !pickedIds.includes(id) : undoneIds.includes(id));
  const counted = changes.filter((change) => !isOff(change.id));

  // The panel comes in over the button that opened it, so the second click of a double click lands on the dim, or on a
  // key: it never closes what the first one opened. Leaving has a guard of its own, so a panel whose fixes are being
  // sent can still be closed. The main key is a new one whenever its words change: Fix 3, Fix 2, Done.
  const leave = usePress(open);
  const press = usePress(`${open}|${mode === 'applied' ? 'done' : counted.length}`);

  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setMounted(false), still ? 0 : HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [open, still]);

  // The keyboard goes into the panel when it opens and back to where it was when it closes.
  useEffect(() => {
    if (!open || !autoFocus || still) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus({ preventScroll: true });
    return () => opener.current?.focus({ preventScroll: true });
  }, [open, autoFocus, still]);

  // Opened by itself, the panel gives the keyboard back to where it came in from, if it came in.
  useEffect(() => {
    if (open || autoFocus) return;
    const from = opener.current;
    opener.current = null;
    if (from && panel.current?.contains(document.activeElement)) from.focus({ preventScroll: true });
  }, [open, autoFocus]);

  // "Show more" folds away once pressed, so a keyboard user who pressed it lands on the lines it opened.
  useEffect(() => {
    const id = refocus.current;
    refocus.current = null;
    if (id) blocks.current.get(id)?.querySelector<HTMLElement>('.wc-lines')?.focus({ preventScroll: true });
  }, [grown]);

  // Over the whole window, the page behind does not scroll.
  useEffect(() => {
    if (!open || contained) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, [open, contained]);

  if (!mounted) return null;

  const added = counted.reduce((sum, change) => sum + change.added, 0);
  const removed = counted.reduce((sum, change) => sum + change.removed, 0);
  const place = Math.min(at, Math.max(0, changes.length - 1));
  // The latest place, so two quick presses on an arrow move two changes on.
  placeNow.current = place;

  const flip = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  const toggle = (id: string) => {
    if (!open) return;
    if (mode === 'proposed') {
      if (picked === undefined) setOwnSkipped((ids) => flip(ids, id));
      onPickedChange?.(flip(pickedIds, id));
    } else {
      if (undone === undefined) setOwnUndone((ids) => flip(ids, id));
      onUndoneChange?.(flip(undoneIds, id));
    }
  };

  const close = () => onOpenChange(false);

  /** Moves on to the next change, or back, and brings it into view. Past the last one it starts again at the first. */
  const go = (step: number) => {
    if (!changes.length) return;
    const next = (placeNow.current + step + changes.length) % changes.length;
    placeNow.current = next;
    setAt(next);
    const block = blocks.current.get(changes[next]!.id);
    if (block && body.current)
      body.current.scrollTo({ top: block.offsetTop - 16, behavior: still || reducedMotion() ? 'auto' : 'smooth' });
  };

  const act = () => {
    if (!open) return;
    if (mode === 'applied') close();
    else if (counted.length > 0) return onApply?.(counted.map((change) => change.id));
    else setNudge((count) => count + 1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
      return;
    }
    // Tab stays inside the panel while it is open.
    if (event.key !== 'Tab' || !panel.current) return;
    const stops = [...panel.current.querySelectorAll<HTMLElement>('button')].filter((item) => !item.closest('[inert]'));
    if (stops.length === 0) return;
    const first = stops[0]!;
    const last = stops[stops.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const grow = (id: string) => {
    if (panel.current?.contains(document.activeElement)) refocus.current = id;
    setGrown((ids) => [...ids, id]);
  };

  const lit = mode === 'proposed' && counted.length > 0;

  return (
    <div
      className="wc"
      data-state={open ? 'open' : 'closed'}
      data-mode={mode}
      data-contained={contained}
      data-still={still}
    >
      <div className="wc-overlay" onClick={(event) => leave(event, close)} />
      <div
        ref={panel}
        className="wc-panel"
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const from = event.relatedTarget;
          if (!autoFocus && from instanceof HTMLElement && !panel.current?.contains(from)) opener.current = from;
        }}
      >
        <div className="wc-head">
          <h2 id={titleId} className="wc-title">
            {words[mode]}
          </h2>
          <div className="wc-sub">
            <Digits text={words.changes(counted.length)} />
            <span className="wc-sum">
              <Digits text={`+${added} −${removed}`} />
            </span>
          </div>
        </div>
        <button
          type="button"
          className="wc-close"
          aria-label={words.close}
          data-tip={words.close}
          onClick={(event) => leave(event, close)}
          onKeyDown={holdOnce}
        >
          <X aria-hidden />
        </button>

        <div ref={body} className="wc-body">
          <ol className="wc-list" data-nudge={nudge === 0 ? 'none' : nudge % 2 ? 'a' : 'b'}>
            {changes.map((change, index) => {
              const off = isOff(change.id);
              const isGrown = grown.includes(change.id);
              const text = (
                <span className="wc-text">
                  <span className="wc-name">{change.title}</span>
                  <span className="wc-file">{change.file}</span>
                </span>
              );
              return (
                <li
                  key={change.id}
                  ref={(node) => {
                    if (node) blocks.current.set(change.id, node);
                    else blocks.current.delete(change.id);
                  }}
                  className="wc-change"
                  data-off={off}
                  data-at={index === place}
                  style={{ '--wc-i': index } as CSSProperties}
                  onPointerDown={() => setAt(index)}
                  onFocus={() => setAt(index)}
                >
                  <div className="wc-change-head">
                    {mode === 'proposed' ? (
                      <button
                        type="button"
                        className="wc-pick"
                        role="checkbox"
                        aria-checked={!off}
                        onClick={() => toggle(change.id)}
                      >
                        <span className="wc-box" aria-hidden>
                          <svg viewBox="0 0 12 12">
                            <path d="M2.6 6.4l2.2 2.2 4.6-5" pathLength={1} />
                          </svg>
                        </span>
                        {text}
                      </button>
                    ) : (
                      <div className="wc-pick">{text}</div>
                    )}
                    <span className="wc-count">
                      +{change.added} −{change.removed}
                    </span>
                    {mode === 'applied' && (
                      <UndoKey off={off} onPress={() => toggle(change.id)}>
                        {off ? words.redo : words.undo}
                      </UndoKey>
                    )}
                  </div>

                  {/* An undone change folds its lines away: there is nothing of it left to read. */}
                  <Fold open={!(mode === 'applied' && off)}>
                    <div className="wc-code">
                      <div className="wc-lines" tabIndex={-1}>
                        {change.lines.map((line, row) => (
                          <Row key={row} line={line} />
                        ))}
                        {change.more && (
                          <Fold open={isGrown}>
                            {change.more.map((line, row) => (
                              <Row key={row} line={line} />
                            ))}
                          </Fold>
                        )}
                      </div>
                    </div>
                    {change.more && (
                      <Fold open={!isGrown}>
                        <button type="button" className="wc-more" onClick={() => grow(change.id)}>
                          {words.more(change.more.length)}
                        </button>
                      </Fold>
                    )}
                  </Fold>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="wc-foot">
          <div className="wc-steps">
            <button
              type="button"
              className="wc-step"
              aria-label={words.previous}
              data-tip={words.previous}
              onClick={() => go(-1)}
            >
              <ChevronUp aria-hidden />
            </button>
            <span className="wc-pos">
              <Digits text={words.position(place + 1, changes.length)} />
            </span>
            <button
              type="button"
              className="wc-step"
              aria-label={words.next}
              data-tip={words.next}
              onClick={() => go(1)}
            >
              <ChevronDown aria-hidden />
            </button>
          </div>
          <button
            type="button"
            className="wc-key"
            data-lit={lit}
            onClick={(event) => press(event, act)}
            onKeyDown={holdOnce}
          >
            {mode === 'applied'
              ? words.done
              : counted.length > 0
                ? words.fixLine(words.fix, <Digits text={String(counted.length)} />)
                : words.none}
          </button>
        </div>
      </div>
    </div>
  );
}
