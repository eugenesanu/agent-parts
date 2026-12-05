'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, ChevronLeft } from 'lucide-react';

import './plan.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type StepState = 'done' | 'running' | 'waiting' | 'queued';

export interface Step {
  id: string;
  text: string;
  state: StepState;
  /** A quiet line under the step, for example the answers the person gave. */
  note?: string;
}

export interface Choice {
  id: string;
  label: string;
  /** What picking it means, in one line. */
  detail?: string;
  /** The agent's own pick. One per question at most. */
  recommended?: boolean;
}

export interface Question {
  id: string;
  text: string;
  choices: Choice[];
  /** Adds a last row where the person can type their own answer. */
  other?: boolean;
}

export interface PlanProps {
  title?: string;
  steps: Step[];
  /** What the waiting step needs to know before it can go on. They open inside that step, one at a time. */
  questions?: Question[];
  /** Answers already given, by question id. The first question without one is shown. */
  defaultAnswers?: Record<string, string>;
  /** Called once every question has an answer: the label of the choice, or what the person typed. */
  onAnswered?: (answers: Record<string, string>) => void;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  step: (at: number, of: number) => `Step ${at} of ${of}`,
  waiting: 'Waiting for you',
  done: 'Done',
  recommended: 'Recommended',
  other: 'Something else',
  otherHint: 'Say what you want',
  send: 'Answer',
  back: 'Previous question',
  count: (at: number, of: number) => `${at} of ${of}`,
  skip: 'Skip, use recommended',
};

/** How long a picked row shows its check before the next question comes, and how long the old one takes to fade, in ms. */
const DWELL = 300;
const FADE = 150;

/** Swaps one piece of text for the next, and eases its box to the new width. */
function Swap({ value }: { value: string }) {
  const [now, setNow] = useState({ value, turn: 0 });
  const [gone, setGone] = useState<string | null>(null);
  const [wide, setWide] = useState<number>();
  const node = useRef<HTMLSpanElement>(null);

  if (value !== now.value) {
    setGone(now.value);
    setNow({ value, turn: now.turn + 1 });
  }

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    const measure = () => setWide(element.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [now.turn]);

  return (
    <span className="pl-swap" style={wide !== undefined ? { width: wide } : undefined}>
      {gone !== null && (
        <span key={`gone-${now.turn}`} className="pl-swap-gone" aria-hidden>
          {gone}
        </span>
      )}
      <span key={now.turn} ref={node} className="pl-swap-now" data-fresh={now.turn > 0}>
        {now.value}
      </span>
    </span>
  );
}

export function Plan({
  title = 'Plan',
  steps,
  questions = [],
  defaultAnswers,
  onAnswered,
  words: ownWords,
  still = false,
}: PlanProps) {
  const words = { ...WORDS, ...ownWords };
  const [answers, setAnswers] = useState<Record<string, string>>(defaultAnswers ?? {});
  const [index, setIndex] = useState(() => {
    const first = questions.findIndex((question) => !(defaultAnswers ?? {})[question.id]);
    return first < 0 ? Math.max(0, questions.length - 1) : first;
  });
  // The row just picked. It keeps its check for a moment, so the click is seen to land before the next question comes.
  const [picked, setPicked] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [fading, setFading] = useState(false);
  const [tall, setTall] = useState<number>();
  const timers = useRef<number[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const refocus = useRef<'choice' | 'input' | null>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Set when the last answer is given from the keyboard: the status line takes focus once the questions fold away.
  const handOff = useRef(false);

  const waiting = steps.find((step) => step.state === 'waiting');
  // The step the questions belong to. It keeps them while they fold away after the last answer.
  const host = useRef<string | undefined>(undefined);
  if (waiting) host.current = waiting.id;
  const hostId = host.current;
  // A step that asks again, or the next one to ask, starts its questions afresh. Undefined until the first ask, so it
  // keeps defaultAnswers; null between asks.
  const [askFor, setAskFor] = useState<string | null | undefined>(waiting?.id);
  const asksNow = waiting ? waiting.id : askFor === undefined ? undefined : null;
  if (asksNow !== askFor) {
    setAskFor(asksNow);
    if (waiting && askFor !== undefined) {
      setAnswers({});
      setIndex(0);
      setPicked(null);
      setTyping(false);
      setDraft('');
      setFading(false);
    }
  }
  const asking = Boolean(waiting) && questions.length > 0;
  const question = questions[index];
  const allDone = steps.every((step) => step.state === 'done');
  const at = Math.max(1, steps.findIndex((step) => step.state === 'running' || step.state === 'waiting') + 1);
  const status = allDone ? words.done : waiting ? words.waiting : words.step(at, steps.length);

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  // What the last ask still had on its way must not move the new one on.
  useLayoutEffect(() => {
    if (!askFor) return;
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, [askFor]);

  // The question's room follows its height, so a longer question opens the card smoothly instead of jumping.
  useLayoutEffect(() => {
    const element = inner.current;
    if (!element) return;
    const measure = () => setTall(element.offsetHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
    // The panel is only in the page once a step asks, so the watch starts then, again for each new ask.
  }, [hostId, askFor]);

  useEffect(() => {
    const want = refocus.current;
    refocus.current = null;
    if (!want) return;
    root.current
      ?.querySelector<HTMLElement>(want === 'input' ? '.pl-input' : '.pl-choice')
      ?.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (asking || !handOff.current) return;
    handOff.current = false;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !root.current?.contains(focused)) return;
    pill.current?.focus({ preventScroll: true });
  }, [asking]);

  const later = (ms: number, run: () => void) => {
    if (still || ms === 0 || reducedMotion()) run();
    else timers.current.push(window.setTimeout(run, ms));
  };

  const finish = (all: Record<string, string>) => onAnswered?.(all);

  const stop = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };

  const choose = (value: string, mark: string) => {
    if (!question || picked) return;
    const next = { ...answers, [question.id]: value };
    const hadFocus = Boolean(root.current?.contains(document.activeElement));
    setAnswers(next);
    setPicked(mark);
    later(DWELL, () => {
      if (index >= questions.length - 1) {
        if (hadFocus) handOff.current = true;
        finish(next);
        return;
      }
      setFading(true);
      later(FADE, () => {
        setIndex(index + 1);
        setPicked(null);
        setTyping(false);
        setDraft('');
        setFading(false);
        if (hadFocus) refocus.current = 'choice';
      });
    });
  };

  const back = () => {
    stop();
    setPicked(null);
    setFading(false);
    setTyping(false);
    setIndex(Math.max(0, index - 1));
    refocus.current = 'choice';
  };

  // Skipping answers what is left with the agent's own picks, and says so in the step's note.
  const skip = () => {
    // A picked row is already on its way to the next question or to the end.
    if (picked) return;
    if (root.current?.contains(document.activeElement)) handOff.current = true;
    const next = { ...answers };
    for (const item of questions.slice(index)) {
      next[item.id] = (item.choices.find((choice) => choice.recommended) ?? item.choices[0])?.label ?? '';
    }
    setAnswers(next);
    finish(next);
  };

  const submitOther = (event: FormEvent) => {
    event.preventDefault();
    const value = draft.trim();
    if (value) choose(value, 'other');
  };

  const onOtherKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    setTyping(false);
    refocus.current = 'choice';
  };

  const mine = question ? answers[question.id] : undefined;
  const typedOwn = Boolean(question && mine && !question.choices.some((choice) => choice.label === mine));

  return (
    <div ref={root} className="pl" data-still={still}>
      <div className="pl-head">
        <div className="pl-title">{title}</div>
        <span
          ref={pill}
          className="pl-pill"
          data-tone={allDone ? 'done' : waiting ? 'wait' : 'run'}
          role="status"
          tabIndex={-1}
        >
          <Swap value={status} />
        </span>
      </div>

      <ol className="pl-steps">
        {steps.map((step) => (
          <li key={step.id} className="pl-step" data-state={step.state}>
            <div className="pl-step-row">
              <span className="pl-mark" aria-hidden>
                <span className="pl-mark-ring" />
                <span className="pl-mark-spin" />
                <svg className="pl-mark-check" viewBox="0 0 12 12">
                  <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
                </svg>
              </span>
              <span className="pl-step-text">{step.text}</span>
            </div>

            <div className="pl-fold" data-open={Boolean(step.note)}>
              <div className="pl-fold-in">
                <div className="pl-note">{step.note}</div>
              </div>
            </div>

            {/* The question sits inside the step it holds up, so what is asked and why are one thing. */}
            {question && step.id === hostId && (
              <div className="pl-fold" data-open={asking && step.state === 'waiting'}>
                <div className="pl-fold-in" inert={!(asking && step.state === 'waiting')}>
                  <div className="pl-ask">
                    <div className="pl-ask-room" style={tall !== undefined ? { height: tall } : undefined}>
                      <div ref={inner} className="pl-ask-in" data-fading={fading}>
                        <div className="pl-question">{question.text}</div>
                        <div className="pl-choices" role="group" aria-label={question.text}>
                          {question.choices.map((choice) => {
                            const on = picked ? picked === choice.id : mine === choice.label;
                            return (
                              <button
                                key={choice.id}
                                type="button"
                                className="pl-choice"
                                data-on={on}
                                aria-pressed={on}
                                onClick={() => choose(choice.label, choice.id)}
                              >
                                <span className="pl-choice-top">
                                  <span className="pl-choice-label">{choice.label}</span>
                                  {choice.recommended && <span className="pl-tag">{words.recommended}</span>}
                                  <svg className="pl-choice-check" viewBox="0 0 12 12" aria-hidden>
                                    <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
                                  </svg>
                                </span>
                                {choice.detail && <span className="pl-choice-detail">{choice.detail}</span>}
                              </button>
                            );
                          })}
                          {question.other &&
                            (typing ? (
                              <form className="pl-other" onSubmit={submitOther}>
                                <input
                                  className="pl-input"
                                  value={draft}
                                  placeholder={words.otherHint}
                                  aria-label={words.other}
                                  onChange={(event) => setDraft(event.target.value)}
                                  onKeyDown={onOtherKey}
                                />
                                <button
                                  type="submit"
                                  className="pl-send"
                                  data-ready={draft.trim().length > 0}
                                  aria-label={words.send}
                                  data-tip={words.send}
                                >
                                  <ArrowUp />
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                className="pl-choice pl-choice-quiet"
                                data-on={picked ? picked === 'other' : typedOwn}
                                onClick={() => {
                                  setDraft(typedOwn && mine ? mine : '');
                                  setTyping(true);
                                  refocus.current = 'input';
                                }}
                              >
                                <span className="pl-choice-top">
                                  <span className="pl-choice-label">{typedOwn && mine ? mine : words.other}</span>
                                  <svg className="pl-choice-check" viewBox="0 0 12 12" aria-hidden>
                                    <path d="M2.5 6.4l2.3 2.3 4.7-5" pathLength={1} />
                                  </svg>
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    <div className="pl-ask-foot">
                      <span className="pl-pager">
                        <button
                          type="button"
                          className="pl-back"
                          data-on={index > 0}
                          aria-label={words.back}
                          data-tip={words.back}
                          aria-hidden={index === 0}
                          tabIndex={index > 0 ? 0 : -1}
                          onClick={back}
                        >
                          <ChevronLeft />
                        </button>
                        {questions.length > 1 && (
                          <span className="pl-count">{words.count(index + 1, questions.length)}</span>
                        )}
                      </span>
                      <button type="button" className="pl-skip" onClick={skip}>
                        {words.skip}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
