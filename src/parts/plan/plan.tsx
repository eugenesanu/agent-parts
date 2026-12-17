'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp } from 'lucide-react';

import { composing, CornerGlow, holdOnce, Shimmer, usePress } from '@/parts/kit/ui';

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
  /** The agent's own pick. One per question at most. With none on a question, the person answers it: Skip stays away. */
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
  /** Without it, `words.title`. */
  title?: string;
  steps: Step[];
  /**
   * What the waiting step needs to know before it can go on. They open inside that step, one at a time. A step that has
   * a follow-up gives a new list: the answers to questions still on it stand, and the first open one is shown.
   */
  questions?: Question[];
  /** Answers already given, by question id. The first question without one is shown. */
  defaultAnswers?: Record<string, string>;
  /**
   * Called once every question has an answer: the label of the choice, or what the person typed. Return the request and
   * the keys wait until it has settled. Keep the step waiting when it failed, and the person can answer again.
   */
  onAnswered?: (answers: Record<string, string>) => void | Promise<unknown>;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  title: 'Plan',
  step: (at: number, of: number) => `Step ${at} of ${of}`,
  waiting: 'Waiting for you',
  done: 'Done',
  recommended: 'Recommended',
  other: 'Something else',
  otherHint: 'Say what you want',
  send: 'Answer',
  back: 'Back',
  count: (at: number, of: number) => `${at} of ${of}`,
  skip: 'Skip, use recommended',
};

/** How long a picked row shows its check before the next question comes, and how long the old one takes to fade, in ms. */
const DWELL = 320;
const FADE = 150;

/** The question to show: the first without an answer, or the last one when each has its answer. */
const openAt = (questions: Question[], answers: Record<string, string>) => {
  const first = questions.findIndex((question) => !answers[question.id]);
  return first < 0 ? Math.max(0, questions.length - 1) : first;
};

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
  title: ownTitle,
  steps,
  questions = [],
  defaultAnswers,
  onAnswered,
  words: ownWords,
  still = false,
}: PlanProps) {
  const words = { ...WORDS, ...ownWords };
  const title = ownTitle ?? words.title;
  const [answers, setAnswers] = useState<Record<string, string>>(defaultAnswers ?? {});
  const [index, setIndex] = useState(() => openAt(questions, defaultAnswers ?? {}));
  // The row just picked. It keeps its check for a moment, so the click is seen to land before the next question comes.
  const [picked, setPicked] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  // What the person typed for each question. It stays when they close the field, or go back and forth.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [fading, setFading] = useState(false);
  const [tall, setTall] = useState<number>();
  const timers = useRef<number[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const refocus = useRef<'choice' | 'input' | null>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Set when the last answer is given from the keyboard: the status line takes focus once the questions fold away.
  const handOff = useRef(false);
  // The request the app gave back for the answers, while it is open.
  const saving = useRef<Promise<unknown> | null>(null);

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
      setDrafts({});
      setFading(false);
    }
  }
  // The step asks something more while it still waits. A question the person has not answered yet stays in front of them.
  const ids = questions.map((question) => question.id);
  const [had, setHad] = useState(ids);
  if (ids.join() !== had.join()) {
    setHad(ids);
    const shown = had[index];
    if (waiting && asksNow === askFor && (ids[index] !== shown || (shown !== undefined && answers[shown]))) {
      const kept = Object.fromEntries(Object.entries(answers).filter(([id]) => ids.includes(id)));
      setAnswers(kept);
      setIndex(openAt(questions, kept));
      setPicked(null);
      setTyping(false);
      setFading(false);
    }
  }
  const asks = ids.join();
  const asking = Boolean(waiting) && questions.length > 0;
  const question = questions[index];
  const draft = (question && drafts[question.id]) ?? '';
  const write = (text: string) => {
    if (question) setDrafts((all) => ({ ...all, [question.id]: text }));
  };
  const allDone = steps.length > 0 && steps.every((step) => step.state === 'done');
  const at = Math.max(1, steps.findIndex((step) => step.state === 'running' || step.state === 'waiting') + 1);
  const status = allDone ? words.done : waiting ? words.waiting : words.step(at, steps.length);

  // One guard for the choices, Back, Skip and Answer: they all answer, and each question makes them new keys.
  const press = usePress(`${askFor}|${asks}|${index}`);

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  // What the last ask still had on its way must not move the new one on.
  useLayoutEffect(() => {
    if (!askFor) return;
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    saving.current = null;
  }, [askFor, asks]);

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

  // The questions folded away, or the step asks something more: then the keyboard goes to its first choice.
  useEffect(() => {
    if (!handOff.current) return;
    handOff.current = false;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !root.current?.contains(focused)) return;
    const next = asking ? root.current?.querySelector<HTMLElement>('.pl-choice') : pill.current;
    next?.focus({ preventScroll: true });
  }, [asking, asks]);

  const later = (ms: number, run: () => void) => {
    if (still || ms === 0 || reducedMotion()) run();
    else timers.current.push(window.setTimeout(run, ms));
  };

  const finish = (all: Record<string, string>) => {
    const answer = onAnswered?.(all);
    if (!(answer instanceof Promise)) return;
    saving.current = answer;
    const free = () => {
      if (saving.current === answer) saving.current = null;
    };
    answer.then(free, free);
    return answer;
  };

  const stop = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };

  /** Settles once the next question is there, or once the app has taken the answers. */
  const choose = (value: string, mark: string) => {
    if (!question) return;
    const next = { ...answers, [question.id]: value };
    const hadFocus = Boolean(root.current?.contains(document.activeElement));
    setAnswers(next);
    setPicked(mark);
    return new Promise<unknown>((settle) => {
      later(DWELL, () => {
        if (index >= questions.length - 1) {
          if (hadFocus) handOff.current = true;
          settle(finish(next));
          return;
        }
        setFading(true);
        later(FADE, () => {
          setIndex(index + 1);
          setPicked(null);
          setTyping(false);
          setFading(false);
          if (hadFocus) refocus.current = 'choice';
          settle(null);
        });
      });
    });
  };

  const back = () => {
    // The answers are with the app: changing one now would send them twice.
    if (saving.current) return;
    stop();
    setPicked(null);
    setFading(false);
    setTyping(false);
    setIndex(Math.max(0, index - 1));
    refocus.current = 'choice';
  };

  // Skip stands only where the agent has a pick for this question and for every one still open: it never answers for the
  // person with a choice nobody made.
  const pickOf = (item: Question) => item.choices.find((choice) => choice.recommended);
  const skippable = questions.every((item, at) => (at !== index && answers[item.id]) || pickOf(item));

  // A follow-up without a pick takes Skip away. A keyboard on it goes to the choices.
  const skipKey = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return;
    return () => {
      if (document.activeElement === node) refocus.current = 'choice';
    };
  }, []);

  // Skipping answers what is left with the agent's own picks. What the person answered before going back stands.
  const skip = () => {
    if (root.current?.contains(document.activeElement)) handOff.current = true;
    const next = { ...answers };
    for (const item of questions) {
      const own = pickOf(item);
      if (!next[item.id] && own) next[item.id] = own.label;
    }
    setAnswers(next);
    return finish(next);
  };

  const submitOther = (event: FormEvent) => {
    event.preventDefault();
    const value = draft.trim();
    if (value) press(null, () => choose(value, 'other'));
  };

  const onOtherKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // While a word is being put together, Enter and Escape belong to it: that Enter picks the word and must not send.
    if (composing(event)) {
      if (event.key === 'Enter') event.preventDefault();
      return;
    }
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    setTyping(false);
    refocus.current = 'choice';
  };

  const mine = question ? answers[question.id] : undefined;
  const typedOwn = Boolean(question && mine && !question.choices.some((choice) => choice.label === mine));

  return (
    <div ref={root} className="pl" data-still={still} onKeyDown={holdOnce}>
      {/* Out while a step waits for the person: then nothing on the card is under way. */}
      <CornerGlow on={!waiting && steps.some((step) => step.state === 'running')} />
      <div className="pl-head">
        <div className="pl-title">{title}</div>
        <span
          ref={pill}
          className="pl-pill"
          data-tone={allDone ? 'done' : waiting ? 'wait' : 'run'}
          role="status"
          tabIndex={-1}
          // With no steps yet there is nothing to count.
          hidden={steps.length === 0}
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
              <Shimmer on={step.state === 'running'} className="pl-step-text">
                {step.text}
              </Shimmer>
              {/* Which question this is, on the step it holds up. */}
              {step.id === hostId && questions.length > 1 && (
                <span className="pl-count" data-on={asking && step.state === 'waiting'}>
                  <Swap value={words.count(index + 1, questions.length)} />
                </span>
              )}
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
                                onClick={(event) => press(event, () => choose(choice.label, choice.id))}
                              >
                                <span className="pl-choice-top">
                                  <span className="pl-choice-label">{choice.label}</span>
                                  {choice.recommended && <span className="pl-tag">{words.recommended}</span>}
                                  <svg className="pl-choice-check" viewBox="0 0 24 24" aria-hidden>
                                    <path d="M4 12l5 5L20 6" pathLength={1} />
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
                                  onChange={(event) => write(event.target.value)}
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
                                onClick={(event) =>
                                  press(event, () => {
                                    if (!draft && typedOwn && mine) write(mine);
                                    setTyping(true);
                                    refocus.current = 'input';
                                  })
                                }
                              >
                                <span className="pl-choice-top">
                                  <span className="pl-choice-label">{typedOwn && mine ? mine : words.other}</span>
                                  <svg className="pl-choice-check" viewBox="0 0 24 24" aria-hidden>
                                    <path d="M4 12l5 5L20 6" pathLength={1} />
                                  </svg>
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    {/* Shut for one question without a pick. With more it keeps its room, for the Back or the Skip to come. */}
                    <div className="pl-fold pl-ask-end" data-open={skippable || questions.length > 1}>
                      <div className="pl-fold-in">
                        <div className="pl-ask-foot">
                          {index > 0 && (
                            <button type="button" className="pl-back" onClick={(event) => press(event, back)}>
                              {words.back}
                            </button>
                          )}
                          {skippable && (
                            <button
                              ref={skipKey}
                              type="button"
                              className="pl-skip"
                              onClick={(event) => press(event, skip)}
                            >
                              {words.skip}
                            </button>
                          )}
                        </div>
                      </div>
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
