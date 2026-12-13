'use client';

import { ChevronDown, Download } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';

import { DocIcon, SheetIcon } from '@/parts/kit/icons';
import { holdOnce, usePress } from '@/parts/kit/ui';
import './file-made.css';

/** One sheet of the file, or one page of a document: its name and a table of what is on it, as the app writes it. */
export interface FileSheet {
  /** "Costs by lane". */
  name: string;
  columns: string[];
  rows: string[][];
  /** A last row under a hairline, in medium: "Total", "212", "€56,611". */
  total?: string[];
  /** How each column lines up. The first starts at the left and the rest end at the right, unless said here. */
  align?: ('start' | 'end')[];
  /** Each column's share of the width. The first takes 1.5 and the rest 1, unless said here. */
  widths?: number[];
}

/** Being made, made, or stopped before it was finished. */
export type FileState = 'making' | 'ready' | 'failed';

export interface FileMadeProps {
  /** The file's name with its extension: "Halden-Freight-Q3-costs.xlsx". */
  name: string;
  /** Picks the mark: a grid for a spreadsheet, a page for a document. */
  kind?: 'sheet' | 'doc';
  /** What the file is, as the app writes it: "Spreadsheet, 3 sheets, 48 KB". */
  detail: string;
  /** What is in it, for the preview. The first rows of the first sheet show before anyone opens anything. */
  sheets: FileSheet[];
  state: FileState;
  /** Where the making is, and where it stopped if it failed: sheet 2 of 3. */
  progress?: { at: number; of: number };
  /** Why it stopped, in a few words: "Billing didn’t answer." */
  reason?: string;
  /** The larger preview, opened in place. The page owns it. */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  /** True for a moment once the download has started: the key says so, then the page sets it back. */
  downloaded?: boolean;
  /** Return the request, here or from the two below, and the key takes no second press until it has settled. */
  onDownload?: () => void | Promise<unknown>;
  /** Opens the file in its own app. */
  onOpen?: () => void | Promise<unknown>;
  onRetry?: () => void | Promise<unknown>;
  /** Draws one moment with no motion, for a picture or a docs page. */
  still?: boolean;
  words?: Partial<typeof WORDS>;
}

const WORDS = {
  making: 'Making the file',
  sheetOf: (at: number, of: number) => `sheet ${at} of ${of}`,
  stopped: (at: number, of: number) => `Stopped at sheet ${at} of ${of}`,
  failed: 'Couldn’t finish the file.',
  retry: 'Try again',
  open: 'Open',
  download: 'Download',
  downloaded: 'Downloaded',
  preview: 'Preview',
  closePreview: 'Close preview',
  /** The name of a sheet's tab to a screen reader. */
  sheetLabel: (name: string) => `Sheet: ${name}`,
  /** Read once on each change. */
  saidMaking: (name: string) => `Making ${name}.`,
  saidReady: (name: string, detail: string) => `${name} is ready. ${detail}.`,
  saidFailed: (reason: string) => `Couldn’t finish the file. ${reason}`.trim(),
  saidOpen: (sheet: string) => `Preview open: ${sheet}.`,
  saidClosed: 'Preview closed.',
  saidSheet: (sheet: string) => `Showing ${sheet}.`,
  saidDownloaded: (name: string) => `${name} downloaded.`,
};

type Words = typeof WORDS;

/** Rows the closed preview shows: enough to tell what the sheet holds, few enough to stay a glance. */
const FIRST = 3;
/** How wide the soft edge of the sheets' names is, in px: the same as --fl-fade-start and --fl-fade-end. */
const EDGE = 28;

/**
 * A file the agent made, handed over: what it is and what is in it before anyone opens it, a preview that opens in
 * place, and the keys to download it or open it in its own app.
 */
export function FileMade({
  name,
  kind = 'sheet',
  detail,
  sheets,
  state,
  progress = { at: 1, of: 1 },
  reason = '',
  open = false,
  onToggle,
  downloaded = false,
  onDownload,
  onOpen,
  onRetry,
  still = false,
  words: ownWords,
}: FileMadeProps) {
  const words: Words = { ...WORDS, ...ownWords };
  const ready = state === 'ready';
  const showing = ready && open;
  const [at, setAt] = useState(0);
  const sheet = sheets[Math.min(at, sheets.length - 1)] ?? { name: '', columns: [], rows: [] };
  const Mark = kind === 'doc' ? DocIcon : SheetIcon;

  const root = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);

  // Said once on a change, never on the first draw.
  const snapshot = `${state}|${showing}|${at}|${downloaded}`;
  const [heard, setHeard] = useState({ snapshot, state, showing, at, downloaded, line: '' });
  if (heard.snapshot !== snapshot) {
    let line = '';
    if (state !== heard.state) {
      if (state === 'making') line = words.saidMaking(name);
      else if (state === 'ready') line = words.saidReady(name, detail);
      else line = words.saidFailed(reason);
    } else if (downloaded && !heard.downloaded) line = words.saidDownloaded(name);
    else if (showing !== heard.showing) line = showing ? words.saidOpen(sheet.name) : words.saidClosed;
    else if (at !== heard.at) line = words.saidSheet(sheet.name);
    setHeard({ snapshot, state, showing, at, downloaded, line });
  }

  // Try again leaves with the failure: focus goes to the file's name, never to the page.
  const was = useRef(state);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = state;
    const card = root.current;
    if (!card || still || before !== 'failed' || state !== 'making') return;
    const active = document.activeElement;
    if (active && active !== document.body && (!card.contains(active) || active.closest('[inert]') === null)) return;
    nameRef.current?.focus({ preventScroll: true });
  }, [state, still]);

  // The preview is as tall as the sheet shown: every row is one height, so the room is a count of rows and eases to
  // each sheet's own. A tab moves it on the drawer's short beat; the chevron on the fold's.
  const all = sheet.rows.length + (sheet.total ? 1 : 0);
  const shown = Math.min(FIRST, sheet.rows.length);
  const more = all > shown;
  const [moved, setMoved] = useState({ showing, by: 'fold' });
  if (moved.showing !== showing) setMoved({ showing, by: 'fold' });
  const pick = (index: number) => {
    setAt(index);
    setMoved({ showing, by: 'tab' });
  };
  const fill = (index: number) => ({ '--fl-i': index }) as CSSProperties;

  // Download has its guard and the white key, Open or Try again, has its own: a slow download never holds up Open.
  // Download turns into Downloaded and back, and the preview's key into Close preview and back: each turn is a new key.
  const take = usePress(`${state}|${downloaded}`);
  const go = usePress(state);
  const fold = usePress(showing);

  const openFromRows = (event: MouseEvent<HTMLDivElement>) => {
    if (!more || open || (event.target instanceof Element && event.target.closest('button'))) return;
    onToggle?.(true);
  };

  return (
    <div ref={root} className="fl" data-state={state} data-still={still} onKeyDown={holdOnce}>
      <div className="fl-head fl-fill" style={fill(0)}>
        <span className="fl-mark" aria-hidden>
          <Mark />
        </span>
        <div className="fl-words">
          <div ref={nameRef} className="fl-name" tabIndex={-1}>
            {name}
          </div>
          <div key={state} className="fl-detail">
            {state === 'making' ? (
              <>
                <span className="fl-working">{words.making}</span>
                {', '}
                <Figure text={words.sheetOf(progress.at, progress.of)} />
              </>
            ) : state === 'failed' ? (
              words.stopped(progress.at, progress.of)
            ) : (
              detail
            )}
          </div>
        </div>
      </div>

      {/* Made, the preview and the keys open under the name. Nothing stands in for them while the file is being made. */}
      <div className="fl-fold" data-open={ready} inert={!ready}>
        <div className="fl-fold-in">
          <div className="fl-pane fl-fill" data-open={showing} style={fill(1)}>
            <div className="fl-pane-head">
              <Tabs sheets={sheets} at={at} words={words} onPick={pick} still={still} />
              {/* A sheet that shows whole has nothing more to open: the key steps away rather than do nothing. */}
              <button
                type="button"
                className="fl-icon fl-tip"
                data-gone={!more}
                tabIndex={more ? undefined : -1}
                aria-hidden={!more || undefined}
                data-tip={showing ? words.closePreview : words.preview}
                aria-label={showing ? words.closePreview : words.preview}
                aria-expanded={showing}
                onClick={(event) => fold(event, () => onToggle?.(!open))}
              >
                <ChevronDown aria-hidden />
              </button>
            </div>

            <div
              className="fl-table"
              role="table"
              aria-label={sheet.name}
              data-more={more}
              style={
                {
                  '--fl-cols': columnsOf(sheet, sheet.columns.length),
                  '--fl-cols-narrow': columnsOf(sheet, 3),
                } as CSSProperties
              }
              onClick={openFromRows}
            >
              <div key={`head-${at}`} className="fl-row fl-sheet" role="row" data-head="true">
                {sheet.columns.map((cell, index) => (
                  <Cell key={index} sheet={sheet} index={index} text={cell} head />
                ))}
              </div>
              <div className="fl-body" data-by={moved.by} style={{ '--fl-n': showing ? all : shown } as CSSProperties}>
                <div className="fl-body-in">
                  <div key={at} className="fl-sheet">
                    {sheet.rows.slice(0, FIRST).map((row, index) => (
                      <Row key={index} sheet={sheet} cells={row} />
                    ))}
                    <div className="fl-more-rows" data-open={showing} inert={!showing}>
                      {sheet.rows.slice(FIRST).map((row, index) => (
                        <Row key={index} sheet={sheet} cells={row} />
                      ))}
                      {sheet.total && <Row sheet={sheet} cells={sheet.total} total />}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="fl-keys fl-fill" style={fill(2)}>
            {/* Download says it happened by turning its arrow into a check for a moment. It never greys. */}
            <button type="button" className="fl-key" onClick={(event) => take(event, () => onDownload?.())}>
              <span key={downloaded ? 'done' : 'rest'} className="fl-swap">
                {downloaded ? (
                  <svg className="fl-tick" viewBox="0 0 16 16" aria-hidden>
                    <path className="fl-check" d="M3.6 8.3l2.7 2.7 5.6-5.9" />
                  </svg>
                ) : (
                  <Download aria-hidden />
                )}
                {downloaded ? words.downloaded : words.download}
              </span>
            </button>
            <button type="button" className="fl-key" data-main="true" onClick={(event) => go(event, () => onOpen?.())}>
              {words.open}
            </button>
          </div>
        </div>
      </div>

      {/* Stopped: one red line says so and why, and one key makes it again. */}
      <div className="fl-fold" data-open={state === 'failed'} inert={state !== 'failed'}>
        <div className="fl-fold-in">
          <p className="fl-note">
            <svg className="fl-fail" viewBox="0 0 18 18" aria-hidden>
              <circle className="fl-fail-disc" cx="9" cy="9" r="8" />
              <path className="fl-fail-ink" d="M9 4.9v4.7" />
              <path className="fl-fail-ink" d="M8.7 12.4a.3.3 0 1 0 .6 0a.3.3 0 1 0 -.6 0" />
            </svg>
            <span>
              <span className="fl-note-strong">{words.failed}</span>
              {reason && <> {reason}</>}
            </span>
          </p>
          <div className="fl-keys" data-one="true">
            <button type="button" className="fl-key" data-main="true" onClick={(event) => go(event, () => onRetry?.())}>
              {words.retry}
            </button>
          </div>
        </div>
      </div>

      <span className="fl-sr" role="status">
        {heard.line}
      </span>
    </div>
  );
}

/** The sheets' names along the top of the preview: what is in the file, said before it is opened. */
function Tabs({
  sheets,
  at,
  words,
  onPick,
  still,
}: {
  sheets: FileSheet[];
  at: number;
  words: Words;
  onPick: (index: number) => void;
  still: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);
  // Which edges have more names past them. Each gets a soft fade.
  const [more, setMore] = useState({ start: false, end: false });

  const read = useCallback(() => {
    const box = track.current;
    if (!box) return;
    const start = box.scrollLeft > 1;
    const end = box.scrollWidth - box.clientWidth - box.scrollLeft > 1;
    setMore((old) => (old.start === start && old.end === end ? old : { start, end }));
  }, []);

  // The raised thumb sits under the picked name, measured, since the names are not one width.
  const names = sheets.map((item) => item.name).join('\n');
  useLayoutEffect(() => {
    const box = track.current;
    if (!box) return;
    const measure = () => {
      const picked = box.querySelectorAll<HTMLElement>('.fl-tab')[at];
      if (picked) setThumb({ left: picked.offsetLeft, width: picked.offsetWidth });
      read();
    };
    measure();
    if (still) return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [at, still, names, read]);

  // A picked name half under a soft edge comes clear of it. One already in full view stays where it is, so the names
  // next to it are still where the person saw them.
  useLayoutEffect(() => {
    const box = track.current;
    const picked = box?.querySelectorAll<HTMLElement>('.fl-tab')[at];
    if (!box || !picked) return;
    const from = box.scrollLeft;
    const most = box.scrollWidth - box.clientWidth;
    const start = picked.offsetLeft - EDGE;
    const end = picked.offsetLeft + picked.offsetWidth + EDGE - box.clientWidth;
    const to = Math.round(Math.min(most, Math.max(0, start < from ? start : end > from ? end : from)));
    if (Math.abs(to - from) < 1) return;
    const calm = still || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left: to, behavior: calm ? 'instant' : 'smooth' });
  }, [at, still]);

  if (sheets.length < 2) {
    return <div className="fl-tabs-one">{sheets[0]?.name}</div>;
  }

  return (
    <div
      ref={track}
      className="fl-tabs"
      data-measured={thumb !== null}
      data-start={more.start}
      data-end={more.end}
      style={thumb ? ({ '--fl-x': `${thumb.left}px`, '--fl-w': `${thumb.width}px` } as CSSProperties) : undefined}
      onScroll={read}
    >
      {sheets.map((item, index) => (
        <button
          key={item.name}
          type="button"
          className="fl-tab"
          aria-pressed={index === at}
          aria-label={words.sheetLabel(item.name)}
          onClick={() => onPick(index)}
        >
          {item.name}
        </button>
      ))}
    </div>
  );
}

function Row({ sheet, cells, total = false }: { sheet: FileSheet; cells: string[]; total?: boolean }) {
  return (
    <div className="fl-row" role="row" data-total={total || undefined}>
      {cells.map((cell, index) => (
        <Cell key={index} sheet={sheet} index={index} text={cell} />
      ))}
    </div>
  );
}

function Cell({ sheet, index, text, head = false }: { sheet: FileSheet; index: number; text: string; head?: boolean }) {
  const align = sheet.align?.[index] ?? (index === 0 ? 'start' : 'end');
  return (
    <span className="fl-cell" role={head ? 'columnheader' : 'cell'} data-col={index} data-align={align}>
      {text}
    </span>
  );
}

/** The first column takes more room, as it holds the names. A narrow card keeps the first three columns. */
function columnsOf(sheet: FileSheet, most: number) {
  return sheet.columns
    .slice(0, most)
    .map((_, index) => `minmax(0, ${sheet.widths?.[index] ?? (index === 0 ? 1.5 : 1)}fr)`)
    .join(' ');
}

/** Words in which only the characters that changed roll, like a counter. A screen reader reads them whole. */
function Figure({ text }: { text: string }) {
  const [roll, setRoll] = useState({ text, gone: text, turn: 0 });
  if (roll.text !== text) {
    setRoll({ text, gone: roll.text, turn: roll.turn + 1 });
  }
  const chars = Array.from(text);
  const old = Array.from(roll.gone);
  return (
    <span className="fl-figure">
      <span className="fl-sr">{text}</span>
      <span className="fl-chars" aria-hidden>
        {chars.map((char, index) => {
          const fromRight = chars.length - 1 - index;
          const was = old[old.length - 1 - fromRight];
          const changed = roll.turn > 0 && char !== was;
          return (
            <span key={fromRight} className="fl-char">
              {changed && was && (
                <span key={`gone-${roll.turn}`} className="fl-roll-gone">
                  {was}
                </span>
              )}
              <span key={changed ? `now-${roll.turn}` : 'still'} className={changed ? 'fl-roll-now' : undefined}>
                {char}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
