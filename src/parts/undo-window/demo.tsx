'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { UndoWindow, type UndoState } from './undo-window';

import './demo.css';

/** Actions the agent took earlier. Their windows have run out. */
const OLDER = [
  { title: 'Ticket 4821 closed', detail: 'The customer confirmed the fix', when: '2 min ago' },
  { title: 'Invoice 1042 marked paid', detail: 'Matched to a payment of €320.00', when: '9 min ago' },
];

/** One state drawn still, with the seconds left on the dial. */
const STILLS: Record<string, { state: UndoState; at?: number }> = {
  counting: { state: 'counting', at: 7 },
  undone: { state: 'undone' },
  kept: { state: 'kept' },
};

/** When a film that starts mid-count presses Undo. */
const UNDO_AFTER = 1500;

const TITLE = 'Refund sent to Anna Keller';
const DETAIL = '€48.00 to Visa ending 4421';

export function UndoWindowDemo({
  view,
  nonce,
  auto,
  variant,
  frozen = false,
  from,
}: {
  /** "play", or one state drawn still: "counting", "undone", "kept". */
  view: string;
  /** Change it to play again from the start. */
  nonce: number;
  /** "undo" presses Undo by itself, for a recording. */
  auto?: string;
  /** "alone" shows the bar by itself, "stack" sets two older actions under it. */
  variant?: string;
  /** True when the state came from ?state=: draw it with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  /** The state a gallery card showed still: the film picks up from it. */
  from?: string;
}) {
  const stacked = variant !== 'alone';
  const stillView = STILLS[view] ?? null;
  const start = stillView ? undefined : from ? STILLS[from] : undefined;
  const [shown, setShown] = useState(Boolean(stillView ?? start));
  const [state, setState] = useState<UndoState>((stillView ?? start)?.state ?? 'counting');
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    clear();
    if (stillView) {
      setShown(true);
      setState(stillView.state);
      return clear;
    }
    if (start) {
      setShown(true);
      setState(start.state);
      if (auto === 'undo' && start.state === 'counting')
        timers.current.push(window.setTimeout(() => setState('undone'), UNDO_AFTER));
      return clear;
    }
    setShown(false);
    setState('counting');
    timers.current.push(window.setTimeout(() => setShown(true), 500));
    if (auto === 'undo') timers.current.push(window.setTimeout(() => setState('undone'), 4900));
    return clear;
  }, [stillView, start, nonce, auto, clear]);

  return (
    <div className="uwd">
      <div className="uwd-slot">
        {!shown && (
          // Unseen, the bar as it will arrive holds its room: its words may take two lines on a phone.
          <div className="uwd-room" aria-hidden inert>
            <UndoWindow title={TITLE} detail={DETAIL} state="counting" still />
          </div>
        )}
        {shown && (
          <UndoWindow
            key={`${view}-${nonce}`}
            title={TITLE}
            detail={DETAIL}
            undoneTitle="Refund undone"
            undoneDetail="Nothing left the account"
            keptNote="Just now"
            seconds={10}
            state={state}
            onUndo={() => {
              clear();
              setState('undone');
            }}
            onRedo={() => setState('counting')}
            onKeep={() => setState('kept')}
            still={Boolean(stillView) && frozen}
            stillAt={frozen ? stillView?.at : undefined}
            startAt={start?.at}
          />
        )}
      </div>

      {stacked &&
        OLDER.map((row) => (
          <div key={row.title} className="uwd-older">
            <UndoWindow title={row.title} keptDetail={row.detail} keptNote={row.when} state="kept" quiet still />
          </div>
        ))}
    </div>
  );
}
