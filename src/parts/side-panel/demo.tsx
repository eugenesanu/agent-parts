'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { PromptBox } from '../prompt-box/prompt-box';
import { PanelCard, SidePanel, type PanelSection, type PanelVersion } from './side-panel';

import './demo.css';

type Block = { p: string } | { list: string[] } | { table: { head: string[]; rows: string[][] } };

interface Section {
  id: string;
  title: string;
  blocks: Block[];
}

const TITLE = 'Q3 board update';
const DETAIL = '5 sections';

const SUMMARY: Section = {
  id: 'summary',
  title: 'In short',
  blocks: [
    {
      p: 'Revenue was €184,200.00 in Q3, up 12% on Q2, and framing grew fastest. Costs rose with the new press, which now runs two shifts.',
    },
  ],
};
const REVENUE_TEXT = 'Print jobs still carry the studio. Framing doubled after the gallery partnership began in July.';
const REVENUE: Section = {
  id: 'revenue',
  title: 'Revenue',
  blocks: [
    { p: REVENUE_TEXT },
    {
      table: {
        head: ['Line', 'Q3'],
        rows: [
          ['Print jobs', '€121,400.00'],
          ['Framing', '€38,900.00'],
          ['Workshops', '€23,900.00'],
        ],
      },
    },
  ],
};
const REVENUE_Q2: Section = {
  id: 'revenue',
  title: 'Revenue',
  blocks: [
    { p: REVENUE_TEXT },
    {
      table: {
        head: ['Line', 'Q2', 'Q3'],
        rows: [
          ['Print jobs', '€116,800.00', '€121,400.00'],
          ['Framing', '€19,500.00', '€38,900.00'],
          ['Workshops', '€28,200.00', '€23,900.00'],
        ],
      },
    },
  ],
};
const COSTS: Section = {
  id: 'costs',
  title: 'Costs',
  blocks: [
    {
      p: 'Costs came to €151,600.00, up 18% on Q2. Most of the rise is the new press: €14,200.00 in lease payments, €6,100.00 to train two operators and €3,900.00 for the power a second shift uses.',
    },
    {
      p: 'Paper prices held steady, and the courier contract renewed at the same rate until next June. Staff costs grew by one part-time hire in framing.',
    },
  ],
};
const COSTS_SHORT: Section = {
  id: 'costs',
  title: 'Costs',
  blocks: [
    {
      p: 'Costs were €151,600.00, up 18% on Q2. Nearly all of the rise is the new press: its lease, two operators trained and the power for a second shift.',
    },
  ],
};
const PRESS: Section = {
  id: 'press',
  title: 'The new press',
  blocks: [
    {
      p: 'It has run since 4 August. Jobs that took two days now ship the next morning, and no large order has been turned away since. It should pay for itself by next September.',
    },
  ],
};
const BOARD: Section = {
  id: 'board',
  title: 'For the board',
  blocks: [
    {
      list: [
        'Approve a second operator for Q4.',
        'Agree €9,500.00 for the winter catalogue.',
        'Set a date for the March strategy day.',
      ],
    },
  ],
};

/** Every version, oldest first, and the section each later one rewrote. */
const DOCS: Section[][] = [
  [SUMMARY, REVENUE, COSTS, PRESS, BOARD],
  [SUMMARY, REVENUE_Q2, COSTS, PRESS, BOARD],
  [SUMMARY, REVENUE_Q2, COSTS_SHORT, PRESS, BOARD],
];
const CHANGED = [undefined, 'revenue', 'costs'];

interface Turn {
  ask: string;
  /** What the agent says back, typed. */
  line: string;
  /** How many characters of the line are out. */
  said: number;
  /** The version this turn makes, from 1. */
  makes?: number;
}

const TURNS: Turn[] = [
  {
    ask: 'Draft the Q3 update for the Okapi Print Studio board.',
    line: 'Here’s a first draft for the board.',
    said: 0,
    makes: 1,
  },
  {
    ask: 'Add Q2 beside Q3 in the revenue table.',
    line: 'Added Q2 beside Q3, so the growth shows.',
    said: 0,
    makes: 2,
  },
  { ask: 'Make the costs section shorter.', line: 'Here’s a shorter costs section.', said: 0, makes: 3 },
];
/** What the demo says to anything typed into the box. */
const REPLY = 'This page only shows the panel, so the document stays as it is.';

/** A table row arrives whole, and counts as this many characters of writing. */
const ROW = 16;
/** Typing speed of the agent's chat lines: characters per beat, and the beat in ms. */
const LINE_CHARS = 2;
const LINE_MS = 22;
/** Writing speed in the panel: characters per beat for a whole draft, and for a rewritten section, and the beat. */
const DOC_CHARS = 7;
const EDIT_CHARS = 3;
const WRITE_MS = 22;
/** The card comes after the line is out, and the panel opens a moment after the card. */
const CARD_AFTER = 260;
const OPEN_AFTER = 440;
/** The writing starts once the panel is mostly in. */
const WRITE_AFTER = 320;
/** The person types slower than the agent: one key every this many ms. */
const KEY_MS = 42;
/** Below this, the panel covers the chat. The part says the same. */
const NARROW = 720;
/** The card draws a part 440px wide. The scene is drawn this wide and shrunk to fit, inside a box the card measures. */
const TILE_WIDE = 800;
const CARD_WIDE = 440;
const WHOLE = Number.MAX_SAFE_INTEGER;

const lengthOf = (block: Block) =>
  'p' in block ? block.p.length : 'list' in block ? block.list.join('').length : block.table.rows.length * ROW;
/** What a version writes: the whole text for the first, only the rewritten section after. */
const typedIn = (index: number) => DOCS[index].filter((section) => index === 0 || section.id === CHANGED[index]);
const TOTAL = DOCS.map((_, index) =>
  typedIn(index).reduce((sum, section) => sum + section.blocks.reduce((all, block) => all + lengthOf(block), 0), 0),
);

/** Words being written: a caret where the writing stands. The words still to come hold their room, so no line jumps. */
function Typed({ text, out, typing }: { text: string; out: number; typing: boolean }) {
  if (out >= text.length) return text;
  if (!typing) return text.slice(0, out);
  return (
    <>
      {text.slice(0, out)}
      <span className="pnd-caret" />
      <span className="pnd-untyped" aria-hidden>
        {text.slice(out)}
      </span>
    </>
  );
}

/** A section's blocks with `budget` characters of them written. A block not begun yet is not drawn. */
function blocksOf(blocks: Block[], budget: number, typing: boolean) {
  const nodes: ReactNode[] = [];
  let left = budget;
  for (const [at, block] of blocks.entries()) {
    if (left <= 0 && nodes.length > 0) break;
    if ('p' in block) {
      nodes.push(
        <p key={at}>
          <Typed text={block.p} out={left} typing={typing} />
        </p>,
      );
      left -= block.p.length;
    } else if ('list' in block) {
      const items: ReactNode[] = [];
      for (const [index, item] of block.list.entries()) {
        if (left <= 0 && items.length > 0) break;
        items.push(
          <li key={index}>
            <Typed text={item} out={left} typing={typing} />
          </li>,
        );
        left -= item.length;
      }
      nodes.push(<ul key={at}>{items}</ul>);
    } else {
      const rows: ReactNode[] = [];
      for (const [index, row] of block.table.rows.entries()) {
        if (left <= 0) break;
        rows.push(
          <tr key={index}>
            {row.map((cell, column) => (
              <td key={column}>{cell}</td>
            ))}
          </tr>,
        );
        left -= ROW;
      }
      nodes.push(
        <table key={at}>
          <thead>
            <tr>
              {block.table.head.map((cell) => (
                <th key={cell}>{cell}</th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>,
      );
    }
  }
  return { nodes, left };
}

/** One version, with `written` characters of what it writes out so far. */
function versionOf(index: number, written: number, typing: boolean): PanelVersion {
  let left = written;
  const sections: PanelSection[] = [];
  for (const section of DOCS[index]) {
    const typed = index === 0 || section.id === CHANGED[index];
    // A first draft shows its sections as the writing reaches them.
    if (typed && index === 0 && left <= 0 && sections.length > 0) break;
    const drawn = blocksOf(section.blocks, typed ? left : WHOLE, typing);
    if (typed) left = drawn.left;
    sections.push({ id: section.id, title: section.title, body: drawn.nodes });
  }
  return { sections, detail: DETAIL, changed: CHANGED[index] };
}

/** What the agent says in the chat, typed. */
function Said({ text, out }: { text: string; out: number }) {
  const typing = out < text.length;
  return (
    <p className="pnd-say">
      {text.slice(0, out)}
      {typing && (
        <>
          <span className="pnd-caret" />
          <span className="pnd-untyped" aria-hidden>
            {text.slice(out)}
          </span>
        </>
      )}
    </p>
  );
}

interface Frame {
  turns: Turn[];
  /** How many versions are out. */
  versions: number;
  /** How many characters of what the newest version writes are out. */
  written: number;
  /** The writing was stopped before its end. */
  cut?: boolean;
  /** The version shown, from 1. */
  shown: number;
  open: boolean;
  /** The panel opens by itself once the card is out. */
  opening?: boolean;
  /** What is in the box. */
  draft: string;
  copied?: boolean;
}

const done = (count: number) => TURNS.slice(0, count).map((turn) => ({ ...turn, said: turn.line.length }));
const BASE = { draft: '', written: WHOLE };
const START: Frame = { ...BASE, turns: [], versions: 0, written: 0, shown: 1, open: false };

const STATES: Record<string, Frame> = {
  closed: { ...BASE, turns: done(1), versions: 1, shown: 1, open: false },
  open: { ...BASE, turns: done(2), versions: 2, shown: 2, open: true },
  writing: { ...BASE, turns: done(3), versions: 3, shown: 3, open: true, written: 66 },
  older: { ...BASE, turns: done(3), versions: 3, shown: 1, open: true },
  copied: { ...BASE, turns: done(2), versions: 2, shown: 2, open: true, copied: true },
};

const writingIn = (frame: Frame) => frame.versions > 0 && !frame.cut && frame.written < TOTAL[frame.versions - 1];

export function SidePanelDemo({
  view,
  nonce,
  auto,
  frozen = false,
  variant,
}: {
  /** "play", or one state: "closed", "open", "writing", "older", "copied". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "open" asks for the draft and opens it beside the chat; "revise" asks for a change, then steps back and forth. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** "tile" draws the part at full width and shrinks it, for a home card. */
  variant?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (auto === 'revise' ? STATES.open : START);
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${auto ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const typer = useRef<number | undefined>(undefined);
  const stage = useRef<HTMLDivElement>(null);
  const plan = useRef<string | undefined>(undefined);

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
    window.clearTimeout(typer.current);
  }, []);

  const press = useCallback((selector: string) => stage.current?.querySelector<HTMLElement>(selector)?.click(), []);

  /** The writing is done: a recording of a change now steps back to the version before, and forward again. */
  const film = useCallback(() => {
    const todo = plan.current;
    plan.current = undefined;
    if (todo !== 'revise') return;
    later(1500, () => press('.pn-icon[data-step="-1"]'));
    later(3300, () => press('.pn-icon[data-step="1"]'));
  }, [later, press]);

  /** The agent's next beat: type its line, put out the card, open the panel, write. One loop at a time. */
  const step = useCallback(() => {
    const frame = now.current;
    const at = frame.turns.length - 1;
    const turn = frame.turns[at];
    if (!turn) return;
    const next = (ms: number, change: (frame: Frame) => Frame) => {
      typer.current = window.setTimeout(() => {
        put(change(now.current));
        again.current();
      }, ms);
    };
    if (turn.said < turn.line.length) {
      next(LINE_MS, (frame) => {
        const turns = [...frame.turns];
        turns[at] = { ...turns[at], said: Math.min(turn.line.length, turns[at].said + LINE_CHARS) };
        return { ...frame, turns };
      });
    } else if (turn.makes && frame.versions < turn.makes) {
      const made = turn.makes;
      next(CARD_AFTER, (frame) => ({
        ...frame,
        versions: made,
        written: 0,
        cut: false,
        shown: made,
        opening: !frame.open,
      }));
    } else if (frame.opening) {
      typer.current = window.setTimeout(() => {
        put({ ...now.current, open: true, opening: false });
        typer.current = window.setTimeout(() => again.current(), WRITE_AFTER);
      }, OPEN_AFTER);
    } else if (writingIn(frame)) {
      const speed = frame.versions === 1 ? DOC_CHARS : EDIT_CHARS;
      next(WRITE_MS, (frame) => ({ ...frame, written: frame.written + speed }));
    } else {
      film();
    }
  }, [film, put]);
  const again = useRef(step);
  useEffect(() => {
    again.current = step;
  }, [step]);

  // A layout effect, so a recording on a phone starts with the chat in view before anything is drawn.
  useLayoutEffect(() => {
    clear();
    const narrow = (stage.current?.offsetWidth ?? NARROW) < NARROW;
    put(!state && auto === 'revise' && narrow ? { ...first, open: false } : first);
    plan.current = state ? undefined : auto;
    if (state && frozen) return clear;
    if (state) {
      // A state picked on the stage stays alive: a writing it caught halfway goes on.
      typer.current = window.setTimeout(() => again.current(), 300);
      return clear;
    }
    if (auto === 'revise') {
      const ask = TURNS[2].ask;
      ask.split('').forEach((_, index) => {
        later(900 + index * KEY_MS, () => put({ ...now.current, draft: ask.slice(0, index + 1) }));
      });
      later(900 + ask.length * KEY_MS + 500, () => {
        put({ ...now.current, draft: '', turns: [...now.current.turns, { ...TURNS[2] }] });
        typer.current = window.setTimeout(() => again.current(), 700);
      });
      return clear;
    }
    later(400, () => put({ ...now.current, turns: [{ ...TURNS[0] }] }));
    later(1100, () => again.current());
    return clear;
  }, [first, state, frozen, nonce, auto, clear, later, put]);

  const send = (text: string) => {
    const frame = now.current;
    const last = frame.turns.at(-1);
    // The agent's turn runs to its end first: its line typed, its card out and the panel open, unless it was stopped.
    const answering =
      last !== undefined && (last.said < last.line.length || (last.makes !== undefined && frame.versions < last.makes));
    if (writingIn(frame) || answering || (frame.opening && !frame.cut)) return;
    window.clearTimeout(typer.current);
    put({ ...now.current, draft: '', turns: [...now.current.turns, { ask: text, line: REPLY, said: 0 }] });
    typer.current = window.setTimeout(() => again.current(), 600);
  };

  const stop = () => {
    window.clearTimeout(typer.current);
    put({ ...now.current, cut: true });
  };

  const still = Boolean(state) && frozen;
  const writing = writingIn(frame);
  const versions = Array.from({ length: frame.versions }, (_, index) => {
    const newest = index === frame.versions - 1;
    return versionOf(index, newest ? frame.written : WHOLE, newest && writing);
  });

  const part = (
    <div key={shot} ref={stage} className="pnd" data-still={still}>
      <SidePanel
        title={TITLE}
        versions={versions}
        version={frame.shown}
        onVersion={(shown) => put({ ...now.current, shown })}
        open={frame.open}
        onOpen={(shown) => put({ ...now.current, shown, open: true, opening: false })}
        onClose={() => put({ ...now.current, open: false, opening: false })}
        writing={writing}
        defaultCopied={frame.copied}
        still={still}
      >
        <div className="pnd-thread">
          {frame.turns.map((turn, index) => (
            <div key={index} className="pnd-turn">
              <div className="pnd-user">{turn.ask}</div>
              {turn.said > 0 && <Said text={turn.line} out={turn.said} />}
              {turn.makes && frame.versions >= turn.makes && <PanelCard version={turn.makes} />}
            </div>
          ))}
        </div>
        <div className="pnd-box">
          <PromptBox
            value={frame.draft}
            onChange={(draft) => put({ ...now.current, draft })}
            running={writing}
            stopStyle="replace"
            onSend={send}
            onStop={stop}
            still={still}
          />
        </div>
      </SidePanel>
    </div>
  );

  return variant === 'tile' ? (
    <div style={{ width: CARD_WIDE }}>
      <div style={{ width: TILE_WIDE, zoom: CARD_WIDE / TILE_WIDE }}>{part}</div>
    </div>
  ) : (
    part
  );
}
