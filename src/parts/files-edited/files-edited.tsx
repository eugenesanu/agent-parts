'use client';

import { ChevronDown, Redo2, Undo2 } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { CodeFileIcon, DocIcon } from '@/parts/kit/icons';
import { Button, CornerGlow, holdOnce, RollingNumber, Shimmer, Spinner, usePress } from '@/parts/kit/ui';

import './files-edited.css';

/** One line of a file's diff, as the app reads it. */
export type DiffLine =
  /** A line the change keeps or adds, with its number in the file as it is now. */
  | { kind: 'kept' | 'added'; at: number; text: string }
  /** A line the change took out. It has no number in the file as it is now. */
  | { kind: 'removed'; text: string }
  /** Lines the change left alone, folded to one row: the first one's number, and the lines. */
  | { kind: 'unchanged'; from: number; lines: string[] };

/** One file the agent wrote. */
export interface EditedFile {
  /** "domain-check.ts". With its folder, it names the file on the card: no two share both. */
  name: string;
  /** Where it lives, as the app writes it: "src/lib". */
  folder?: string;
  /** A file the agent made, rather than changed. */
  made?: boolean;
  /** Put back as it was: its row folds away. */
  undone?: boolean;
  /**
   * While the app puts it back (or, undone, writes it again): "now" while it is on this file, "next" while the file
   * waits its turn. Clear it when `undone` has its new value.
   */
  work?: 'now' | 'next';
  /** Its mark, when the name's ending does not say: text for prose, code for the rest. */
  kind?: 'code' | 'text';
  lines: DiffLine[];
}

/** The agent is still writing (its last file is the one in hand), or it has finished. */
export type FilesEditedState = 'writing' | 'done';

export interface FilesEditedProps {
  files: EditedFile[];
  state: FilesEditedState;
  /** Where the files are, as the app names it: "calder-sites on main". */
  detail?: string;
  /**
   * The file open when the card is drawn, by folder and name ("src/lib/domain-check.ts"). A new value opens that one
   * beside any others a person has opened, and null closes them all.
   */
  open?: string | null;
  /**
   * Puts these files back as they were: one from its own key, or every one still changed from Undo all. Mark each with
   * `work` while it runs. It may return a promise: the key waits until it settles.
   */
  onUndo?: (files: EditedFile[]) => void | Promise<unknown>;
  /**
   * Writes these files again, as the agent had them. Mark each with `work` while it runs. It may return a promise: the
   * key waits until it settles.
   */
  onRedo?: (files: EditedFile[]) => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  /** The title is the verb, the count rolling in place, and the word for files. */
  editing: 'Editing',
  edited: 'Edited',
  /** While files are put back or written again, the count is the files still to do. */
  undoing: 'Undoing',
  redoing: 'Redoing',
  files: (count: number): string => (count === 1 ? 'file' : 'files'),
  /** The three put together, in the order the language wants. */
  line: (verb: ReactNode, count: ReactNode, noun: string): ReactNode => (
    <>
      {verb} {count} {noun}
    </>
  ),
  undone: 'Undone',
  allBack: (count: number) => (count === 1 ? 'The file is back as it was' : `All ${count} files are back as they were`),
  added: (count: number) => `+${count}`,
  removed: (count: number) => `−${count}`,
  /** In the column of lines taken out, for a file the agent made. */
  made: 'New',
  undoAll: 'Undo all',
  undoFile: 'Undo this file',
  redo: 'Redo',
  back: (names: string[]) =>
    names.length === 1 ? `${names[0]} is back as it was` : `${names.length} files are back as they were`,
  unchanged: (count: number, open: boolean) =>
    `${open ? 'Hide' : 'Show'} ${count} unchanged ${count === 1 ? 'line' : 'lines'}`,
  /** Read before a line the change adds or takes out. */
  addedLine: 'Added:',
  removedLine: 'Removed:',
  /** A file's row to a screen reader. */
  fileLabel: (name: string, folder: string, added: number, removed: number, made: boolean) =>
    `${name}${folder ? ` in ${folder}` : ''}${made ? ', new' : ''}: ${added} ${added === 1 ? 'line' : 'lines'} added, ${removed} taken out`,
  /** Read once on each change. */
  saidWriting: (name: string) => `Editing ${name}.`,
  saidDone: (count: number) => `Edited ${count} ${count === 1 ? 'file' : 'files'}.`,
  saidUndoing: (names: string[]) => `Undoing ${names.length === 1 ? names[0] : `${names.length} files`}.`,
  saidRedoing: (names: string[]) => `Redoing ${names.length === 1 ? names[0] : `${names.length} files`}.`,
  saidBack: (names: string[]) =>
    `Undone. ${listOf(names)} ${names.length === 1 ? 'is' : 'are'} back as ${names.length === 1 ? 'it was' : 'they were'}.`,
  saidAllBack: (count: number) => `Undone. All ${count} files are back as they were.`,
  saidAllRedone: (count: number) => `Redone. All ${count} files have the change again.`,
  saidRedone: (names: string[]) => `Redone. ${listOf(names)} ${names.length === 1 ? 'has' : 'have'} the change again.`,
};

type Words = typeof WORDS;

/** "a.ts and b.ts"; "a.ts, b.ts and c.ts". */
function listOf(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** A file on the card goes by its folder and name. */
export function fileKey(file: Pick<EditedFile, 'name' | 'folder'>) {
  return file.folder ? `${file.folder}/${file.name}` : file.name;
}

const TEXT_ENDINGS = /\.(md|mdx|txt|rst|adoc)$/i;

/**
 * What an agent just wrote, file by file: each file's name with how many lines it gained and lost, the lines one press
 * away under it, and a way to put back one file or all of them.
 */
export function FilesEdited({
  files,
  state,
  detail,
  open = null,
  onUndo,
  onRedo,
  still = false,
  words: ownWords,
}: FilesEditedProps) {
  const words: Words = { ...WORDS, ...ownWords };
  const id = useId();
  const writing = state === 'writing';
  // Files with the change. A file being written again joins the list at once, and these only once it is done.
  const live = files.filter((file) => !file.undone);
  const shown = files.filter((file) => !file.undone || file.work);
  const back = files.filter((file) => file.undone && !file.work);
  const working = files.filter((file) => file.work);
  const redoing = working.some((file) => file.undone);
  const allBack = !writing && files.length > 0 && shown.length === 0;
  const inHand = writing ? files[files.length - 1] : undefined;

  // A file stays open until its row is pressed again: were it to shut as another opens, the row just pressed would jump
  // up by the height of its lines. A new `open` opens that one as well; a file put back closes.
  const [opened, setOpened] = useState(() => ({ from: open, at: new Set(open === null ? [] : [open]) }));
  if (opened.from !== open) setOpened({ from: open, at: new Set(open === null ? [] : [...opened.at, open]) });
  const toggle = (key: string) =>
    setOpened((now) => {
      const at = new Set(now.at);
      if (!at.delete(key)) at.add(key);
      return { ...now, at };
    });

  // Undo all and Redo stand in one place, so a press that trails the first never takes back what it did. The Redo under
  // the list stands for the files it names: when one more goes back, it is a new key.
  const backSaid = back.map(fileKey).join('|');
  const press = usePress(allBack);
  const pressLine = usePress(backSaid);

  // Each run of unchanged lines opens on its own.
  const [runs, setRuns] = useState<Record<string, boolean>>({});

  // The line about files put back keeps its last words while it folds away.
  const backNames = back.map((file) => file.name);
  const [lastBack, setLastBack] = useState(backNames);
  if (backNames.length && backNames.join('|') !== lastBack.join('|')) setLastBack(backNames);

  const root = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLDivElement>(null);
  const backLine = useRef<HTMLDivElement>(null);
  const held = useRef<Element | null>(null);

  // Said once on a change, never on the first draw. Undo and redo are said as they start, then once as they end: the
  // files put back or written again since the start, not one line per file.
  const undoneKeys = files.filter((file) => file.undone).map(fileKey);
  const workKeys = working.map((file) => `${fileKey(file)}:${file.work}`);
  const snapshot = `${state}|${files.length}|${undoneKeys.join('|')}|${workKeys.join('|')}`;
  const [heard, setHeard] = useState({
    snapshot,
    state,
    count: files.length,
    back: undoneKeys,
    busy: working.length > 0,
    line: '',
  });
  if (heard.snapshot !== snapshot) {
    let line = heard.line;
    let settled = heard.back;
    if (working.length) {
      if (!heard.busy) line = (redoing ? words.saidRedoing : words.saidUndoing)(working.map((file) => file.name));
    } else {
      const gone = files.filter((file) => file.undone && !heard.back.includes(fileKey(file)));
      const returned = files.filter((file) => !file.undone && heard.back.includes(fileKey(file)));
      line = '';
      if (writing && files.length > heard.count && inHand) line = words.saidWriting(inHand.name);
      else if (state === 'done' && heard.state === 'writing') line = words.saidDone(live.length);
      else if (gone.length > 1 && allBack) line = words.saidAllBack(files.length);
      else if (gone.length) line = words.saidBack(gone.map((file) => file.name));
      else if (returned.length > 1 && returned.length === files.length) line = words.saidAllRedone(files.length);
      else if (returned.length) line = words.saidRedone(returned.map((file) => file.name));
      settled = undoneKeys;
    }
    setHeard({ snapshot, state, count: files.length, back: settled, busy: working.length > 0, line });
  }

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    held.current = event.target;
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    // A control folded shut loses focus too: that is not the person leaving the card.
    if (event.target.isConnected && event.target.closest('[inert]') === null) held.current = null;
  };

  // A control that folds away takes focus to the line that says what happened, never to the page.
  useLayoutEffect(() => {
    const card = root.current;
    const was = held.current;
    if (!card || still || !was) return;
    if (was.isConnected && was.closest('[inert]') === null) return;
    const active = document.activeElement;
    if (active && active !== document.body && !card.contains(active)) return;
    const target = backSaid && !allBack ? backLine.current : said.current;
    target?.focus({ preventScroll: true });
  }, [backSaid, allBack, state, still]);

  const added = live.reduce((sum, file) => sum + countsOf(file)[0], 0);
  const removed = live.reduce((sum, file) => sum + countsOf(file)[1], 0);

  // Each column of counts is as wide as its widest entry, measured, so the figures line up down the list.
  const list = useRef<HTMLUListElement>(null);
  const [columns, setColumns] = useState<[number, number] | null>(null);
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const measure = () => {
      const widths: [number, number] = [0, 0];
      box.querySelectorAll<HTMLElement>('.fe-count-in').forEach((count) => {
        const column = count.dataset.column === '1' ? 1 : 0;
        widths[column] = Math.max(widths[column], Math.ceil(count.getBoundingClientRect().width));
      });
      setColumns((last) => (last && last[0] === widths[0] && last[1] === widths[1] ? last : widths));
    };
    measure();
    if (still) return;
    const watch = new ResizeObserver(measure);
    box.querySelectorAll('.fe-count-in').forEach((count) => watch.observe(count));
    return () => watch.disconnect();
  }, [files, still]);

  return (
    <div
      ref={root}
      className="fe"
      data-state={allBack ? 'undone' : state}
      data-still={still}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={holdOnce}
    >
      <CornerGlow on={writing} />
      <div className="fe-head">
        <div ref={said} className="fe-said" tabIndex={-1}>
          <Shimmer on={writing || working.length > 0} className="fe-title">
            {allBack ? (
              <span key="undone" className="fe-swap">
                {words.undone}
              </span>
            ) : working.length ? (
              words.line(
                <span key={redoing ? 'redoing' : 'undoing'} className="fe-swap">
                  {redoing ? words.redoing : words.undoing}
                </span>,
                <RollingNumber value={String(working.length)} />,
                words.files(working.length),
              )
            ) : (
              words.line(
                <span key={writing ? 'editing' : 'edited'} className="fe-swap">
                  {writing ? words.editing : words.edited}
                </span>,
                <RollingNumber value={String(live.length)} />,
                words.files(live.length),
              )
            )}
          </Shimmer>
          <div className="fe-detail">
            {allBack ? (
              <span key="back" className="fe-swap">
                {words.allBack(files.length)}
              </span>
            ) : (
              <>
                <span className="fe-totals">
                  <span data-kind="added" data-zero={added === 0}>
                    <RollingNumber value={words.added(added)} />
                  </span>
                  <span data-kind="removed" data-zero={removed === 0}>
                    <RollingNumber value={words.removed(removed)} />
                  </span>
                </span>
                {detail && <span className="fe-where">{detail}</span>}
              </>
            )}
          </div>
        </div>
        {/* One key, pinned to the end: Undo all, then Redo once every file is back. Not there while the agent writes.
            Busy while files are put back or written again; the line under the card says so, so the key says nothing. */}
        <div className="fe-head-key" data-shown={!writing} inert={writing}>
          <Button
            size="small"
            busy={working.length > 0}
            busyLabel=""
            onClick={(event) =>
              press(event, () => (allBack ? onRedo?.(files) : onUndo?.(live.filter((file) => !file.work))))
            }
          >
            <span key={allBack ? 'redo' : 'undo'} className="kit-button-face fe-swap">
              {allBack ? <Redo2 aria-hidden /> : <Undo2 aria-hidden />}
              {allBack ? words.redo : words.undoAll}
            </span>
          </Button>
        </div>
      </div>

      <ul
        ref={list}
        className="fe-list"
        aria-busy={working.length > 0 || undefined}
        style={
          columns ? ({ '--fe-col-0': `${columns[0]}px`, '--fe-col-1': `${columns[1]}px` } as CSSProperties) : undefined
        }
      >
        {files.map((file, index) => {
          const key = fileKey(file);
          const [plus, minus] = countsOf(file);
          const panel = `${id}-${index}`;
          const busy = file === inHand || file.work === 'now';
          const gone = Boolean(file.undone) && !file.work;
          const isOpen = opened.at.has(key) && !gone;
          return (
            <li
              key={key}
              className="fe-item"
              data-back={gone}
              inert={gone}
              style={{ '--fe-i': index } as CSSProperties}
            >
              <div className="fe-item-in">
                <button
                  type="button"
                  className="fe-row"
                  aria-expanded={isOpen}
                  aria-controls={panel}
                  aria-label={words.fileLabel(file.name, file.folder ?? '', plus, minus, Boolean(file.made))}
                  data-open={isOpen}
                  data-work={file.work}
                  onClick={() => toggle(key)}
                >
                  <span className="fe-mark" data-busy={busy}>
                    {busy ? <Spinner size={16} /> : isText(file) ? <DocIcon /> : <CodeFileIcon />}
                  </span>
                  <span className="fe-name">
                    <span className="fe-file">{file.name}</span>
                    {file.folder && <span className="fe-folder">{file.folder}</span>}
                  </span>
                  <span className="fe-count" data-kind="added" data-zero={plus === 0}>
                    <span className="fe-count-in" data-column="0">
                      <RollingNumber value={words.added(plus)} />
                    </span>
                  </span>
                  <span className="fe-count" data-kind={file.made ? 'made' : 'removed'} data-zero={minus === 0}>
                    <span className="fe-count-in" data-column="1">
                      {file.made ? words.made : <RollingNumber value={words.removed(minus)} />}
                    </span>
                  </span>
                  <ChevronDown className="fe-chevron" aria-hidden />
                </button>

                <div id={panel} className="fe-open" data-open={isOpen} inert={!isOpen}>
                  <div className="fe-open-in">
                    <Diff
                      file={file}
                      fileAt={key}
                      words={words}
                      runs={runs}
                      onRun={(run) => setRuns({ ...runs, [run]: !runs[run] })}
                      panel={panel}
                    />
                    {file !== inHand && !file.work && !file.undone && (
                      <div className="fe-file-keys">
                        <UndoFile
                          label={words.undoFile}
                          onUndo={(event) => {
                            // The key folds away with the lines; the row it sits under keeps focus while the file goes back.
                            event.currentTarget.closest('.fe-item')?.querySelector<HTMLElement>('.fe-row')?.focus();
                            toggle(key);
                            return onUndo?.([file]);
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Some files put back, not all: one line says which, with Redo at its end. */}
      <div className="fe-fold" data-open={back.length > 0 && !allBack} inert={back.length === 0 || allBack}>
        <div className="fe-fold-in">
          <div className="fe-back">
            <div ref={backLine} className="fe-back-said" tabIndex={-1}>
              {lastBack.length > 0 && words.back(lastBack)}
            </div>
            <Button size="small" onClick={(event) => pressLine(event, () => onRedo?.(back))}>
              <Redo2 aria-hidden />
              {words.redo}
            </Button>
          </div>
        </div>
      </div>

      <span className="fe-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** The key under a file's lines. Each file has its own, so putting back one never waits on another. */
function UndoFile({
  label,
  onUndo,
}: {
  label: string;
  onUndo: (event: MouseEvent<HTMLButtonElement>) => void | Promise<unknown>;
}) {
  const press = usePress();
  return (
    <Button size="small" onClick={(event) => press(event, () => onUndo(event))}>
      <Undo2 aria-hidden />
      {label}
    </Button>
  );
}

/** A file's lines, under its row: what came in, what went, and what was left alone folded away. */
function Diff({
  file,
  fileAt,
  words,
  runs,
  onRun,
  panel,
}: {
  file: EditedFile;
  fileAt: string;
  words: Words;
  runs: Record<string, boolean>;
  onRun: (run: string) => void;
  panel: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // A long file scrolls inside its box, and fades at the foot only while there is more below.
  const [more, setMore] = useState(false);
  useEffect(() => {
    const box = scroller.current;
    const lines = content.current;
    if (!box || !lines) return;
    const measure = () => setMore(box.scrollTop + box.clientHeight < box.scrollHeight - 1);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    watch.observe(lines);
    box.addEventListener('scroll', measure, { passive: true });
    return () => {
      watch.disconnect();
      box.removeEventListener('scroll', measure);
    };
  }, []);

  return (
    <div
      className="fe-diff"
      role="group"
      aria-label={file.name}
      data-more={more}
      style={{ '--fe-digits': digitsOf(file) } as CSSProperties}
    >
      <div ref={scroller} className="fe-diff-scroll">
        <div ref={content}>
          {file.lines.map((line, index) => {
            if (line.kind !== 'unchanged') return <Line key={index} line={line} words={words} />;
            const run = `${fileAt}:${index}`;
            const open = Boolean(runs[run]);
            return (
              <div key={index}>
                <button
                  type="button"
                  className="fe-more"
                  aria-expanded={open}
                  aria-controls={`${panel}-${index}`}
                  onClick={() => onRun(run)}
                >
                  <ChevronDown aria-hidden />
                  {words.unchanged(line.lines.length, open)}
                </button>
                <div id={`${panel}-${index}`} className="fe-lines" data-open={open} inert={!open}>
                  <div className="fe-lines-in">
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
  );
}

function Line({ line, words }: { line: Exclude<DiffLine, { kind: 'unchanged' }>; words: Words }) {
  const lead = leadOf(line.text);
  return (
    <div className="fe-line" data-kind={line.kind}>
      <span className="fe-num" aria-hidden>
        {line.kind === 'removed' ? '' : line.at}
      </span>
      <span className="fe-sign" aria-hidden>
        {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ''}
      </span>
      <span className="fe-text" style={{ '--fe-lead': lead } as CSSProperties}>
        {line.kind !== 'kept' && (
          <span className="fe-sr">{line.kind === 'added' ? words.addedLine : words.removedLine} </span>
        )}
        {line.kind === 'removed' ? (
          <>
            {line.text.slice(0, lead)}
            <span className="fe-gone">{line.text.slice(lead)}</span>
          </>
        ) : (
          line.text
        )}
      </span>
    </div>
  );
}

function isText(file: EditedFile) {
  return file.kind ? file.kind === 'text' : TEXT_ENDINGS.test(file.name);
}

/** The spaces a line starts with: a wrapped line goes on two characters in from where its code starts. */
function leadOf(text: string) {
  return text.length - text.trimStart().length;
}

/** Lines added and taken out. A run of unchanged lines counts as neither. */
function countsOf(file: EditedFile): [number, number] {
  let added = 0;
  let removed = 0;
  for (const line of file.lines) {
    if (line.kind === 'added') added += 1;
    if (line.kind === 'removed') removed += 1;
  }
  return [added, removed];
}

/** Digits in the file's largest line number, so its number column keeps one width. */
function digitsOf(file: EditedFile) {
  let most = 1;
  for (const line of file.lines) {
    if (line.kind === 'unchanged') most = Math.max(most, line.from + line.lines.length - 1);
    else if (line.kind !== 'removed') most = Math.max(most, line.at);
  }
  return String(most).length;
}
