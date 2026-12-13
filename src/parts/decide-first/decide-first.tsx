'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './decide-first.css';

export interface Option {
  id: string;
  /** The call itself, as a verb: "Refund". */
  label: string;
  /** What is said once it is carried out: "Refund sent". */
  done: string;
}

/** One thing known about the case, named: "Amount", "€48.00". */
export interface Fact {
  label: string;
  value: string;
}

export interface AgentCall {
  /** The id of the option the agent picked. */
  pick: string;
  /** Quiet words at the right once it shows, for example "High confidence". */
  confidence?: string;
  /** Why, in a sentence or two. */
  reason: string;
}

export interface DecideFirstProps {
  /** Where the person is in the queue, for example "3 of 12". */
  count?: string;
  icon: ReactNode;
  /** What is being decided, for example "Refund request". It is the card's title. */
  subject: string;
  /** What to decide by, each with its name, in one quiet box. The rule goes last, next to the fact it judges. */
  facts: Fact[];
  /** Two or three calls, all with the same weight. */
  options: Option[];
  /**
   * The agent's call. It is not shown, and not in the page, until the person has made theirs.
   * In a real product, hold it back on the server until then: what the browser was sent can be read.
   */
  agent: AgentCall;
  agentName?: string;
  /** The person's own call. Leave out to let the part keep it. */
  pick?: string | null;
  /** The call that stands in the end. Leave out to let the part keep it. */
  final?: string | null;
  /** The person's own call. It may return a promise: the keys wait until it settles. */
  onPick?: (id: string) => void | Promise<unknown>;
  /** The call that stands: theirs at once when the agent agrees, else what they keep or switch to. May return a promise. */
  onSettle?: (id: string) => void | Promise<unknown>;
  /** The line under the outcome when the two calls differed, for each way that can end. */
  notes?: { kept: string; switched: string };
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  yours: 'Your call',
  agents: (name: string) => `${name}’s call`,
  same: 'Same as yours',
  differ: 'You differ',
  said: (mine: string, theirs: string) => `You said ${mine}. It says ${theirs}.`,
  keep: (label: string) => `Keep ${label}`,
  switchTo: (label: string) => `Switch to ${label}`,
};

const NOTES = {
  kept: 'Your call, against the agent’s. Logged for review.',
  switched: 'You switched to the agent’s call',
};

export function DecideFirst({
  count,
  icon,
  subject,
  facts,
  options,
  agent,
  agentName = 'Agent',
  pick,
  final,
  onPick,
  onSettle,
  notes = NOTES,
  words: ownWords,
  still = false,
}: DecideFirstProps) {
  const words = { ...WORDS, ...ownWords };
  const [ownPick, setOwnPick] = useState<string | null>(null);
  const [ownFinal, setOwnFinal] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // The pressed key leaves the tab order, so the keyboard moves on to what took its place.
  const refocus = useRef(false);
  // The row of choices keeps the height it had when one was pressed. The pressed one then has the whole row, and a label
  // that took two lines needs only one. It may still grow, should the card narrow later.
  const row = useRef<HTMLDivElement>(null);
  const [rowHeight, setRowHeight] = useState<number>();

  const mine = pick === undefined ? ownPick : pick;
  const revealed = mine !== null;
  const agreed = revealed && mine === agent.pick;
  // A call taken back, or the next request in this one's place: the row measures itself again at the next press.
  const [wasRevealed, setWasRevealed] = useState(revealed);
  if (wasRevealed !== revealed) {
    setWasRevealed(revealed);
    if (!revealed) setRowHeight(undefined);
  }
  const differs = revealed && !agreed;
  // Agreeing settles it at once. A difference waits for one more answer.
  const settled = agreed ? mine : final === undefined ? ownFinal : final;

  const labelOf = (id: string | null) => options.find((item) => item.id === id)?.label ?? '';
  const outcome = options.find((item) => item.id === settled);

  // Keep and Switch come in where the keyboard is, and the next request may take this one's place on the card: both are
  // new keys, so a press that trails the last one never answers them.
  const press = usePress(`${mine}|${settled}`);

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  useEffect(() => {
    const want = refocus.current;
    refocus.current = false;
    const at = document.activeElement;
    if (want && (!at || at === document.body || root.current?.contains(at))) {
      root.current?.querySelector<HTMLElement>(settled ? '.df-row' : '.df-equal')?.focus({ preventScroll: true });
    }
  }, [mine, settled]);

  const choose = (id: string) => {
    if (revealed) return;
    refocus.current = holdsFocus();
    setRowHeight(row.current?.offsetHeight);
    if (pick === undefined) setOwnPick(id);
    return Promise.all([onPick?.(id), id === agent.pick ? onSettle?.(id) : undefined]);
  };

  const settle = (id: string) => {
    if (settled) return;
    refocus.current = holdsFocus();
    if (final === undefined) setOwnFinal(id);
    return onSettle?.(id);
  };

  return (
    <div ref={root} className="df" data-still={still} onKeyDown={holdOnce}>
      <div className="df-head">
        <span className="df-disc">{icon}</span>
        <div className="df-title">{subject}</div>
        {count && <span className="df-pill">{count}</span>}
      </div>

      <dl className="df-facts">
        {facts.map((fact) => (
          <div key={fact.label} className="df-fact">
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section className="df-part">
        <div className="df-label">{words.yours}</div>
        <div ref={row} className="df-options" style={revealed ? { minHeight: rowHeight } : undefined}>
          {options.map((item) => (
            <button
              key={item.id}
              type="button"
              className="df-option"
              data-on={mine === item.id}
              aria-pressed={mine === item.id}
              aria-hidden={revealed && mine !== item.id}
              disabled={revealed}
              onClick={(event) => press(event, () => choose(item.id))}
            >
              <Check />
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Nothing about the agent's call is on the card, or in the page, before the person has made theirs. */}
      <div className="df-fold" data-open={revealed}>
        <div className="df-fold-in" inert={!revealed}>
          {revealed && (
            <section className="df-agent">
              <div className="df-label-row">
                <div className="df-label">{words.agents(agentName)}</div>
                {/* An agreement needs no more than this. The confidence only matters when the calls differ. */}
                {agreed ? (
                  <span className="df-same">{words.same}</span>
                ) : (
                  agent.confidence && <span className="df-confidence">{agent.confidence}</span>
                )}
              </div>
              <div className="df-answer-text">
                {!agreed && <div className="df-answer-pick">{labelOf(agent.pick)}</div>}
                <p className="df-answer-why">{agent.reason}</p>
              </div>
            </section>
          )}
        </div>
      </div>

      <div className="df-fold" data-open={differs && !settled}>
        <div className="df-fold-in" inert={!differs || Boolean(settled)}>
          {differs && (
            <div className="df-differ">
              <div className="df-differ-label">{words.differ}</div>
              <div className="df-differ-text">{words.said(labelOf(mine), labelOf(agent.pick))}</div>
              <div className="df-differ-actions">
                <button
                  type="button"
                  className="df-equal"
                  onClick={(event) => press(event, () => mine && settle(mine))}
                >
                  {words.keep(labelOf(mine))}
                </button>
                <button type="button" className="df-equal" onClick={(event) => press(event, () => settle(agent.pick))}>
                  {words.switchTo(labelOf(agent.pick))}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="df-fold" data-open={Boolean(settled)}>
        <div className="df-fold-in" inert={!settled}>
          {settled && (
            <div className="df-row" tabIndex={-1}>
              <span className="df-disc" data-tone={settled === agent.pick ? 'same' : 'own'}>
                <Check />
              </span>
              <div className="df-case-words">
                <div className="df-subject">{outcome?.done}</div>
                {!agreed && <div className="df-detail">{settled === agent.pick ? notes.switched : notes.kept}</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
