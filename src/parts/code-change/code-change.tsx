'use client';

import { ChevronDown, Copy, Undo2 } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react';

import { CornerGlow, Finished, holdOnce, usePress } from '@/parts/kit/ui';

import './code-change.css';

/** One line of a file's diff, as the app reads it. */
export type CodeLine =
  /** A line the change keeps or adds, with its number in the file once the change is applied. */
  | { kind: 'kept' | 'added'; at: number; text: string }
  /** A line the change takes out. It has no number in the file as it will be. */
  | { kind: 'removed'; text: string }
  /** Lines the change leaves alone, folded to one row: the first one's number, and the lines. */
  | { kind: 'unchanged'; from: number; lines: string[] };

/** One file the change touches. */
export interface CodeFile {
  /** "invoice.ts". */
  name: string;
  lines: CodeLine[];
}

/** Waiting for the person, being written, written, or refused because a file moved underneath it. */
export type CodeState = 'proposed' | 'applying' | 'applied' | 'conflict';

export interface CodeChangeProps {
  /** What the change does, in a few words: "Round VAT on each line". */
  title: string;
  /** Where it would be written, as the app names it: "billing-api on main". */
  detail?: string;
  files: CodeFile[];
  state: CodeState;
  /** The file that changed since the diff was written, when the state is conflict. */
  changed?: string;
  /** Opens every run of unchanged lines. Each still opens and closes on its own press. */
  expanded?: boolean;
  /** True for a moment once the change is copied: the key says so, then the page sets it back. */
  copied?: boolean;
  onCopy?: () => void;
  /**
   * Writes every file. Nothing is written before it is pressed. Return the request, and Apply takes no second press
   * until it has settled.
   */
  onApply?: () => void | Promise<unknown>;
  onUndo?: () => void;
  /** Opens the file as it stands now, when the state is conflict. */
  onShowFile?: (name: string) => void;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  copy: 'Copy',
  copied: 'Copied',
  apply: (count: number) => `Apply ${count} ${count === 1 ? 'file' : 'files'}`,
  applying: 'Applying…',
  /** The row the card folds into once written: what happened, and softer, to how much. */
  applied: 'Applied',
  appliedTo: (names: string[]) => `${names.length} ${names.length === 1 ? 'file' : 'files'}`,
  undo: 'Undo',
  changed: (name: string) => `${name} changed since this was written.`,
  nothingApplied: 'Nothing was applied.',
  showFile: 'Show the new file',
  unchanged: (count: number, open: boolean) =>
    `${open ? 'Hide' : 'Show'} ${count} unchanged ${count === 1 ? 'line' : 'lines'}`,
  /** Read before a line the change adds or takes out. */
  addedLine: 'Added:',
  removedLine: 'Removed:',
  /** A file's tab to a screen reader. */
  fileLabel: (name: string, added: number, removed: number) => `${name}: ${added} added, ${removed} removed`,
  /** Read once on each change. */
  saidApplying: (count: number) => `Applying ${count} ${count === 1 ? 'file' : 'files'}.`,
  saidApplied: (names: string[]) => `Applied to ${listOf(names)}.`,
  saidConflict: (name: string) => `Nothing was applied. ${name} changed since this was written.`,
  saidUndone: (names: string[]) =>
    `Undone. ${listOf(names)} ${names.length === 1 ? 'is' : 'are'} back as ${names.length === 1 ? 'it was' : 'they were'}.`,
  saidFile: (name: string, added: number, removed: number) =>
    `Showing ${name}: ${added} ${added === 1 ? 'line' : 'lines'} added, ${removed} taken out.`,
  saidOpen: (count: number) => `${count} unchanged ${count === 1 ? 'line' : 'lines'} shown.`,
  saidClosed: (count: number) => `${count} unchanged ${count === 1 ? 'line' : 'lines'} folded.`,
  saidCopied: 'Change copied.',
};

/** "invoice.ts and tax.ts"; "a.ts, b.ts and c.ts". */
function listOf(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

type Words = typeof WORDS;

/** How long the box takes to ease from one file's height to the next, in ms. */
const GLIDE_MS = 320;

/**
 * A code change the agent proposes: the diff of each file to read, in grey, and one key that writes them all and says
 * how many files it touches. Nothing is written before it is pressed. Written, the card folds into one row with Undo,
 * and a press opens the diff.
 */
export function CodeChange({
  title,
  detail,
  files,
  state,
  changed = '',
  expanded = false,
  copied = false,
  onCopy,
  onApply,
  onUndo,
  onShowFile,
  still = false,
  words: ownWords,
}: CodeChangeProps) {
  const words: Words = { ...WORDS, ...ownWords };
  const names = files.map((file) => file.name);
  const [at, setAt] = useState(0);
  const file = files[Math.min(at, files.length - 1)]!;
  const id = useId();

  // Each run of unchanged lines opens on its own; a new `expanded` opens or closes them all.
  const [runs, setRuns] = useState<{ expanded: boolean; open: Record<string, boolean> }>({ expanded, open: {} });
  if (runs.expanded !== expanded) setRuns({ expanded, open: {} });
  const isOpen = (key: string) => runs.open[key] ?? expanded;
  const [toggled, setToggled] = useState<{ key: string; open: boolean; turn: number } | null>(null);
  const toggle = (key: string) => {
    const open = !isOpen(key);
    setRuns({ expanded, open: { ...runs.open, [key]: open } });
    setToggled({ key, open, turn: (toggled?.turn ?? 0) + 1 });
  };

  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const applyKey = useRef<HTMLButtonElement>(null);
  const showKey = useRef<HTMLButtonElement>(null);
  const held = useRef<Element | null>(null);
  const from = useRef<number | null>(null);

  // Said once on a change, never on the first draw.
  const turn = toggled?.turn ?? 0;
  const snapshot = `${state}|${at}|${copied}|${turn}`;
  const [heard, setHeard] = useState({ snapshot, state, at, copied, turn, line: '' });
  if (heard.snapshot !== snapshot) {
    let line = '';
    if (state !== heard.state) {
      if (state === 'applying') line = words.saidApplying(files.length);
      else if (state === 'applied') line = words.saidApplied(names);
      else if (state === 'conflict') line = words.saidConflict(changed);
      else if (heard.state === 'applied') line = words.saidUndone(names);
    } else if (copied && !heard.copied) line = words.saidCopied;
    else if (at !== heard.at) line = words.saidFile(file.name, ...countsOf(file));
    else if (turn !== heard.turn && toggled) {
      const count = runLength(files, toggled.key);
      line = toggled.open ? words.saidOpen(count) : words.saidClosed(count);
    }
    setHeard({ snapshot, state, at, copied, turn, line });
  }

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    held.current = event.target;
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    // A control folded shut loses focus too: that is not the person leaving the card.
    if (event.target.isConnected && event.target.closest('[inert]') === null) held.current = null;
  };

  // A control that leaves takes focus to the next thing on the card, never to the page: Apply to the key that shows the
  // new file, and that key back to Apply. Written and undone, the row the card folds into sees to it.
  useLayoutEffect(() => {
    const card = root.current;
    const was = held.current;
    if (!card || still || !was) return;
    if (was.isConnected && was.closest('[inert]') === null) return;
    const active = document.activeElement;
    if (active && active !== document.body && !card.contains(active)) return;
    const target = state === 'conflict' ? showKey.current : applyKey.current;
    target?.focus({ preventScroll: true });
  }, [state, still]);

  // Another file eases the box from the last one's height to its own, through the grid row.
  const pick = (index: number) => {
    if (index === at) return;
    from.current = still ? null : (box.current?.offsetHeight ?? null);
    setAt(index);
  };
  // Keyframes rather than a transition: both heights are known only inside this commit, and a transition needs the
  // old one drawn first. Once they end, the row is back to auto, which is the new file's height.
  useLayoutEffect(() => {
    const view = box.current;
    const start = from.current;
    from.current = null;
    if (!view || start === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const end = view.offsetHeight;
    if (Math.abs(end - start) < 1) return;
    const easing = getComputedStyle(view).getPropertyValue('--cd-drawer').trim() || 'ease-out';
    const run = view.animate({ gridTemplateRows: [`${start}px`, `${end}px`] }, { duration: GLIDE_MS, easing });
    return () => run.cancel();
  }, [at]);

  const press = usePress(state);
  const apply = (event: { detail: number }) =>
    press(event, () => {
      if (state === 'proposed') return onApply?.();
    });

  const fill = (index: number) => ({ '--cd-i': index }) as CSSProperties;
  const busy = state === 'applying';
  const keys = state === 'proposed' || busy;

  return (
    <div
      ref={root}
      className="cd"
      data-state={state}
      data-still={still}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={holdOnce}
    >
      <CornerGlow on={state === 'proposed'} />
      <Finished
        done={state === 'applied'}
        words={words.applied}
        note={words.appliedTo(names)}
        action={
          <button
            type="button"
            className="cd-key"
            data-size="small"
            onClick={(event) => press(event, () => onUndo?.())}
          >
            <Undo2 aria-hidden />
            {words.undo}
          </button>
        }
      >
        <div className="cd-head cd-fill" style={fill(0)}>
          <div className="cd-title">{title}</div>
          {detail && <div className="cd-detail">{detail}</div>}
        </div>

        <div className="cd-pane cd-fill" style={fill(1)}>
          <Tabs files={files} at={at} words={words} onPick={pick} still={still} />
          <div ref={box} className="cd-view">
            <div className="cd-view-in">
              <div
                key={at}
                className="cd-diff"
                role="group"
                aria-label={file.name}
                style={{ '--cd-digits': digitsOf(files) } as CSSProperties}
              >
                {file.lines.map((line, index) => {
                  if (line.kind !== 'unchanged') return <Line key={index} line={line} words={words} />;
                  const key = `${at}:${index}`;
                  const open = isOpen(key);
                  return (
                    <div key={index}>
                      <button
                        type="button"
                        className="cd-more"
                        aria-expanded={open}
                        aria-controls={`${id}-${key}`}
                        onClick={() => toggle(key)}
                      >
                        <ChevronDown aria-hidden />
                        {words.unchanged(line.lines.length, open)}
                      </button>
                      <div id={`${id}-${key}`} className="cd-lines" data-open={open} inert={!open}>
                        <div className="cd-lines-in">
                          {line.lines.map((text, step) => (
                            <Line key={step} line={{ kind: 'kept', at: line.from + step, text }} words={words} />
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="cd-fill" style={fill(2)}>
          <div className="cd-fold" data-open={keys} inert={!keys}>
            <div className="cd-fold-in">
              <div className="cd-keys">
                {/* Copy says it happened by turning its mark into a check for a moment. It never greys. */}
                <button type="button" className="cd-key" onClick={onCopy}>
                  <span key={copied ? 'done' : 'rest'} className="cd-swap">
                    {copied ? <Tick /> : <Copy aria-hidden />}
                    {copied ? words.copied : words.copy}
                  </span>
                </button>
                {/* Apply names how many files it writes, and says so while it writes them. It is never greyed. */}
                <button
                  ref={applyKey}
                  type="button"
                  className="cd-key"
                  data-main="true"
                  aria-busy={busy || undefined}
                  onClick={apply}
                >
                  <span key={busy ? 'busy' : 'rest'} className="cd-swap">
                    {busy ? words.applying : words.apply(files.length)}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Refused: a file moved underneath the change. Nothing was written, and one key shows the file as it is now. */}
          <div className="cd-fold" data-open={state === 'conflict'} inert={state !== 'conflict'}>
            <div className="cd-fold-in">
              <p className="cd-note">
                <svg className="cd-fail" viewBox="0 0 18 18" aria-hidden>
                  <circle className="cd-fail-disc" cx="9" cy="9" r="8" />
                  <path className="cd-fail-ink" d="M9 4.9v4.7" />
                  <path className="cd-fail-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
                </svg>
                <span>
                  <span className="cd-note-strong">{words.changed(changed)}</span>{' '}
                  <span className="cd-note-after">{words.nothingApplied}</span>
                </span>
              </p>
              <div className="cd-keys" data-one="true">
                <button
                  ref={showKey}
                  type="button"
                  className="cd-key"
                  data-main="true"
                  onClick={(event) => press(event, () => onShowFile?.(changed))}
                >
                  {words.showFile}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Finished>

      <span className="cd-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** The files by name along the top of the diff, each with how many lines it gains and loses. */
function Tabs({
  files,
  at,
  words,
  onPick,
  still,
}: {
  files: CodeFile[];
  at: number;
  words: Words;
  onPick: (index: number) => void;
  still: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

  // The line sits under the picked name, measured, since the names are not one width.
  useLayoutEffect(() => {
    const box = track.current;
    if (!box) return;
    const measure = () => {
      const picked = box.querySelectorAll<HTMLElement>('.cd-tab')[at];
      if (picked) setThumb({ left: picked.offsetLeft, width: picked.offsetWidth });
    };
    measure();
    if (still) return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [at, still, files.length]);

  return (
    <div
      ref={track}
      className="cd-tabs"
      data-measured={thumb !== null}
      style={thumb ? ({ '--cd-x': `${thumb.left}px`, '--cd-w': `${thumb.width}px` } as CSSProperties) : undefined}
    >
      {files.map((item, index) => {
        const [added, removed] = countsOf(item);
        return (
          <button
            key={item.name}
            type="button"
            className="cd-tab"
            aria-pressed={index === at}
            aria-label={words.fileLabel(item.name, added, removed)}
            onClick={() => onPick(index)}
          >
            {item.name}
            <span className="cd-count" aria-hidden>
              <span data-kind="added">+{added}</span> <span data-kind="removed">−{removed}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Line({ line, words }: { line: Exclude<CodeLine, { kind: 'unchanged' }>; words: Words }) {
  return (
    <div className="cd-row" data-kind={line.kind}>
      <span className="cd-num" aria-hidden>
        {line.kind === 'removed' ? '' : line.at}
      </span>
      <span className="cd-sign" aria-hidden>
        {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ''}
      </span>
      <span className="cd-text" style={{ '--cd-lead': leadOf(line.text) } as CSSProperties}>
        {line.kind !== 'kept' && (
          <span className="cd-sr">{line.kind === 'added' ? words.addedLine : words.removedLine} </span>
        )}
        {line.kind === 'removed' ? (
          <>
            {line.text.slice(0, leadOf(line.text))}
            <span className="cd-gone">{line.text.slice(leadOf(line.text))}</span>
          </>
        ) : (
          line.text
        )}
      </span>
    </div>
  );
}

/** The spaces a line starts with: a wrapped line goes on two characters in from where its code starts. */
function leadOf(text: string) {
  return text.length - text.trimStart().length;
}

function Tick() {
  return (
    <svg className="cd-tick" viewBox="0 0 16 16" aria-hidden>
      <path className="cd-check" d="M3.6 8.3l2.7 2.7 5.6-5.9" />
    </svg>
  );
}

/** Lines added and taken out. A run of unchanged lines counts as neither. */
function countsOf(file: CodeFile): [number, number] {
  let added = 0;
  let removed = 0;
  for (const line of file.lines) {
    if (line.kind === 'added') added += 1;
    if (line.kind === 'removed') removed += 1;
  }
  return [added, removed];
}

/** Digits in the largest line number of any file, so the number column keeps one width across them. */
function digitsOf(files: CodeFile[]) {
  let most = 1;
  for (const file of files) {
    for (const line of file.lines) {
      if (line.kind === 'unchanged') most = Math.max(most, line.from + line.lines.length - 1);
      else if (line.kind !== 'removed') most = Math.max(most, line.at);
    }
  }
  return String(most).length;
}

function runLength(files: CodeFile[], key: string) {
  const [fileAt, lineAt] = key.split(':').map(Number);
  const line = files[fileAt!]?.lines[lineAt!];
  return line?.kind === 'unchanged' ? line.lines.length : 0;
}
