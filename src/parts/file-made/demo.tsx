'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { FileMade, type FileSheet, type FileState } from './file-made';

import './demo.css';

const QUESTION = 'Put Halden Freight’s Q3 costs in a spreadsheet I can send to Dana.';
const LINE = 'I’m putting the Q3 costs into one spreadsheet, with a sheet that says where each number came from.';

const NAME = 'Halden-Freight-Q3-costs.xlsx';
const DETAIL = 'Spreadsheet, 3 sheets, 48 KB';
const REASON = 'Billing didn’t answer.';

const SHEETS: FileSheet[] = [
  {
    name: 'Costs by lane',
    columns: ['Lane', 'Trips', 'Cost', 'Per trip'],
    rows: [
      ['North loop', '42', '€18,460', '€439.52'],
      ['Coast run', '31', '€12,281', '€396.16'],
      ['Harbour shuttle', '58', '€9,871', '€170.19'],
      ['Inland freight', '17', '€8,947', '€526.29'],
      ['City drops', '64', '€7,052', '€110.19'],
    ],
    total: ['Total', '212', '€56,611', '€267.03'],
  },
  {
    name: 'Fuel',
    columns: ['Month', 'Litres', 'Cost', 'Per litre'],
    rows: [
      ['July', '14,200', '€22,152', '€1.56'],
      ['August', '15,100', '€23,707', '€1.57'],
      ['September', '13,800', '€21,252', '€1.54'],
    ],
    total: ['Total', '43,100', '€67,111', '€1.56'],
  },
  {
    name: 'Notes',
    columns: ['Figure', 'Where it came from'],
    rows: [
      ['Lane costs', '38 invoices, July to September'],
      ['Fuel', 'Fuel card statements'],
      ['Per trip', 'Cost divided by trips'],
    ],
    align: ['start', 'start'],
    widths: [1, 2],
  },
];

/** Typing speed of the agent: characters per beat, and the beat in ms. */
const TYPE_CHARS = 2;
const TYPE_MS = 22;
const LEAD = 600;
/** The card comes this long after the line is out. */
const CARD_AFTER = 260;
/** How long each sheet takes to make. */
const SHEET_MS = 950;
/** How long the download key says so. */
const DOWNLOADED_MS = 2400;

interface Frame {
  /** How much of the agent's line is out. */
  out: number;
  card: boolean;
  state: FileState;
  at: number;
  open: boolean;
  downloaded: boolean;
}

const START: Frame = { out: 0, card: false, state: 'making', at: 1, open: false, downloaded: false };
const WHOLE: Frame = { ...START, out: LINE.length, card: true, state: 'ready', at: 3 };
/** The preview film starts from a made file, with the line still to type. */
const MADE: Frame = { ...WHOLE, out: 0, card: false };

const STATES: Record<string, Frame> = {
  making: { ...WHOLE, state: 'making', at: 2 },
  ready: WHOLE,
  preview: { ...WHOLE, open: true },
  downloaded: { ...WHOLE, downloaded: true },
  failed: { ...WHOLE, state: 'failed', at: 2 },
};

/** The preview film, once the card is whole: the preview opens, then the other two sheets are looked at. */
const OPEN_AT = 1100;
const FUEL_AT = 2500;
const NOTES_AT = 3700;

export function FileMadeDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
}: {
  /** "play", or one state: "making", "ready", "preview", "downloaded", "failed". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "make" (and plain play) makes the file sheet by sheet; "preview" opens the preview and goes through its sheets. */
  auto?: string;
  /** "card" draws the card alone, with no chat round it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
}) {
  const alone = variant === 'card';
  const state = STATES[view] ?? null;
  const previewing = auto === 'preview';
  const first = state ?? (alone ? WHOLE : previewing ? MADE : START);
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

  /** Makes the file sheet by sheet, from the first, then hands it over. */
  const make = useCallback(
    (from: number) => {
      put({ ...now.current, state: 'making', at: 1, open: false, downloaded: false });
      for (let sheet = 2; sheet <= SHEETS.length; sheet += 1) {
        later(from + (sheet - 1) * SHEET_MS, () => put({ ...now.current, at: sheet }));
      }
      later(from + SHEETS.length * SHEET_MS, () => put({ ...now.current, state: 'ready' }));
    },
    [later, put],
  );

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;

    // The line is typed, then the card comes under it.
    const beats = alone ? 0 : Math.ceil(LINE.length / TYPE_CHARS);
    for (let beat = 1; beat <= beats; beat += 1) {
      later(LEAD + beat * TYPE_MS, () => put({ ...now.current, out: Math.min(LINE.length, beat * TYPE_CHARS) }));
    }
    const ready = alone ? 0 : LEAD + beats * TYPE_MS + CARD_AFTER;
    if (!alone) later(ready, () => put({ ...now.current, card: true }));

    if (previewing) {
      later(ready + OPEN_AT, () => press('.fl-icon'));
      later(ready + FUEL_AT, () => press('.fl-tab:nth-child(2)'));
      later(ready + NOTES_AT, () => press('.fl-tab:nth-child(3)'));
    } else if (!alone) {
      later(ready, () => make(0));
    }
    return clear;

    function press(selector: string) {
      stage.current?.querySelector<HTMLElement>(selector)?.click();
    }
  }, [first, state, nonce, alone, previewing, clear, later, put, make]);

  const still = Boolean(state) && frozen;
  const typing = frame.out < LINE.length;

  return (
    <div key={shot} ref={stage} className="fld" data-alone={alone} data-still={still}>
      {!alone && <div className="fld-user">{QUESTION}</div>}
      {/* One agent turn: its line and its card, held close together. */}
      <div className="fld-turn">
        {!alone && frame.out > 0 && (
          <p className="fld-say">
            {LINE.slice(0, frame.out)}
            {typing && (
              <>
                <span className="fld-caret" />
                <span className="fld-untyped" aria-hidden>
                  {LINE.slice(frame.out)}
                </span>
              </>
            )}
          </p>
        )}
        {frame.card && (
          <FileMade
            name={NAME}
            detail={DETAIL}
            sheets={SHEETS}
            state={frame.state}
            progress={{ at: frame.at, of: SHEETS.length }}
            reason={REASON}
            open={frame.open}
            onToggle={(open) => put({ ...now.current, open })}
            downloaded={frame.downloaded}
            onDownload={() => {
              put({ ...now.current, downloaded: true });
              later(DOWNLOADED_MS, () => put({ ...now.current, downloaded: false }));
            }}
            onRetry={() => {
              clear();
              make(0);
            }}
            still={still}
          />
        )}
      </div>
    </div>
  );
}
