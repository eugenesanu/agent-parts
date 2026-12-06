'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ReviewFindings, type FindingState, type Phase } from '../review-findings/review-findings';
import { WhatChanged, type Change, type Line, type Mode } from './what-changed';

import './demo.css';

/** Where a piece of a line starts and ends, to mark the words that differ. */
function span(text: string, part?: string): [number, number] | undefined {
  if (!part) return undefined;
  const at = text.indexOf(part);
  return at < 0 ? undefined : [at, at + part.length];
}
const same = (text: string): Line => ({ kind: 'same', text });
const old = (text: string, part?: string): Line => ({ kind: 'old', text, mark: span(text, part) });
const fresh = (text: string, part?: string): Line => ({ kind: 'new', text, mark: span(text, part) });

const CHANGES: (Change & { detail: string })[] = [
  {
    id: 'refund',
    title: 'Refund total counts partial refunds in full',
    file: 'refunds/summary.ts',
    detail: 'Every refund row adds the whole order amount. The fix adds only what was given back.',
    lines: [
      same('for (const refund of refunds) {'),
      old('  total += refund.order.amount;', 'refund.order.amount'),
      fresh('  total += refund.refundedAmount;', 'refund.refundedAmount'),
      same('}'),
    ],
    added: 1,
    removed: 1,
  },
  {
    id: 'range',
    title: 'Date filter drops the last day of the range',
    file: 'reports/filters.ts',
    detail: 'The end date is compared at midnight, so that day is left out. The fix compares to the end of the day.',
    lines: [
      same('const end = range.to;'),
      old('return rows.filter((row) => row.date < end);', 'row.date < end'),
      fresh('return rows.filter((row) => row.date <= endOfDay(end));', 'row.date <= endOfDay(end)'),
    ],
    added: 1,
    removed: 1,
  },
  {
    id: 'retry',
    title: 'Retry loop never gives up',
    file: 'jobs/send-email.ts',
    detail: 'A message that keeps failing is tried forever. The fix stops after five tries and reports it.',
    lines: [
      old('while (!sent) {', 'while (!sent)'),
      fresh(
        'for (let tries = 0; tries < 5 && !sent; tries += 1) {',
        'for (let tries = 0; tries < 5 && !sent; tries += 1)',
      ),
      same('  sent = await send(message);'),
      same('}'),
    ],
    more: [fresh('if (!sent) {'), fresh("  report(message, 'gave up after 5 tries');"), fresh('}')],
    added: 4,
    removed: 1,
  },
  {
    id: 'rounding',
    title: 'Price is rounded twice',
    file: 'cart/total.ts',
    detail:
      'The line total is rounded, then the sum is rounded again, which can be a cent off. The fix rounds once, at the end.',
    lines: [
      old('const lines = items.map((item) => round(item.total));', 'round(item.total)'),
      fresh('const lines = items.map((item) => item.total);', 'item.total'),
      same('return round(sum(lines));'),
    ],
    added: 1,
    removed: 1,
  },
  {
    id: 'loading',
    title: 'Empty state flashes while orders load',
    file: 'orders/page.tsx',
    detail: '“No orders yet” shows for a moment before the list arrives. The fix waits for the first answer.',
    lines: [fresh('if (loading) return <Skeleton />;'), same('if (orders.length === 0) return <Empty />;')],
    added: 1,
    removed: 0,
  },
];
const IDS = CHANGES.map((change) => change.id);
/** How bad each finding is, for the list in the chat. */
const SEVERITY: Record<string, string> = {
  refund: 'critical',
  range: 'bug',
  retry: 'bug',
  rounding: 'bug',
  loading: 'nit',
};

/** How long one fix takes, in ms, and the beat between the press and the first fix. */
const FIX_MS = 1100;
const START_MS = 460;
/** When the panel opens by itself. */
const OPEN_AT = 900;
/** When a film that starts with the panel open presses the first Undo. */
const UNDO_AFTER = 1200;

interface Frame {
  phase: Phase;
  states: Record<string, FindingState>;
  /** What is ticked before the fixes, and what was undone after. */
  picked: string[];
  undone: string[];
  open: boolean;
  mode: Mode;
  /** Whether a person opened the panel. Then it takes the keyboard. */
  byHand: boolean;
}

const ALL_FIXED = Object.fromEntries(IDS.map((id) => [id, 'fixed'])) as Record<string, FindingState>;
const DONE: Frame = {
  phase: 'done',
  states: ALL_FIXED,
  picked: IDS,
  undone: [],
  open: false,
  mode: 'applied',
  byHand: false,
};
const CHOOSING: Frame = {
  phase: 'choosing',
  states: {},
  picked: IDS,
  undone: [],
  open: false,
  mode: 'proposed',
  byHand: false,
};

const STATES: Record<string, Frame> = {
  applied: { ...DONE, open: true },
  undone: { ...DONE, open: true, undone: ['rounding'] },
  proposed: { ...CHOOSING, open: true },
  'left-out': { ...CHOOSING, open: true, picked: IDS.filter((id) => id !== 'loading') },
};

export function WhatChangedDemo({
  view,
  nonce,
  auto,
  frozen = false,
  from,
}: {
  /** "play", or one state: "applied", "undone", "proposed", "left-out". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "undo" presses the first Undo by itself, for a recording. */
  auto?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const state = STATES[view] ?? null;
  const first = state ?? (from ? STATES[from] : undefined) ?? DONE;
  const [frame, setFrame] = useState<Frame>(first);
  // A new view starts from its own first frame, not from wherever the last one stood.
  const shot = `${view}-${nonce}-${from ?? ''}`;
  const [drawn, setDrawn] = useState(shot);
  if (drawn !== shot) {
    setDrawn(shot);
    setFrame(first);
  }
  // The latest frame, for the timers: they read it here and write through put, never inside a state update.
  const now = useRef(frame);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  // The panel gives the keyboard back to the key that opened it, but Fix makes that key inert. Then Stop takes it.
  const handBack = useRef(false);

  const put = useCallback((next: Frame) => {
    now.current = next;
    setFrame(next);
  }, []);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  /** The agent's own loop: the fix in hand is done, the next one starts. At the end the panel opens on what was done. */
  const next = useCallback(() => {
    const at = now.current;
    if (at.phase !== 'fixing' && at.phase !== 'stopping') return;
    const states = { ...at.states };
    const inHand = IDS.find((id) => states[id] === 'fixing');
    if (inHand) states[inHand] = 'fixed';
    const upNext = IDS.find((id) => states[id] === 'waiting');
    if (!upNext) {
      put({ ...at, phase: 'done', states });
      later(800, () => put({ ...now.current, open: true, mode: 'applied', undone: [], byHand: false }));
      return;
    }
    if (at.phase === 'stopping') {
      put({ ...at, phase: 'stopped', states });
      return;
    }
    states[upNext] = 'fixing';
    put({ ...at, states });
    later(FIX_MS, next);
  }, [later, put]);

  const apply = useCallback(
    (ids: string[]) => {
      const at = now.current;
      if (at.phase !== 'choosing' && at.phase !== 'stopped') return;
      const states = { ...at.states };
      IDS.forEach((id) => {
        if (states[id] !== 'fixed') states[id] = ids.includes(id) ? 'waiting' : 'skipped';
      });
      put({ ...at, phase: 'fixing', states, open: false });
      later(START_MS, next);
    },
    [later, put, next],
  );

  const stop = useCallback(() => {
    if (now.current.phase === 'fixing') put({ ...now.current, phase: 'stopping' });
  }, [put]);

  /** The second button on the card: before the fixes it shows what they would do, after them what they did. */
  const review = useCallback(() => {
    const at = now.current;
    put({ ...at, open: true, mode: at.phase === 'choosing' ? 'proposed' : 'applied', byHand: true });
  }, [put]);

  useEffect(() => {
    clear();
    put(first);
    if (state) return clear;
    if (!first.open) later(OPEN_AT, () => put({ ...now.current, open: true }));
    if (auto === 'undo' && first.mode === 'applied')
      later(first.open ? UNDO_AFTER : OPEN_AT + 2000, () =>
        stage.current?.querySelector<HTMLButtonElement>('.wc-undo')?.click(),
      );
    return clear;
  }, [first, state, nonce, auto, clear, later, put]);

  useEffect(() => {
    const want = handBack.current;
    handBack.current = false;
    if (!want || frame.phase !== 'fixing') return;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !stage.current?.contains(focused)) return;
    stage.current?.querySelector<HTMLElement>('.rf-keys > .rf-key')?.focus({ preventScroll: true });
  }, [frame.phase]);

  const still = Boolean(state) && frozen;
  const findings = CHANGES.map(({ id, title, file, detail, added, removed }) => ({
    id,
    title,
    file,
    detail,
    severity: SEVERITY[id],
    state: frame.states[id],
    result: `+${added} −${removed}`,
  }));
  // After the fixes the panel shows what was done, so only the fixed ones.
  const shown = frame.mode === 'applied' ? CHANGES.filter((change) => frame.states[change.id] === 'fixed') : CHANGES;

  return (
    <div ref={stage} className="wcd" data-still={still}>
      <div className="wcd-chat">
        <div className="wcd-user">Review my branch before I merge</div>
        <p className="wcd-say">I read the 14 files you changed. One finding is critical. Fix it before you merge.</p>
        <ReviewFindings
          key={shot}
          findings={findings}
          phase={frame.phase}
          selected={frame.picked}
          onSelectedChange={(picked) => put({ ...now.current, picked })}
          onApply={apply}
          onStop={stop}
          onReview={review}
          still={still}
        />
      </div>

      <WhatChanged
        key={`${shot}-${frame.mode}`}
        contained
        open={frame.open}
        onOpenChange={(open) => put({ ...now.current, open })}
        mode={frame.mode}
        changes={shown}
        picked={frame.picked}
        onPickedChange={(picked) => put({ ...now.current, picked })}
        undone={frame.undone}
        onUndoneChange={(undone) => put({ ...now.current, undone })}
        onApply={(ids) => {
          handBack.current = Boolean(stage.current?.contains(document.activeElement));
          apply(ids);
        }}
        autoFocus={frame.byHand}
        still={still}
      />
    </div>
  );
}
