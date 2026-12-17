'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { holdOnce, usePress } from '@/parts/kit/ui';

import './tool-permissions.css';

export type Level = 'allow' | 'ask' | 'off';
export type Answer = 'once' | 'always' | 'deny';

export interface Tool {
  id: string;
  name: string;
  /** A few grey words on its reach: "Any customer on file". */
  line: string;
  icon: ReactNode;
  level: Level;
}

export interface ToolGroup {
  name: string;
  tools: Tool[];
}

export interface ToolAsk {
  /** The tool the agent wants to use. */
  tool: string;
  /** What it wants to do, in a few words: "Email Anna Keller". */
  title: string;
  /** The thing itself, so the person can judge it: the message, the amount. */
  detail?: string;
}

export interface ToolPermissionsProps {
  title: string;
  groups: ToolGroup[];
  onChange: (toolId: string, level: Level) => void;
  /** The agent's request, while it waits for an answer. Always allow also sets that tool to Allow. */
  ask?: ToolAsk | null;
  /**
   * Called once for each request: the second press of a double click, a held Enter and a press in the first moment of
   * a new request are ignored. Return the request's promise, and presses are ignored until it settles.
   */
  onAnswer?: (answer: Answer) => void | Promise<unknown>;
  /** A tool whose row lights up for a moment, after Always allow has changed it. */
  lit?: string | undefined;
  words?: Partial<Omit<typeof WORDS, 'levels'>> & { levels?: Partial<typeof WORDS.levels> };
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  levels: { allow: 'Allow', ask: 'Ask', off: 'Off' } satisfies Record<Level, string>,
  asking: 'Asking you',
  allowed: (count: number, total: number) => `${count} of ${total} allowed`,
  asks: 'The agent asks',
  once: 'Allow once',
  always: 'Always allow',
  deny: 'Deny',
};

const LEVELS: Level[] = ['allow', 'ask', 'off'];

/** A request is told apart by its words: an app may hand in the same one as a new object each time it draws. */
const wordsOf = (ask: ToolAsk | null) => ask && [ask.tool, ask.title, ask.detail].join('\n');

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="tp-fold" data-open={open}>
      <div className="tp-fold-in" inert={!open}>
        {children}
      </div>
    </div>
  );
}

/**
 * What an agent may do, one row per tool, each set to Allow, Ask or Off. When the agent asks to use a tool that is
 * set to Ask, the request opens under the list, so no switch moves: allow it once (one wave of colour confirms it),
 * always allow it (which slides that row to Allow), or deny it.
 */
export function ToolPermissions({
  title,
  groups,
  onChange,
  ask = null,
  onAnswer,
  lit,
  words: ownWords,
  still = false,
}: ToolPermissionsProps) {
  const words = { ...WORDS, ...ownWords, levels: { ...WORDS.levels, ...ownWords?.levels } };
  // The request stays drawn while its block folds away.
  const [shown, setShown] = useState(ask);
  if (ask && ask !== shown) setShown(ask);
  const root = useRef<HTMLDivElement>(null);
  // An answer folds its keys away, so the keyboard goes to the switch of the tool that asked.
  const refocus = useRef<string | null>(null);

  const request = wordsOf(ask);
  const press = usePress(request);

  // Allow once changes no row, so the light confirms it, once the app has carried it out and the request is gone. Here is
  // the request it was said to; the next one to come up puts the light out, so it can be sent again.
  const [granted, setGranted] = useState<string | null>(null);
  const [seen, setSeen] = useState(request);
  if (request !== seen) {
    setSeen(request);
    if (request) setGranted(null);
  }

  const reply = (event: { detail: number }, answer: Answer) =>
    press(event, () => {
      if (shown && root.current?.contains(document.activeElement)) refocus.current = shown.tool;
      const done = onAnswer?.(answer);
      if (answer !== 'once') setGranted(null);
      else if (done instanceof Promise) {
        done.then(
          () => setGranted(request),
          () => {},
        );
      } else setGranted(request);
      return done;
    });

  useEffect(() => {
    const want = refocus.current;
    if (ask || !want) return;
    refocus.current = null;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !root.current?.contains(focused)) return;
    root.current
      ?.querySelector<HTMLElement>(`.tp-row[data-id="${want}"] button[aria-pressed="true"]`)
      ?.focus({ preventScroll: true });
  }, [ask]);

  const tools = groups.flatMap((group) => group.tools);
  const allowed = tools.filter((tool) => tool.level === 'allow').length;
  const pill = ask ? words.asking : words.allowed(allowed, tools.length);
  const asked = tools.find((tool) => tool.id === shown?.tool);

  return (
    <div ref={root} className="tp" data-still={still} onKeyDown={holdOnce}>
      <span className="kit-light" data-on={!ask && granted !== null && granted === wordsOf(shown)} aria-hidden />
      <div className="tp-head">
        <div className="tp-title">{title}</div>
        <span className="tp-pill" role="status" data-asking={Boolean(ask)}>
          <span key={pill} className="tp-pill-words">
            {pill}
          </span>
        </span>
      </div>

      {groups.map((group) => (
        <section key={group.name} className="tp-group" aria-label={group.name}>
          <div className="tp-group-name" aria-hidden>
            {group.name}
          </div>
          {group.tools.map((tool) => (
            <div key={tool.id} className="tp-row" data-id={tool.id} data-level={tool.level} data-lit={tool.id === lit}>
              <span className="tp-icon" aria-hidden>
                {tool.icon}
              </span>
              <span className="tp-words">
                <span className="tp-name">{tool.name}</span>
                <span className="tp-line">{tool.line}</span>
              </span>
              <div className="tp-switch" role="group" aria-label={tool.name} data-at={tool.level}>
                {LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={tool.level === level}
                    onClick={() => onChange(tool.id, level)}
                  >
                    {words.levels[level]}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}

      {onAnswer && (
        <Fold open={Boolean(ask)}>
          <div className="tp-ask" role="group" aria-label={words.asks}>
            {/* Starts like the tool's own row, so it is plain which one is asking. */}
            <div className="tp-ask-head">
              {asked && (
                <span className="tp-icon" aria-hidden>
                  {asked.icon}
                </span>
              )}
              <span className="tp-words">
                <span className="tp-name">{shown?.title}</span>
              </span>
            </div>
            {shown?.detail && <div className="tp-ask-detail">{shown.detail}</div>}
            <div className="tp-ask-keys">
              <button type="button" className="tp-deny" onClick={(event) => reply(event, 'deny')}>
                {words.deny}
              </button>
              <div className="tp-ask-yes">
                <button type="button" className="tp-key" onClick={(event) => reply(event, 'always')}>
                  {words.always}
                </button>
                <button type="button" className="tp-key" data-lit="true" onClick={(event) => reply(event, 'once')}>
                  {words.once}
                </button>
              </div>
            </div>
          </div>
        </Fold>
      )}
    </div>
  );
}
