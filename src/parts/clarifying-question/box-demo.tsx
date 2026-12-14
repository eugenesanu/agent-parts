'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { Shimmer } from '@/parts/kit/ui';

import { PromptBox } from '@/parts/prompt-box/prompt-box';
import { Preview, QuestionDock, type Choice, type Picked } from './clarifying-question';
import type { Story } from './stories';

import './box-demo.css';

/** "unsettled": something was typed that names nobody, or several people. The question is back in the chat, still open. */
type Phase = 'working' | 'asking' | 'unsettled' | 'sending' | 'sent';

/** Something typed that was not an answer, or that came after it, and what the agent said to it. */
interface Turn {
  you: string;
  agent: string;
}

interface Frame {
  phase: Phase;
  done: number;
  picked: Picked | null;
  /** The person's own words for it: the name of the choice, or what they typed. */
  answer: string;
  /** The picked choice, when it has a picture: that stands in the chat as the answer. */
  shot: Choice | null;
  text: string;
  turns: Turn[];
}

const START: Frame = { phase: 'working', done: 2, picked: null, answer: '', shot: null, text: '', turns: [] };

const pictureOf = ({ choices }: Story, picked: Picked) =>
  choices.find((choice) => choice.id === picked.id && choice.picture) ?? null;

const firstOf = ({ choices: [first] }: Story): Picked => ({ id: first!.id, title: first!.title });

/** One state of a story drawn still. */
function stateOf(story: Story, view: string): Frame | null {
  const asking: Frame = { ...START, phase: 'asking', done: story.steps.length };
  const first = firstOf(story);
  const states: Record<string, Frame> = {
    thinking: { ...START, done: 3 },
    asking,
    searching: { ...asking, text: story.typed },
    'no-match': { ...asking, phase: 'unsettled', turns: [{ you: story.odd, agent: String(story.read(story.odd)) }] },
    picked: {
      ...asking,
      phase: 'sent',
      picked: first,
      answer: first.title,
      shot: pictureOf(story, first),
    },
  };
  return states[view] ?? null;
}

const STEP_MS = 850;
/** How long a picked picture takes from the box to its place in the chat. */
const FLIGHT_MS = 560;

/** A picked picture in the chat. Its clip plays while the pointer or the keyboard is on it, and at a tap. */
function Shot({ choice, answer, still }: { choice: Choice; answer: string; still: boolean }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div
      className="cqb-user cqb-shot"
      onPointerEnter={(event) => event.pointerType !== 'touch' && setPlaying(true)}
      onPointerLeave={(event) => event.pointerType !== 'touch' && setPlaying(false)}
    >
      <button
        type="button"
        className="cqb-play"
        aria-label={`${playing ? 'Stop' : 'Play'} ${choice.title}`}
        data-playing={playing}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && setPlaying(true)}
        onBlur={() => setPlaying(false)}
        onClick={() => setPlaying(!playing)}
      >
        <Preview choice={choice} playing={playing} still={still}>
          <span className="cqb-play-mark" aria-hidden>
            <svg viewBox="0 0 12 12">
              <path d="M4 2.6v6.8L9.4 6z" />
            </svg>
          </span>
        </Preview>
      </button>
      <span className="cqb-shot-name">{answer}</span>
    </div>
  );
}

/** The question on top of the prompt box: the same five states as in the chat, with the box as the third row. */
export function QuestionOnBox({
  story,
  view,
  auto,
  frozen,
}: {
  story: Story;
  view: string;
  auto?: string;
  frozen: boolean;
}) {
  const [state] = useState(() => stateOf(story, view));
  const { steps } = story;
  const [frame, setFrame] = useState<Frame>(state ?? START);
  const [open, setOpen] = useState(!state || state.phase === 'working');
  const timers = useRef<number[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  // The picked picture in the box, about to leave for the chat, and where it stood.
  const leaves = useRef<{ frame: HTMLElement; rect: DOMRect } | null>(null);
  const turns = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const still = Boolean(state) && frozen;

  const patch = useCallback((change: Partial<Frame>) => setFrame((now) => ({ ...now, ...change })), []);
  const clear = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);
  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  const pick = useCallback(
    (picked: Picked) => {
      clear();
      pinned.current = true;
      // A pick answers from the rows, so whatever was being typed in the box stays there.
      patch({ picked, answer: picked.title });
      const shot = pictureOf(story, picked);
      // The choice holds its check for a moment, then the question leaves the box and stays in the chat.
      later(620, () => {
        const taken = root.current?.querySelector<HTMLElement>('[aria-pressed="true"] .cq-frame');
        leaves.current = taken ? { frame: taken, rect: taken.getBoundingClientRect() } : null;
        patch({ phase: 'sending', shot });
      });
      later(2600, () => patch({ phase: 'sent' }));
    },
    [story, clear, later, patch],
  );

  // A typed answer is in the chat at once, so the question leaves the box with it.
  const settle = useCallback(
    (picked: Picked, answer: string) => {
      clear();
      pinned.current = true;
      patch({ phase: 'sending', picked, answer, text: '' });
      later(1980, () => patch({ phase: 'sent' }));
    },
    [clear, later, patch],
  );

  // The picked picture goes from the box to its place in the chat. That place moves while the box closes under it, so
  // every frame aims at where it stands now.
  useLayoutEffect(() => {
    const leaving = leaves.current;
    const place = thread.current?.querySelector<HTMLElement>('.cqb-shot .cq-preview');
    const box = root.current;
    leaves.current = null;
    if (!leaving || !place || !box || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const flying = place.querySelector('img')!.cloneNode() as HTMLElement;
    flying.className = 'cqb-flying';
    box.append(flying);
    const { frame: taken, rect: from } = leaving;
    // One picture on its way, so neither end shows it until it lands.
    taken.style.visibility = 'hidden';
    place.dataset.awaited = 'true';
    const start = performance.now();
    let next = 0;
    const land = () => {
      cancelAnimationFrame(next);
      flying.remove();
      taken.style.visibility = '';
      delete place.dataset.awaited;
    };
    const step = (now: number) => {
      const gone = Math.min(1, Math.max(0, (now - start) / FLIGHT_MS));
      const eased = 1 - (1 - gone) ** 4;
      const [to, frameOf] = [place.getBoundingClientRect(), box.getBoundingClientRect()];
      // The stage can be drawn smaller than it is, on a card: the box's own width says by how much.
      const scale = frameOf.width / box.offsetWidth || 1;
      const between = (a: number, b: number) => a + (b - a) * eased;
      flying.style.width = `${between(from.width, to.width) / scale}px`;
      flying.style.transform = `translate(${(between(from.left, to.left) - frameOf.left) / scale}px, ${(between(from.top, to.top) - frameOf.top) / scale}px)`;
      if (gone < 1) next = requestAnimationFrame(step);
      else land();
    };
    step(start);
    return land;
  }, [frame.shot]);

  const send = (typed: string) => {
    // While it works there is nothing to answer yet: what was typed waits in the box.
    if (frame.phase === 'working' || frame.phase === 'sending' || (frame.phase === 'asking' && frame.picked)) return;
    pinned.current = true;
    if (frame.phase === 'sent') {
      patch({ text: '', turns: [...frame.turns, { you: typed, agent: 'Done.' }] });
      return;
    }
    const read = story.read(typed);
    if (typeof read !== 'string') {
      settle(read, typed);
      return;
    }
    clear();
    patch({
      phase: 'unsettled',
      text: '',
      turns: [...frame.turns, { you: typed, agent: read }],
    });
  };

  useEffect(() => {
    if (state) return clear;
    for (let done = START.done + 1; done <= steps.length; done += 1) {
      later((done - START.done) * STEP_MS, () => patch({ done }));
    }
    const asks = (steps.length - START.done) * STEP_MS + 500;
    later(asks, () => {
      patch({ phase: 'asking' });
      setOpen(false);
    });
    if (auto === 'pick' && !story.choices[0]!.clip) later(asks + 1900, () => pick(firstOf(story)));
    if (auto === 'pick' && story.choices[0]!.clip) {
      // A recording points at one clip, then at the other, then goes back and picks the first.
      const point = (type: string, index: number) =>
        root.current
          ?.querySelectorAll('.cq-row')
          [index]?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse' }));
      later(asks + 1000, () => point('pointerover', 0));
      later(asks + 5200, () => (point('pointerout', 0), point('pointerover', 1)));
      later(asks + 9400, () => point('pointerout', 1));
      later(asks + 9900, () => pick(firstOf(story)));
    }
    if (auto === 'search') {
      const { typed } = story;
      const answer = story.read(typed);
      typed.split('').forEach((_, index) => {
        later(asks + 1500 + index * 120, () => patch({ text: typed.slice(0, index + 1) }));
      });
      later(asks + 1500 + typed.length * 120 + 700, () => typeof answer !== 'string' && settle(answer, typed));
    }
    return clear;
  }, [story, steps, state, auto, clear, later, patch, pick, settle]);

  // The thread keeps its end in view while the box under it grows and shrinks, until the person scrolls up.
  const atEnd = () => {
    const box = thread.current;
    return !box || box.scrollHeight - box.scrollTop - box.clientHeight < 24;
  };
  const letGo = () => requestAnimationFrame(() => (pinned.current = atEnd()));
  useLayoutEffect(() => {
    const box = thread.current;
    if (!box || !turns.current) return;
    const watch = new ResizeObserver(() => {
      if (pinned.current) box.scrollTop = box.scrollHeight;
    });
    watch.observe(box);
    watch.observe(turns.current);
    return () => watch.disconnect();
  }, []);

  const { phase, done, picked, answer, shot, text } = frame;
  const answered = phase === 'sending' || phase === 'sent';
  // What was typed before the answer stands above it in the chat, and what came after it under it.
  const [before, setBefore] = useState(0);
  if (!answered && before !== frame.turns.length) setBefore(frame.turns.length);

  const draw = (list: Turn[], from: number) =>
    list.map((turn, index) => [
      <div key={`you-${from + index}`} className="cqb-user">
        {turn.you}
      </div>,
      <div key={`agent-${from + index}`}>
        <p className="cqb-say">{turn.agent}</p>
      </div>,
    ]);

  return (
    <div ref={root} className="cqb" data-still={still}>
      <div
        ref={thread}
        className="cqb-thread"
        onWheel={letGo}
        onTouchMove={letGo}
        onScroll={() => {
          if (atEnd()) pinned.current = true;
        }}
      >
        <div ref={turns} className="cqb-turns">
          <div className="cqb-user">{story.request}</div>

          <div>
            {phase === 'working' ? (
              <Shimmer className="cqb-working">{story.working}</Shimmer>
            ) : (
              <button
                type="button"
                className="cqb-line"
                aria-expanded={open}
                onClick={() => {
                  pinned.current = false;
                  setOpen(!open);
                }}
              >
                <span className="cqb-swap">{steps.length} steps done</span>
                <ChevronDown aria-hidden />
              </button>
            )}
            <div className="cqb-fold" data-open={open} inert={!open}>
              <div className="cqb-fold-in">
                <ul className="cqb-steps">
                  {steps.slice(0, done + 1).map(([now, past], index) => (
                    <li key={past} className="cqb-step" data-done={index < done}>
                      <span className="cqb-mark" aria-hidden>
                        <i />
                        <svg viewBox="0 0 12 12">
                          <path d="M2.4 6.4l2.4 2.4 4.8-5.3" pathLength={1} />
                        </svg>
                      </span>
                      <span key={index < done ? 'past' : 'now'} className="cqb-swap">
                        {index < done ? past : now}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {phase !== 'working' && <p className="cqb-say">{story.ready}</p>}
            {(answered || phase === 'unsettled') && <p className="cqb-say">{story.question}</p>}
          </div>

          {draw(frame.turns.slice(0, before), 0)}

          {answered && picked && (
            <>
              {shot ? <Shot choice={shot} answer={answer} still={still} /> : <div className="cqb-user">{answer}</div>}
              <div>
                {phase === 'sending' ? (
                  <Shimmer className="cqb-working">{story.sending}</Shimmer>
                ) : (
                  <p className="cqb-say">{story.sent(picked)}</p>
                )}
              </div>
            </>
          )}

          {draw(frame.turns.slice(before), before)}
        </div>
      </div>

      <QuestionDock
        ask={phase === 'asking' ? { question: story.question, choices: story.choices } : null}
        picked={picked}
        onPick={pick}
        still={still}
      >
        <PromptBox
          value={text}
          onChange={(value) => patch({ text: value })}
          onSend={send}
          placeholder={phase === 'asking' ? story.placeholder : undefined}
          still={still}
        />
      </QuestionDock>
    </div>
  );
}
