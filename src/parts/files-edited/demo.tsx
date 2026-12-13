'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { FilesEdited, fileKey, type EditedFile, type FilesEditedState } from './files-edited';

import './demo.css';

const QUESTION = 'Domains set up with a CNAME stay on “Pending”. Can you fix it?';
const LINE =
  'The check only read the A record, so a CNAME never counted. It reads both now, and the screen names the record that is missing.';

const DETAIL = 'calder-sites on main';

const FILES: EditedFile[] = [
  {
    name: 'domain-check.ts',
    folder: 'src/lib',
    lines: [
      { kind: 'kept', at: 1, text: "import { lookup } from './dns';" },
      { kind: 'added', at: 2, text: "import { recordFor } from './records';" },
      { kind: 'unchanged', from: 3, lines: ['', '/** Where a customer’s domain must point. */'] },
      { kind: 'kept', at: 5, text: "export const IP = '203.0.113.9';" },
      { kind: 'added', at: 6, text: "export const HOST = 'edge.caldersites.example';" },
      { kind: 'kept', at: 7, text: '' },
      { kind: 'kept', at: 8, text: 'export async function check(name: string) {' },
      { kind: 'kept', at: 9, text: "  const a = await lookup(name, 'A');" },
      { kind: 'removed', text: '  return { live: a.includes(IP) };' },
      { kind: 'added', at: 10, text: '  if (a.includes(IP)) return { live: true };' },
      { kind: 'added', at: 11, text: "  const c = await lookup(name, 'CNAME');" },
      { kind: 'added', at: 12, text: '  if (c.includes(HOST)) return { live: true };' },
      { kind: 'added', at: 13, text: '  return { live: false, add: recordFor(name) };' },
      { kind: 'kept', at: 14, text: '}' },
    ],
  },
  {
    name: 'connected-domain.tsx',
    folder: 'src/screens',
    lines: [
      {
        kind: 'unchanged',
        from: 1,
        lines: ["import { Pill } from '../ui';", "import { useDomain } from './use-domain';", ''],
      },
      { kind: 'kept', at: 4, text: 'export function DomainStatus() {' },
      { kind: 'kept', at: 5, text: '  const status = useDomain();' },
      { kind: 'removed', text: '  if (!status.live) return <Pill>Pending</Pill>;' },
      { kind: 'added', at: 6, text: '  if (!status.live) {' },
      { kind: 'added', at: 7, text: '    return <Pill>Add {status.add} record</Pill>;' },
      { kind: 'added', at: 8, text: '  }' },
      { kind: 'kept', at: 9, text: '  return <Pill tone="done">Live</Pill>;' },
      { kind: 'kept', at: 10, text: '}' },
    ],
  },
  {
    name: 'dns-setup.tsx',
    folder: 'src/screens',
    lines: [
      { kind: 'kept', at: 1, text: "import { Copy, Record, Step } from '../ui';" },
      { kind: 'added', at: 2, text: "import { HOST } from '../lib/domain-check';" },
      {
        kind: 'unchanged',
        from: 3,
        lines: ['', 'export function WwwStep() {', '  return (', '    <Step title="Point www at us">'],
      },
      { kind: 'kept', at: 7, text: '      <Record type="CNAME" name="www" />' },
      { kind: 'removed', text: '      <Copy value="caldersites.example" />' },
      { kind: 'added', at: 8, text: '      <Copy value={HOST} />' },
      { kind: 'kept', at: 9, text: '    </Step>' },
      { kind: 'kept', at: 10, text: '  );' },
      { kind: 'kept', at: 11, text: '}' },
    ],
  },
  {
    name: 'domain-check.md',
    folder: 'docs',
    made: true,
    lines: [
      { kind: 'added', at: 1, text: '# Domain check' },
      { kind: 'added', at: 2, text: '' },
      { kind: 'added', at: 3, text: 'A domain is live when its A record points at' },
      { kind: 'added', at: 4, text: 'our IP, or its CNAME points at our HOST.' },
      { kind: 'added', at: 5, text: 'If not, the screen names the record to add.' },
    ],
  },
];

const ALL = FILES.map(fileKey);
const FIRST = ALL[0]!;
const NOTE = ALL[3]!;

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** Writing: a file's lines come in a few at a time, then a short breath before the next file. */
const STEP_LINES = 3;
const STEP_MS = 170;
const NEXT_FILE_MS = 260;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  state: FilesEditedState;
  /** Files on the card so far. */
  shown: number;
  /** Lines of the file in hand written so far, while the state is writing. */
  lines: number;
  back: string[];
  /** Files the app is putting back or writing again, in turn: the first is the one it is on. */
  queue: string[];
  open: string | null;
}

const START: Frame = { out: 0, card: false, state: 'writing', shown: 0, lines: 0, back: [], queue: [], open: null };
/** Alone on a gallery card, the writing film starts from the card with nothing on it yet. */
const EMPTY: Frame = { ...START, out: LINE.length, card: true };
const DONE: Frame = { ...START, out: LINE.length, card: true, state: 'done', shown: FILES.length };

const STATES: Record<string, Frame> = {
  writing: { ...DONE, state: 'writing', shown: 3, lines: 6 },
  done: DONE,
  open: { ...DONE, open: FIRST },
  undoing: { ...DONE, back: [FIRST], queue: ALL.slice(1) },
  'one-back': { ...DONE, back: [NOTE] },
  undone: { ...DONE, back: ALL },
  redoing: { ...DONE, back: ALL.slice(1), queue: ALL.slice(1) },
};

/** The films, once the card is done: open the first file; or open the note and put it back. */
const OPEN_AT = 900;
const NOTE_AT = 900;
const UNDO_AT = 2300;
/** How long the app takes over one file when it puts it back or writes it again. */
const WORK_MS = 520;

export function FilesEditedDemo({
  view,
  nonce,
  auto,
  variant,
  from,
  frozen = false,
}: {
  /** "play", or one state: "writing", "done", "open", "undoing", "one-back", "undone", "redoing". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "write" writes the files from the first; "open" opens the first file; "undo" opens the note and puts it back. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** On a gallery card: the still the film picks up from. */
  from?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  // Alone, a film starts from the card's still unless it is the writing film, which starts from an empty card.
  const writes = !state && (!alone || auto === 'write');
  const first = state ?? (writes ? (alone ? EMPTY : START) : (STATES[from ?? ''] ?? DONE));
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}-${variant ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  // Undo and Redo take a moment, one file after another: the first in the queue is the one in work.
  const finishOne = () => {
    const [done, ...rest] = now.current.queue;
    if (!done) return;
    const back = now.current.back.includes(done)
      ? now.current.back.filter((key) => key !== done)
      : [...now.current.back, done];
    put({ ...now.current, back, queue: rest });
    if (rest.length) later(WORK_MS, finishOne);
  };
  const take = (keys: string[]) => {
    const fresh = keys.filter((key) => !now.current.queue.includes(key));
    if (!fresh.length) return;
    const idle = now.current.queue.length === 0;
    put({ ...now.current, queue: [...now.current.queue, ...fresh] });
    if (idle) later(WORK_MS, finishOne);
  };

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    let at = 0;
    if (writes) {
      // The line is typed, then the card comes under it and the files are written one after another.
      const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
      for (let beat = 1; beat <= beats; beat += 1) {
        later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
      }
      at = alone ? 300 : LEAD + beats * TYPE_MS + CARD_AFTER;
      later(at, () => put({ ...now.current, card: true }));
      FILES.forEach((file, index) => {
        later(at, () => put({ ...now.current, shown: index + 1, lines: 0 }));
        for (let lines = STEP_LINES; lines < file.lines.length + STEP_LINES; lines += STEP_LINES) {
          at += STEP_MS;
          const upTo = Math.min(lines, file.lines.length);
          later(at, () => put({ ...now.current, lines: upTo }));
        }
        at += NEXT_FILE_MS;
      });
      later(at, () => put({ ...now.current, state: 'done' }));
    }

    if (auto === 'open') later(at + OPEN_AT, () => press('.fe-row'));
    if (auto === 'undo') {
      later(at + NOTE_AT, () => press('.fe-item:nth-child(4) .fe-row'));
      later(at + UNDO_AT, () => press('.fe-item:nth-child(4) .fe-file-keys .kit-button'));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, writes, nonce, auto, alone, clear, later, put]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;
  const files = FILES.slice(0, frame.shown).map((file, index) => {
    const key = fileKey(file);
    const turn = frame.queue.indexOf(key);
    return {
      ...file,
      lines: frame.state === 'writing' && index === frame.shown - 1 ? file.lines.slice(0, frame.lines) : file.lines,
      undone: frame.back.includes(key),
      work: turn === 0 ? ('now' as const) : turn > 0 ? ('next' as const) : undefined,
    };
  });

  return (
    <div key={shot} ref={stage} className="fed" data-alone={alone} data-still={still}>
      {!alone && <div className="fed-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="fed-turn">
        {!alone && frame.out > 0 && (
          <p className="fed-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="fed-caret" />
                <span className="fed-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <FilesEdited
            files={files}
            state={frame.state}
            detail={DETAIL}
            open={frame.open}
            onUndo={(gone) => take(gone.map(fileKey))}
            onRedo={(redone) => take(redone.map(fileKey))}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
