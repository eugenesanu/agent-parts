'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';

import { holdOnce, Spinner, usePress } from '@/parts/kit/ui';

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

/** What the part keeps of one request. */
interface Kept {
  /** The person's own call. */
  pick: string | null;
  /** The call the app is carrying out, until it answers. */
  open: string | null;
  /** The call that went through. */
  final: string | null;
}

const FRESH: Kept = { pick: null, open: null, final: null };

export interface DecideFirstProps {
  /** The request's own id. A new one starts with nothing decided: if you keep `pick` and `final`, set both back to null. */
  id: string;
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
  /** Without it, `words.agentName`. */
  agentName?: string;
  /**
   * The person's own call. Leave out to let the part keep it. Kept by you, set it at once, and put it back to null when
   * onSettle fails for a call the agent agreed with.
   */
  pick?: string | null;
  /**
   * The call that stands. Leave out to let the part keep it. While the calls differ, null means still open. When they
   * agree the card goes by the promise onSettle returns. One that opens on an agreed `pick` reads as done, so open it
   * again only once its request has settled.
   */
  final?: string | null;
  /** The person's own call, for your records. The agent's call shows at once. */
  onPick?: (id: string) => void | Promise<unknown>;
  /**
   * Carry the call out: theirs at once when the agent agrees, else what they keep or switch to. Return the request and
   * the card says it is done only once it went through. One that fails gives the keys back. If you catch the
   * error to say why, throw it again, or the card takes it as done. Should the agent's call come in after the pick and
   * agree, the person presses their key once more.
   */
  onSettle?: (id: string) => void | Promise<unknown>;
  /** The line under the outcome when the two calls differed, for each way that can end. Without one, `words.notes`. */
  notes?: { kept?: string; switched?: string };
  words?: Partial<Omit<typeof WORDS, 'notes'>> & { notes?: Partial<typeof WORDS.notes> };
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
  /** For a screen reader, while the app answers. */
  working: 'Working',
  agentName: 'Agent',
  notes: {
    kept: 'Your call, against the agent’s. Logged for review.',
    switched: 'You switched to the agent’s call',
  },
};

export function DecideFirst({
  id,
  count,
  icon,
  subject,
  facts,
  options,
  agent,
  agentName: ownAgentName,
  pick,
  final,
  onPick,
  onSettle,
  notes: ownNotes,
  words: ownWords,
  still = false,
}: DecideFirstProps) {
  const words = { ...WORDS, ...ownWords, notes: { ...WORDS.notes, ...ownWords?.notes } };
  const agentName = ownAgentName ?? words.agentName;
  const notes = { ...words.notes, ...ownNotes };
  // Kept by request, so the next one in this one's place starts with nothing decided, and an answer that comes in late
  // lands on the request it was for.
  const [kept, setKept] = useState<Record<string, Kept | undefined>>({});
  const own = kept[id];
  const open = own?.open ?? null;
  const keep = (change: Partial<Kept>) => setKept((all) => ({ ...all, [id]: { ...(all[id] ?? FRESH), ...change } }));
  const root = useRef<HTMLDivElement>(null);
  // The pressed key leaves the tab order, so the keyboard moves on to what took its place.
  const refocus = useRef(false);
  // The row of choices keeps the height it had when one was pressed. The pressed one then has the whole row, and a label
  // that took two lines needs only one. It may still grow, should the card narrow later.
  const row = useRef<HTMLDivElement>(null);
  const [rowHeight, setRowHeight] = useState<number>();

  // A call being carried out, or done, is made, also before an app that keeps `pick` has set it.
  const mine = pick ?? (pick === undefined || open || own?.final ? (own?.pick ?? null) : null);
  const revealed = mine !== null;
  const agreed = revealed && mine === agent.pick;
  // A call taken back, or the next request in this one's place: the row measures itself again at the next press.
  const [was, setWas] = useState({ id, pick, revealed });
  if (was.id !== id || was.pick !== pick || was.revealed !== revealed) {
    setWas({ id, pick, revealed });
    if (!revealed || was.id !== id) setRowHeight(undefined);
    // The app's own null takes a call back, here or while another request was on the card. One that failed leaves its
    // empty record, so the same pick coming in from the app again does not read as done.
    const taken = pick === null && (was.id !== id || was.pick !== pick);
    if (taken && !open && (own?.pick || own?.final)) setKept((all) => ({ ...all, [id]: undefined }));
  }
  const differs = revealed && !agreed;
  // Agreeing settles it, a difference waits for one more answer, and neither stands before the app has carried it out.
  // An agreement the card opened on stands as it came.
  const settled = agreed
    ? (final ?? (own ? own.final : mine))
    : final === undefined
      ? revealed
        ? (own?.final ?? null)
        : null
      : final;

  const labelOf = (call: string | null) => options.find((item) => item.id === call)?.label ?? '';
  const outcome = options.find((item) => item.id === settled);

  // Keep and Switch come in where the keyboard is, and the next request may take this one's place on the card: both are
  // new keys, so a press that trails the last one never answers them.
  const press = usePress(`${id}|${mine}|${settled}`);

  const holdsFocus = () => Boolean(root.current?.contains(document.activeElement));

  useEffect(() => {
    const want = refocus.current;
    // Nothing has taken the pressed key's place yet, so the keyboard waits on it.
    if (want && open) return;
    refocus.current = false;
    if (!want) return;
    const at = document.activeElement;
    if (at && at !== document.body && !root.current?.contains(at)) return;
    // When it did not go through the pressed key still has the keyboard, unless it went away as well.
    if (!settled && at?.matches('.df-equal, .df-option:enabled')) return;
    const next = settled ? '.df-row' : differs ? '.df-equal' : '.df-option:enabled';
    root.current?.querySelector<HTMLElement>(next)?.focus({ preventScroll: true });
  }, [id, mine, settled, differs, open]);

  /** Asks the app to carry a call out. It stands once it went through, and `failed` is what is left when it did not. */
  const carry = (call: string, failed: Partial<Kept>) => {
    const done = () => keep({ final: call, open: null });
    const undone = () => keep({ ...failed, open: null });
    keep({ open: call });
    let answer: void | Promise<unknown>;
    try {
      answer = onSettle?.(call);
    } catch (error) {
      undone();
      throw error;
    }
    if (!(answer instanceof Promise)) return done();
    answer.then(done, undone);
    return answer;
  };

  const choose = (call: string) => {
    if (open || settled) return;
    refocus.current = holdsFocus();
    // Agreed and not carried out, since it failed or the agent's call came in late: the same key asks again.
    if (revealed) return agreed && call === mine ? carry(call, { pick: null }) : undefined;
    setRowHeight(row.current?.offsetHeight);
    const picked = onPick?.(call);
    keep({ pick: call, final: null });
    return Promise.all([picked, call === agent.pick ? carry(call, { pick: null }) : undefined]);
  };

  const settle = (call: string) => {
    if (open || settled) return;
    refocus.current = holdsFocus();
    return carry(call, {});
  };

  const equal = (call: string, label: string) => (
    <button
      type="button"
      className="df-equal"
      aria-busy={open === call || undefined}
      aria-disabled={open !== null || undefined}
      onClick={(event) => press(event, () => settle(call))}
    >
      {label}
      {open === call && <Spinner />}
    </button>
  );

  return (
    <div
      ref={root}
      className="df"
      data-still={still}
      onKeyDown={holdOnce}
      onBlur={(event) => {
        // A click on the page lets go of a key that still works, so an answer that lands does not take the keyboard back.
        if (
          !event.relatedTarget &&
          event.target.isConnected &&
          document.activeElement !== event.target &&
          event.target.matches(':enabled') &&
          !event.target.closest('[inert]')
        )
          refocus.current = false;
      }}
    >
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
              aria-busy={open === item.id || undefined}
              disabled={revealed && !(agreed && !settled && mine === item.id)}
              onClick={(event) => press(event, () => choose(item.id))}
            >
              {open === item.id ? <Spinner /> : <Check />}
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
                {mine && equal(mine, words.keep(labelOf(mine)))}
                {equal(agent.pick, words.switchTo(labelOf(agent.pick)))}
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

      <span className="kit-sr" role="status">
        {open ? words.working : ''}
      </span>
    </div>
  );
}
