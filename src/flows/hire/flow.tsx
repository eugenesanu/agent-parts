'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

import { AutonomyDial } from '@/parts/autonomy-dial/autonomy-dial';
import { ClarifyingQuestion, Typed as TypedLine, type Picked } from '@/parts/clarifying-question/clarifying-question';
import { ConfidenceFader } from '@/parts/confidence-fader/confidence-fader';
import { ConnectSources, type Source, type SourceStatus } from '@/parts/connect-sources/connect-sources';
import { BotIcon } from '@/parts/kit/icons';
import { Button, Pill } from '@/parts/kit/ui';
import { Plan, type StepState } from '@/parts/plan/plan';
import { SampleFirst, type SampleState } from '@/parts/sample-first/sample-first';
import { TalkToType, type Listening } from '@/parts/talk-to-type/talk-to-type';
import { TeachRule, type RuleState } from '@/parts/teach-rule/teach-rule';
import { ThinkingLine, type Status as ThinkStatus } from '@/parts/thinking-line/thinking-line';
import { Segmented } from '@/site/segmented';
import {
  ACTIONS,
  ADMIN,
  AGENT,
  BRIEF,
  BRIEF_WORDS,
  CAUGHT,
  JOB_LEAD,
  JOB_NOTE,
  JOB_PLACEHOLDER,
  JOB_THOUGHTS,
  LATE_CHOICES,
  LATE_OTHER,
  LATE_QUESTION,
  LEVEL_LEAD,
  LEVEL_PICK,
  LEVEL_START,
  LEVELS,
  LIVE_AT,
  LIVE_LEAD,
  NEEDED,
  OWN_BY_LEVEL,
  PAST,
  PAUSED_SAID,
  PLAN_STEPS,
  PRODUCT,
  REQUEST,
  ROUNDS,
  RULE_SCOPES,
  RULE_SUMMARY,
  SURE_LEAD,
  SURE_START,
  SURE_SWEEP,
  TOOLS,
  TOOLS_LEAD,
  TRIAL_LEAD,
  WAITING,
  lateSaid,
  liveSaid,
  type PlanId,
  type TrialItem,
} from './story';

import './flow.css';

type Scene = PlanId;
type LiveState = 'draft' | 'live' | 'paused';

const STEPS: { id: Scene; label: string }[] = [
  { id: 'job', label: 'Job' },
  { id: 'tools', label: 'Tools' },
  { id: 'limits', label: 'Limits' },
  { id: 'trial', label: 'Trial' },
  { id: 'live', label: 'Go live' },
];

interface Think {
  status: ThinkStatus;
  reached: number;
  seconds: number;
}

interface Job {
  phase: 'brief' | 'thinking' | 'question' | 'card';
  listening: Listening | null;
  /** The box's words from before the mic was pressed, and how many words of the take it has heard since. */
  base: string;
  heard: number;
  /** The words in the box while it does not listen, and the brief once it was sent. */
  text: string;
  brief: string;
  think: Think;
  /** The answer to the one thing the brief left open. */
  late: Picked | null;
  said: boolean;
  confirmed: boolean;
}

interface SourceRow {
  status: SourceStatus;
  counted: boolean;
}

interface Limits {
  part: 'dial' | 'sure';
  level: number;
  turned: boolean;
  levelSaved: boolean;
  sure: number;
  /** True while the film slides the fader, so the dots follow at once. */
  moving: boolean;
  moved: boolean;
  sureSaved: boolean;
}

interface Trial {
  state: SampleState;
  /** Which five it is on, how many of them are done, and how many were marked wrong in the rounds before. */
  round: number;
  made: number;
  missed: number;
  wrong: string[];
  /** The rule a wrong one led to: not there, asked about, saved, or passed over. */
  rule: RuleState | null;
  ruleFor: string | null;
  ruleText: string;
  scope: string;
  continued: boolean;
}

interface World {
  scene: Scene;
  plan: Record<PlanId, StepState>;
  notes: Partial<Record<PlanId, string>>;
  job: Job;
  sources: Record<string, SourceRow>;
  open: string | null;
  continued: boolean;
  limits: Limits;
  trial: Trial;
  live: LiveState;
}

/* How long each beat takes, in ms. */
const WORD_MS = 300;
const SETTLE_MS = 480;
const CONNECT_MS = 1300;
const COUNT_MS = 700;
const SAMPLE_MS = 520;
const SURE_STEP_MS = 34;
const SURE_REST_MS = 520;
const LEAVE_MS = 180;
/** A key that has just turned into another one takes no press for this long: the second press of a double-click. */
const SWAP_GUARD_MS = 400;

const SAMPLE = ROUNDS[0]?.length ?? 5;
const FIRST_SCOPE = RULE_SCOPES[0]?.id ?? '';
const SURE_PICK = SURE_SWEEP.at(-1) ?? SURE_START;

const join = (...parts: string[]) => parts.filter(Boolean).join(' ');
const listed = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const levelName = (index: number) => LEVELS[index]?.name ?? '';
const itemsOf = (round: number): TrialItem[] => ROUNDS[round % ROUNDS.length] ?? [];
const itemOf = (id: string | null) => ROUNDS.flat().find((item) => item.id === id);

const planOf = (set: Partial<Record<PlanId, StepState>>) =>
  Object.fromEntries(PLAN_STEPS.map((step) => [step.id, set[step.id] ?? 'queued'])) as Record<PlanId, StepState>;

const IDLE: SourceRow = { status: 'idle', counted: false };
const READY: SourceRow = { status: 'connected', counted: true };
const rowsOf = (set: Record<string, SourceRow> = {}) =>
  Object.fromEntries(TOOLS.map((tool) => [tool.id, set[tool.id] ?? IDLE]));
const connectedNames = (sources: Record<string, SourceRow>) =>
  TOOLS.filter((tool) => sources[tool.id]?.status === 'connected').map((tool) => tool.name);

const limitsNote = (limits: Limits) => `${levelName(limits.level)}, ${limits.sure}% sure`;
const trialSeen = (trial: Trial) => trial.round * SAMPLE + trial.made;
const trialNote = (trial: Trial) => {
  const seen = trialSeen(trial);
  const right = seen - trial.missed - trial.wrong.length;
  return `${right} of ${seen} right${trial.rule === 'saved' ? ', 1 rule saved' : ''}`;
};

const FRESH_THINK: Think = { status: 'thinking', reached: 0, seconds: 0 };
const THOUGHT: Think = { status: 'done', reached: JOB_THOUGHTS.length, seconds: 2 };
const ASK_ME: Picked = { id: LATE_CHOICES[0]?.id ?? 'ask', title: LATE_CHOICES[0]?.title ?? '' };

const JOB_START: Job = {
  phase: 'brief',
  listening: null,
  base: '',
  heard: 0,
  text: '',
  brief: '',
  think: FRESH_THINK,
  late: null,
  said: false,
  confirmed: false,
};
const JOB_READ: Job = { ...JOB_START, phase: 'card', brief: BRIEF, think: THOUGHT, late: ASK_ME, said: true };
const JOB_DONE: Job = { ...JOB_READ, confirmed: true };

const CONNECTED = rowsOf(Object.fromEntries(NEEDED.map((id) => [id, READY])));

const LIMITS_START: Limits = {
  part: 'dial',
  level: LEVEL_START,
  turned: false,
  levelSaved: false,
  sure: SURE_START,
  moving: false,
  moved: false,
  sureSaved: false,
};
const LIMITS_DONE: Limits = {
  part: 'sure',
  level: LEVEL_PICK,
  turned: true,
  levelSaved: true,
  sure: SURE_PICK,
  moving: false,
  moved: true,
  sureSaved: true,
};

const TRIAL_START: Trial = {
  state: 'sampling',
  round: 0,
  made: 0,
  missed: 0,
  wrong: [],
  rule: null,
  ruleFor: null,
  ruleText: '',
  scope: FIRST_SCOPE,
  continued: false,
};
const TRIAL_CAUGHT: Trial = {
  ...TRIAL_START,
  state: 'review',
  made: SAMPLE,
  wrong: [CAUGHT],
  rule: 'asking',
  ruleFor: CAUGHT,
  ruleText: itemOf(CAUGHT)?.rule?.text ?? '',
};
const TRIAL_DONE: Trial = {
  ...TRIAL_CAUGHT,
  round: 1,
  missed: 1,
  wrong: [],
  rule: 'saved',
  continued: true,
};

/* The story as it stands when each step opens. */
const START: World = {
  scene: 'job',
  plan: planOf({ job: 'waiting' }),
  notes: {},
  job: JOB_START,
  sources: rowsOf(),
  open: null,
  continued: false,
  limits: LIMITS_START,
  trial: TRIAL_START,
  live: 'draft',
};
const TOOLS_BASE: World = {
  ...START,
  scene: 'tools',
  plan: planOf({ job: 'done', tools: 'waiting' }),
  notes: { job: JOB_NOTE },
  job: JOB_DONE,
};
const LIMITS_BASE: World = {
  ...TOOLS_BASE,
  scene: 'limits',
  plan: planOf({ job: 'done', tools: 'done', limits: 'waiting' }),
  notes: { ...TOOLS_BASE.notes, tools: listed(connectedNames(CONNECTED)) },
  sources: CONNECTED,
  continued: true,
};
const TRIAL_BASE: World = {
  ...LIMITS_BASE,
  scene: 'trial',
  plan: planOf({ job: 'done', tools: 'done', limits: 'done', trial: 'running' }),
  notes: { ...LIMITS_BASE.notes, limits: limitsNote(LIMITS_DONE) },
  limits: LIMITS_DONE,
};
const LIVE_BASE: World = {
  ...TRIAL_BASE,
  scene: 'live',
  plan: planOf({ job: 'done', tools: 'done', limits: 'done', trial: 'done', live: 'waiting' }),
  notes: { ...TRIAL_BASE.notes, trial: trialNote(TRIAL_DONE) },
  trial: TRIAL_DONE,
};

const BASES: Record<Scene, World> = {
  job: START,
  tools: TOOLS_BASE,
  limits: LIMITS_BASE,
  trial: TRIAL_BASE,
  live: LIVE_BASE,
};

/* Each step drawn still on its most telling moment, for a picture. */
const STILLS: Record<Scene, World> = {
  job: { ...START, job: JOB_READ },
  tools: { ...TOOLS_BASE, sources: CONNECTED },
  limits: { ...LIMITS_BASE, limits: { ...LIMITS_START, level: LEVEL_PICK, turned: true } },
  trial: {
    ...TRIAL_BASE,
    plan: planOf({ job: 'done', tools: 'done', limits: 'done', trial: 'waiting' }),
    trial: TRIAL_CAUGHT,
  },
  live: {
    ...LIVE_BASE,
    plan: planOf({ job: 'done', tools: 'done', limits: 'done', trial: 'done', live: 'done' }),
    notes: { ...LIVE_BASE.notes, live: `Live since ${LIVE_AT}` },
    live: 'live',
  },
};

/** The step a card of the flow rests on, before anything on it is touched. */
const TILE_STEP: Scene = 'live';
/** How long the first press waits when a card's film picks up from its still: the screen has been read already. */
const PICK_UP_MS = 900;

type Act = 'talk' | 'send' | 'sweep';

/** What the film does next, how long it waits before it does, and a key so each one happens once. */
interface Cue {
  key: string;
  wait: number;
  /** A button it presses, as a person would. */
  press?: string;
  /** Something no single press does: speaking into the mic, sliding the fader. */
  act?: Act;
}

const MAIN_KEY = '.sb-key[data-main="true"]';

function cueOf(world: World): Cue | null {
  if (world.scene === 'job') {
    const job = world.job;
    if (job.phase === 'brief') {
      if (job.listening) return null;
      if (!job.text) return { key: 'talk', wait: 1500, act: 'talk' };
      return { key: 'send', wait: 1100, act: 'send' };
    }
    if (job.phase === 'question' && !job.late)
      return { key: 'late', wait: 3600, press: '.cq-item:first-child .cq-row' };
    if (job.phase === 'card' && !job.confirmed) return { key: 'job-ok', wait: 3000, press: '.hi-go' };
    return null;
  }
  if (world.scene === 'tools') {
    if (world.continued) return null;
    if (Object.values(world.sources).some((row) => row.status === 'connecting')) return null;
    const next = NEEDED.findIndex((id) => world.sources[id]?.status !== 'connected');
    if (next >= 0) {
      const id = NEEDED[next];
      const at = TOOLS.findIndex((tool) => tool.id === id) + 1;
      return { key: `connect-${id}`, wait: next === 0 ? 1900 : 1000, press: `.cs-item:nth-child(${at}) .cs-key` };
    }
    if (NEEDED.every((id) => world.sources[id]?.counted)) return { key: 'tools-go', wait: 1900, press: '.cs-go' };
    return null;
  }
  if (world.scene === 'limits') {
    const limits = world.limits;
    if (limits.part === 'dial') {
      if (!limits.turned) return { key: 'turn', wait: 2600, press: `.au-stop:nth-of-type(${LEVEL_PICK + 1})` };
      if (!limits.levelSaved) return { key: 'level-go', wait: 2800, press: '.hi-go' };
      return null;
    }
    if (limits.moving) return null;
    if (!limits.moved) return { key: 'sweep', wait: 2000, act: 'sweep' };
    if (!limits.sureSaved) return { key: 'sure-go', wait: 2400, press: '.hi-go' };
    return null;
  }
  if (world.scene === 'trial') {
    const trial = world.trial;
    if (trial.state !== 'review' || trial.continued) return null;
    if (trial.rule === 'asking')
      return { key: 'rule-save', wait: 3200, press: '.ru-actions .kit-button[data-variant="primary"]' };
    if (trial.wrong.length > 0) return { key: `again-${trial.round}`, wait: 1900, press: MAIN_KEY };
    if (trial.round === 0 && trial.rule === null) {
      const at = itemsOf(0).findIndex((item) => item.id === CAUGHT) + 1;
      return { key: 'catch', wait: 2200, press: `.sb-row:nth-child(${at})` };
    }
    return { key: `trial-go-${trial.round}`, wait: 2400, press: MAIN_KEY };
  }
  if (world.live === 'draft') return { key: 'go-live', wait: 3400, press: '.hi-go' };
  return null;
}

/** A voice that is not there: syllables, a rise and fall over a phrase, and a breath now and then. */
function madeUpVoice() {
  const seconds = performance.now() / 1000;
  const syllables = Math.abs(Math.sin(seconds * 9.3)) * 0.6 + Math.abs(Math.sin(seconds * 3.7 + 1.3)) * 0.4;
  const phrase = 0.7 + 0.3 * Math.sin(seconds * 1.1 + 0.5);
  const breath = seconds % 3.4 > 3 ? 0.06 : 1;
  return Math.min(1, syllables * phrase * breath * (0.72 + Math.random() * 0.36));
}

/** What the box shows while it listens: the settled words, and the last two still being guessed. */
function spoken(job: Job) {
  const count = Math.min(job.heard, BRIEF_WORDS.length);
  const settles = job.heard > BRIEF_WORDS.length ? count : Math.max(0, count - 2);
  return {
    value: join(job.base, BRIEF_WORDS.slice(0, settles).join(' ')),
    guess: BRIEF_WORDS.slice(settles, count).join(' '),
  };
}

/** A sentence at the top of a step, typed in with a thin caret. The letters still to come hold their room. */
function Typed({ text, still, onDone }: { text: string; still: boolean; onDone?: () => void }) {
  const [shown, setShown] = useState(still ? text.length : 0);
  const typed = shown >= text.length;

  useEffect(() => {
    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(text.length);
      return;
    }
    let timer: number | undefined;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => setShown((count) => Math.min(text.length, count + 1)), 22);
    }, 260);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [text, still]);

  useEffect(() => {
    if (typed) onDone?.();
  }, [typed, onDone]);

  return (
    <p className="hi-lead">
      <span className="hi-sr">{text}</span>
      <span aria-hidden>
        {text.slice(0, shown)}
        {shown < text.length && <span className="hi-caret" />}
        <span className="hi-untyped">{text.slice(shown)}</span>
      </span>
    </p>
  );
}

/**
 * A step that opens with a sentence. The sentence is typed first; what it leads to keeps its room under it and comes
 * in once the sentence is said.
 */
function Led({
  text,
  still,
  onHold,
  children,
}: {
  text: string;
  still: boolean;
  onHold: (held: boolean) => void;
  children: ReactNode;
}) {
  const [said, setSaid] = useState(still);
  const done = useCallback(() => setSaid(true), []);
  const held = !still && !said;

  useEffect(() => {
    onHold(held);
    return () => onHold(false);
  }, [held, onHold]);

  return (
    <div className="hi-col">
      <Typed text={text} still={still} onDone={done} />
      <div className="hi-next" data-held={held || undefined}>
        {children}
      </div>
    </div>
  );
}

/** The step in hand on the right. A new one waits for the old one to leave, then rises in with its own motion. */
function SceneSwap({ id, still, render }: { id: string; still: boolean; render: (id: string) => ReactNode }) {
  const [shown, setShown] = useState(id);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (id === shown) return;
    if (still) {
      setShown(id);
      return;
    }
    setLeaving(true);
    const timer = window.setTimeout(() => {
      setShown(id);
      setLeaving(false);
    }, LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [id, shown, still]);

  return (
    <div key={shown} className="hi-scene" data-leaving={leaving}>
      {render(shown)}
    </div>
  );
}

/** The made-up product's mark: a leaf on its stem. */
function Mark() {
  return (
    <span className="hi-mark" aria-hidden>
      <svg viewBox="0 0 16 16" fill="currentColor">
        <path d="M13.2 2.8c.3 5.4-2.300 8.600-6.700 8.700l-2.200 2.200a.8.8 0 0 1-1.100-1.100l2.100-2.100C5.200 6.200 8.100 2.900 13.200 2.800z" />
      </svg>
    </span>
  );
}

const PILL: Record<LiveState, string> = { draft: 'Draft', live: 'Live', paused: 'Paused' };

/**
 * The job card: the agent as one record, read back to the person who is hiring it. Its facts are label and value rows
 * in one box, and its keys come last.
 */
function JobCard({
  detail,
  rows,
  state,
  still,
  children,
}: {
  detail: string;
  rows: { label: string; value: string }[];
  state: LiveState;
  still: boolean;
  children: ReactNode;
}) {
  return (
    <div className="kit-card hi-job" data-still={still}>
      <div className="hi-job-head">
        <span className="hi-job-disc" aria-hidden>
          <BotIcon />
        </span>
        <div className="hi-job-words">
          <div className="hi-job-title">{AGENT}</div>
          <div className="hi-job-detail">{detail}</div>
        </div>
        <Pill tone={state === 'live' ? 'done' : undefined}>
          <span key={state} className="hi-swap">
            {PILL[state]}
          </span>
        </Pill>
      </div>
      <dl className="hi-job-facts">
        {rows.map((row, index) => (
          <div key={row.label} className="hi-job-row" style={{ '--hi-i': index } as CSSProperties}>
            <dt>{row.label}</dt>
            <dd>
              <span key={row.value} className="hi-swap">
                {row.value}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="hi-job-keys" style={{ '--hi-i': rows.length } as CSSProperties}>
        {children}
      </div>
    </div>
  );
}

const TRIAL_WORDS = { verb: 'answered', run: () => 'Continue' };
const RULE_WORDS = {
  title: 'You marked one wrong',
  ask: 'Should it follow a rule from now on?',
  wrote: 'It did',
  yours: 'From now on',
};
const TALK_WORDS = { placeholder: JOB_PLACEHOLDER };

/**
 * Hire an agent: a help desk where a person sets a new agent to work, from the first sentence of its job to the press
 * that starts it, built from the library's parts. It takes the whole page as a small app of its own: the Plan that
 * ticks off is its sidebar, the step in hand is its screen, and a strip under it runs the film. It plays by itself; a
 * press inside the app hands it to the person. `lead` and `aside` are the site's own ends of the top strip. With `tile`
 * it draws only the app, as a picture for a card: still on one step, and playing on from that step while `playing` is
 * on.
 */
export function HireFlow({
  lead,
  aside,
  tile = false,
  playing = false,
}: {
  lead?: ReactNode;
  aside?: ReactNode;
  tile?: boolean;
  playing?: boolean;
}) {
  const [run, setRun] = useState<{ step: Scene; nonce: number }>({ step: tile ? TILE_STEP : 'job', nonce: 0 });
  const [still, setStill] = useState(tile);
  // A page opens with the film paused: the visitor tries the app first and presses Play to watch. A card plays it.
  const [film, setFilm] = useState(tile);
  const [world, setWorld] = useState<World>(tile ? BASES[TILE_STEP] : START);
  const now = useRef(world);
  const timers = useRef<Map<string, number[]>>(new Map());
  const frame = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLElement>(null);
  // True from the moment a card starts to play until its first press.
  const pickedUp = useRef(false);
  // When the go-live key last turned into another key.
  const swapped = useRef(0);
  // While a step's opening sentence is being typed, the film waits with its next press.
  const [leading, setLeading] = useState(false);

  const put = (next: World) => {
    now.current = next;
    setWorld(next);
  };
  const patch = (change: Partial<World>) => put({ ...now.current, ...change });
  const planSet = (change: Partial<Record<PlanId, StepState>>) => patch({ plan: { ...now.current.plan, ...change } });
  /** Ticks a step off, with the quiet line it leaves under itself. */
  const tick = (id: PlanId, note?: string) =>
    patch({ plan: { ...now.current.plan, [id]: 'done' }, notes: { ...now.current.notes, [id]: note } });

  const stop = (owner?: string) => {
    for (const [name, list] of timers.current) {
      if (owner && name !== owner) continue;
      list.forEach((timer) => window.clearTimeout(timer));
      timers.current.delete(name);
    }
  };
  const later = (owner: string, ms: number, then: () => void) => {
    const list = timers.current.get(owner) ?? [];
    list.push(window.setTimeout(then, ms));
    timers.current.set(owner, list);
  };
  /** The next step, once this one is through. Only one is ever pending. */
  const next = (ms: number, then: () => void) => {
    stop('next');
    later('next', ms, then);
  };

  /* Step 1: the job, said or typed. The mic hears a made-up take; the words are the story's. */
  const jobSet = (change: Partial<Job>) => patch({ job: { ...now.current.job, ...change } });
  const endTalk = () => {
    stop('talk');
    const job = now.current.job;
    if (!job.listening) return;
    const heard = BRIEF_WORDS.slice(0, Math.min(job.heard, BRIEF_WORDS.length)).join(' ');
    jobSet({ listening: null, heard: 0, text: join(job.base, heard) });
  };
  const startTalk = (listening: Listening) => {
    if (now.current.job.listening || now.current.job.phase !== 'brief') return;
    stop('talk');
    jobSet({ listening, base: now.current.job.text, heard: 0 });
    const hear = () => {
      const job = now.current.job;
      if (!job.listening) return;
      if (job.heard > BRIEF_WORDS.length) {
        endTalk();
        return;
      }
      jobSet({ heard: job.heard + 1 });
      later('talk', job.heard + 1 > BRIEF_WORDS.length ? SETTLE_MS : WORD_MS, hear);
    };
    later('talk', 520, hear);
  };
  const discardTalk = () => {
    stop('talk');
    jobSet({ listening: null, heard: 0 });
  };
  const sendBrief = (text: string) => {
    const brief = text.trim();
    if (!brief || now.current.job.phase !== 'brief') return;
    stop('talk');
    put({
      ...now.current,
      plan: { ...now.current.plan, job: 'running' },
      job: { ...JOB_START, phase: 'thinking', brief },
    });
    const think = (change: Partial<Think>) => jobSet({ think: { ...now.current.job.think, ...change } });
    later('scene', 300, () => think({ reached: 1 }));
    later('scene', 1000, () => think({ seconds: 1 }));
    later('scene', 1300, () => think({ reached: 2 }));
    later('scene', 2000, () => think({ seconds: 2 }));
    later('scene', 2300, () => think({ status: 'done' }));
    later('scene', 2700, () => {
      jobSet({ phase: 'question' });
      planSet({ job: 'waiting' });
    });
  };
  const pickLate = (picked: Picked) => {
    if (now.current.job.late) return;
    jobSet({ late: picked });
    later('scene', 620, () => jobSet({ said: true }));
  };
  const lateHeard = () => {
    if (now.current.job.phase === 'question') jobSet({ phase: 'card' });
  };
  const changeBrief = () => {
    stop('scene');
    stop('next');
    const brief = now.current.job.brief;
    put({
      ...now.current,
      plan: { ...now.current.plan, job: 'waiting' },
      notes: { ...now.current.notes, job: undefined },
      job: { ...JOB_START, text: brief },
    });
  };
  const confirmJob = () => {
    if (now.current.job.confirmed) return;
    jobSet({ confirmed: true });
    tick('job', JOB_NOTE);
    next(1100, beginTools);
  };

  /* Step 2: Connect a source, as its own demo runs it. */
  const row = (id: string, change: Partial<SourceRow>) => {
    const old = now.current.sources[id] ?? IDLE;
    patch({ sources: { ...now.current.sources, [id]: { ...old, ...change } } });
  };
  const connect = (id: string) => {
    stop(id);
    row(id, { status: 'connecting', counted: false });
    later(id, CONNECT_MS, () => {
      row(id, { status: 'connected', counted: false });
      later(id, COUNT_MS, () => row(id, { counted: true }));
    });
  };
  const cancel = (id: string) => {
    stop(id);
    row(id, { status: 'idle', counted: false });
  };
  const disconnect = (id: string) => {
    stop(id);
    put({ ...now.current, open: null, sources: { ...now.current.sources, [id]: IDLE } });
  };
  const beginTools = () => {
    put({ ...now.current, scene: 'tools', plan: { ...now.current.plan, job: 'done', tools: 'waiting' } });
  };
  const toolsGoOn = () => {
    patch({ continued: true });
    tick('tools', listed(connectedNames(now.current.sources)));
    next(1100, beginLimits);
  };

  /* Step 3: how much it does alone, then how sure it has to be. */
  const limitsSet = (change: Partial<Limits>) => patch({ limits: { ...now.current.limits, ...change } });
  const beginLimits = () => {
    put({
      ...now.current,
      scene: 'limits',
      plan: { ...now.current.plan, tools: 'done', limits: 'waiting' },
      limits: { ...now.current.limits, part: 'dial' },
    });
  };
  const saveLevel = () => {
    if (now.current.limits.levelSaved) return;
    limitsSet({ levelSaved: true });
    next(900, () => limitsSet({ part: 'sure' }));
  };
  const sweep = () => {
    stop('sweep');
    limitsSet({ moving: true });
    let at = 0;
    const slide = () => {
      const target = SURE_SWEEP[at];
      const sure = now.current.limits.sure;
      if (target === undefined) {
        limitsSet({ moving: false, moved: true });
        return;
      }
      if (sure === target) {
        at += 1;
        later('sweep', at < SURE_SWEEP.length ? SURE_REST_MS : 0, slide);
        return;
      }
      limitsSet({ sure: sure + Math.sign(target - sure) });
      later('sweep', SURE_STEP_MS, slide);
    };
    slide();
  };
  const setSure = (sure: number) => {
    stop('sweep');
    limitsSet({ sure, moving: false, moved: true });
  };
  const saveSure = () => {
    if (now.current.limits.sureSaved) return;
    stop('sweep');
    limitsSet({ sureSaved: true, moving: false });
    tick('limits', limitsNote(now.current.limits));
    next(1100, beginTrial);
  };

  /* Step 4: Sample before scale, as its own demo runs it, with a rule for the one that went wrong. */
  const trialSet = (change: Partial<Trial>) => patch({ trial: { ...now.current.trial, ...change } });
  const sample = () => {
    const one = () => {
      const trial = now.current.trial;
      if (trial.state !== 'sampling') return;
      const made = trial.made + 1;
      if (made < SAMPLE) {
        trialSet({ made });
        later('scene', SAMPLE_MS, one);
      } else {
        trialSet({ made, state: 'review' });
        planSet({ trial: 'waiting' });
      }
    };
    later('scene', SAMPLE_MS + 200, one);
  };
  const beginTrial = () => {
    put({
      ...now.current,
      scene: 'trial',
      plan: { ...now.current.plan, limits: 'done', trial: 'running' },
      notes: { ...now.current.notes, trial: undefined },
      trial: TRIAL_START,
    });
    sample();
  };
  const toggleWrong = (id: string) => {
    const trial = now.current.trial;
    if (trial.state !== 'review') return;
    const wrong = trial.wrong.includes(id) ? trial.wrong.filter((item) => item !== id) : [...trial.wrong, id];
    // The first one marked wrong opens the question of a rule; taking the mark back closes a rule not yet answered.
    if (wrong.length > 0 && trial.rule === null) {
      trialSet({ wrong, rule: 'asking', ruleFor: id, ruleText: itemOf(id)?.rule?.text ?? '', scope: FIRST_SCOPE });
    } else if (wrong.length === 0 && trial.rule === 'asking') {
      trialSet({ wrong, rule: null, ruleFor: null });
    } else {
      trialSet({ wrong });
    }
  };
  const sampleAgain = () => {
    const trial = now.current.trial;
    if (trial.state !== 'review') return;
    trialSet({
      state: 'sampling',
      round: trial.round + 1,
      made: 0,
      missed: trial.missed + trial.wrong.length,
      wrong: [],
    });
    planSet({ trial: 'running' });
    sample();
  };
  const trialGoOn = () => {
    const trial = now.current.trial;
    if (trial.state !== 'review' || trial.continued) return;
    trialSet({ continued: true });
    tick('trial', trialNote(now.current.trial));
    next(1100, beginLive);
  };

  /* Step 5: the job card, and the one key that starts it. */
  const beginLive = () => {
    put({
      ...now.current,
      scene: 'live',
      plan: { ...now.current.plan, trial: 'done', live: 'waiting' },
      live: 'draft',
    });
  };
  const pressLive = () => {
    // The key turns into Pause under the pointer: the second press of a double-click must not pause what just started.
    if (performance.now() - swapped.current < SWAP_GUARD_MS) return;
    swapped.current = performance.now();
    const live = now.current.live === 'live' ? 'paused' : 'live';
    patch({ live });
    tick('live', live === 'live' ? `Live since ${LIVE_AT}` : 'Paused');
  };

  /** Starts a step from where the story stands before it. */
  const enter = (step: Scene) => {
    stop();
    put(BASES[step]);
    if (step === 'trial') sample();
  };
  const enterRef = useRef(enter);
  enterRef.current = enter;

  // ?step=<id> draws one step still, for a picture. Decided after mount, so the server and the first frame agree.
  useEffect(() => {
    if (tile) return;
    const step = new URLSearchParams(window.location.search).get('step');
    if (step && STEPS.some((item) => item.id === step)) {
      setStill(true);
      setRun({ step: step as Scene, nonce: 1 });
    }
  }, [tile]);

  // On a card: at rest it is a still of one step; under the pointer the film picks up from that still, in the same
  // scene, so its sentence is not typed again and nothing rises in a second time.
  useEffect(() => {
    if (!tile) return;
    stop();
    setFilm(true);
    setStill(!playing);
    pickedUp.current = playing;
    if (!playing) setRun((last) => ({ step: TILE_STEP, nonce: last.nonce + 1 }));
  }, [tile, playing]);

  // The parts' own ways in were held while the card stood still; letting go of the still must not play them now.
  useLayoutEffect(() => {
    if (!tile || still) return;
    for (const motion of frame.current?.getAnimations({ subtree: true }) ?? []) {
      if (motion instanceof CSSAnimation && motion.effect?.getComputedTiming().iterations !== Infinity) motion.finish();
    }
  }, [tile, still]);

  useEffect(() => {
    stop();
    if (still) {
      put(tile ? BASES[run.step] : STILLS[run.step]);
      return;
    }
    enterRef.current(run.step);
    return () => stop();
  }, [run, still, tile]);

  // What the film does by itself that no single press does.
  const acts: Record<Act, () => void> = {
    talk: () => startTalk('locked'),
    send: () => sendBrief(now.current.job.text),
    sweep,
  };
  const actsRef = useRef(acts);
  actsRef.current = acts;

  // The film presses the next button by itself, as a person would, once the screen has had time to be read.
  const cue = film && !still && !leading ? cueOf(world) : null;
  const cueKey = cue?.key;
  const cuePress = cue?.press ?? '';
  const cueAct = cue?.act;
  const cueWait = cue?.wait ?? 0;
  useEffect(() => {
    if (!cueKey) return;
    const timer = window.setTimeout(
      () => {
        pickedUp.current = false;
        if (cueAct) actsRef.current[cueAct]();
        else frame.current?.querySelector<HTMLButtonElement>(cuePress)?.click();
      },
      pickedUp.current ? Math.min(cueWait, PICK_UP_MS) : cueWait,
    );
    return () => window.clearTimeout(timer);
  }, [cueKey, cuePress, cueAct, cueWait]);

  // A real press inside the window hands the story to the person. What is already under way goes on.
  const takeOver = (event: PointerEvent | KeyboardEvent) => {
    if (event.nativeEvent.isTrusted && film) setFilm(false);
  };

  const { job, limits, trial } = world;
  const view =
    world.scene === 'job'
      ? job.phase === 'brief'
        ? 'job-brief'
        : 'job-read'
      : world.scene === 'limits'
        ? `limits-${limits.part}`
        : world.scene;

  // A new step starts at the top of the right side.
  useEffect(() => {
    hand.current?.scrollTo({ top: 0 });
  }, [view]);

  // While the film plays, the right side follows what arrives at its foot, as a person would scroll to it.
  const grew = `${view}|${job.phase}|${job.said}|${trial.rule}|${trial.state}|${world.live}`;
  useEffect(() => {
    const pane = hand.current;
    if (!film || still || !pane) return;
    const timer = window.setTimeout(() => {
      if (pane.scrollHeight > pane.clientHeight + 4) pane.scrollTo({ top: pane.scrollHeight, behavior: 'smooth' });
    }, 420);
    return () => window.clearTimeout(timer);
  }, [grew, film, still]);

  const jump = (step: Scene) => {
    // The step's world goes in with the switch itself, so no frame draws the old world in the new view.
    stop();
    put(BASES[step]);
    setStill(false);
    setRun({ step, nonce: run.nonce + 1 });
  };

  const sources: Source[] = TOOLS.map((tool) => {
    const { status, counted } = world.sources[tool.id] ?? IDLE;
    return {
      id: tool.id,
      name: tool.name,
      icon: tool.icon,
      lookFor: tool.lookFor,
      reach: counted ? tool.reach : undefined,
      reads: tool.reads,
      never: tool.never,
      status,
    };
  });

  const steps = PLAN_STEPS.map((step) => ({
    id: step.id,
    text: step.text,
    state: world.plan[step.id],
    note: world.notes[step.id],
  }));

  const thoughts = JOB_THOUGHTS.slice(0, job.think.reached).map((thought, index) => ({
    id: thought.id,
    text: thought.text,
    took: index < job.think.reached - 1 || job.think.status === 'done' ? thought.took : undefined,
  }));

  /* The job as the card says it: each line follows what the person chose on the way. */
  const asks = ['€50 or more'];
  if (job.late?.id === 'ask') asks.push('late requests');
  if (trial.rule === 'saved') asks.push('gift cards');
  const understood = [
    { label: 'On its own', value: 'Refunds under €50' },
    { label: 'Asks you', value: listed(asks) },
    ...(job.late?.id === 'decline' ? [{ label: 'Declines', value: 'Requests after 30 days' }] : []),
    ...(job.late?.id === 'other' ? [{ label: 'Late requests', value: job.late.title }] : []),
  ];
  const hired = [
    { label: 'Reads', value: listed(connectedNames(world.sources)) },
    { label: 'On its own', value: OWN_BY_LEVEL[limits.level] ?? '' },
    { label: 'Asks you', value: listed(asks) },
    { label: 'Acts alone at', value: `${limits.sure}% sure or more` },
    { label: 'Trial', value: trialNote(trial).replace(/, 1 rule saved$/, '') },
  ];

  const trialItems = itemsOf(trial.round).map((item, index) => ({
    id: item.id,
    name: item.name,
    detail: item.detail,
    done: index < trial.made,
  }));
  const ruleItem = itemOf(trial.ruleFor);
  const speech = spoken(job);

  const render = (id: string): ReactNode => {
    if (id === 'job-brief') {
      return (
        <Led text={JOB_LEAD} still={still} onHold={setLeading}>
          <TalkToType
            value={job.listening ? speech.value : job.text}
            guess={job.listening ? speech.guess : ''}
            onChange={(text) => jobSet({ text })}
            listening={job.listening ?? undefined}
            onListen={() => startTalk('held')}
            onLock={() => jobSet({ listening: 'locked' })}
            onStop={endTalk}
            onDiscard={discardTalk}
            onSend={sendBrief}
            level={madeUpVoice}
            words={TALK_WORDS}
            still={still}
          />
        </Led>
      );
    }
    if (id === 'job-read') {
      return (
        <div className="hi-col hi-read">
          <div className="hi-ask">{job.brief}</div>
          <ThinkingLine status={job.think.status} steps={thoughts} seconds={job.think.seconds} still={still} />
          {job.phase !== 'thinking' && (
            <ClarifyingQuestion
              question={LATE_QUESTION}
              choices={LATE_CHOICES}
              other={LATE_OTHER}
              picked={job.late}
              onPick={pickLate}
              instant={still}
              still={still}
            />
          )}
          {job.said && job.late && (
            <p className="hi-said">
              <TypedLine text={lateSaid(job.late.id)} instant={still} onDone={lateHeard} />
            </p>
          )}
          {job.phase === 'card' && (
            <JobCard detail="Answers refund requests" rows={understood} state="draft" still={still}>
              <div className="hi-job-pair" data-done={job.confirmed} inert={job.confirmed}>
                <Button onClick={changeBrief}>Change the brief</Button>
                <Button variant="primary" className="hi-go" onClick={confirmJob}>
                  Looks right
                </Button>
              </div>
            </JobCard>
          )}
        </div>
      );
    }
    if (id === 'tools') {
      return (
        <Led text={TOOLS_LEAD} still={still} onHold={setLeading}>
          <ConnectSources
            title="Connect its tools"
            sources={sources}
            admin={ADMIN}
            request={REQUEST}
            open={world.open}
            onOpen={(open) => patch({ open })}
            onConnect={connect}
            onCancel={cancel}
            onAsk={connect}
            onSend={connect}
            onRemind={connect}
            onDisconnect={disconnect}
            onContinue={toolsGoOn}
            continued={world.continued}
            still={still}
          />
        </Led>
      );
    }
    if (id === 'limits-dial') {
      return (
        <Led text={LEVEL_LEAD} still={still} onHold={setLeading}>
          <AutonomyDial
            title="Autonomy"
            note={AGENT}
            levels={LEVELS}
            actions={ACTIONS}
            value={limits.level}
            onChange={(level) => limitsSet({ level, turned: true })}
            still={still}
          />
          <button type="button" className="hi-key hi-go" data-done={limits.levelSaved} onClick={saveLevel}>
            Save
          </button>
        </Led>
      );
    }
    if (id === 'limits-sure') {
      return (
        <Led text={SURE_LEAD} still={still} onHold={setLeading}>
          <ConfidenceFader
            title="Acts alone when sure"
            note="Last 200 refunds"
            decisions={PAST}
            value={limits.sure}
            onChange={setSure}
            moving={limits.moving}
            still={still}
          />
          <button type="button" className="hi-key hi-go" data-done={limits.sureSaved} onClick={saveSure}>
            Save
          </button>
        </Led>
      );
    }
    if (id === 'trial') {
      return (
        <Led text={TRIAL_LEAD} still={still} onHold={setLeading}>
          <SampleFirst
            title="Trial run"
            detail="Refund requests waiting now"
            total={WAITING}
            count={trialSeen(trial)}
            items={trialItems}
            wrong={trial.wrong}
            onToggle={toggleWrong}
            state={trial.state}
            doing={trial.round === 0 ? `Answering the first ${SAMPLE}` : `Answering ${SAMPLE} more`}
            onRun={trialGoOn}
            onAgain={sampleAgain}
            onStop={() => {
              stop('next');
              trialSet({ state: 'stopped' });
            }}
            words={TRIAL_WORDS}
            still={still}
          />
          {trial.rule && (
            <TeachRule
              before={ruleItem?.detail ?? ''}
              after={ruleItem?.rule?.after ?? 'Marked wrong by you'}
              rule={trial.ruleText}
              onRuleChange={(ruleText) => trialSet({ ruleText })}
              scopes={RULE_SCOPES}
              scope={trial.scope}
              onScopeChange={(scope) => trialSet({ scope })}
              summary={trial.ruleText === ruleItem?.rule?.text ? RULE_SUMMARY[trial.scope] : undefined}
              state={trial.rule}
              onSave={() => trialSet({ rule: 'saved' })}
              onDismiss={() => trialSet({ rule: 'dismissed' })}
              onUndo={() => trialSet({ rule: 'asking' })}
              onReopen={() => trialSet({ rule: 'asking' })}
              words={RULE_WORDS}
              still={still}
            />
          )}
          {trial.state === 'stopped' && (
            <button type="button" className="hi-key" data-quiet="true" onClick={beginTrial}>
              Start the trial again
            </button>
          )}
        </Led>
      );
    }
    if (id === 'live') {
      const working = world.live !== 'draft';
      return (
        <Led text={LIVE_LEAD} still={still} onHold={setLeading}>
          <JobCard detail="Answers refund requests" rows={hired} state={world.live} still={still}>
            <Button
              variant={working ? 'secondary' : 'primary'}
              wide
              className={working ? undefined : 'hi-go'}
              onClick={pressLive}
            >
              <span key={world.live} className="hi-swap">
                {world.live === 'draft' ? 'Put it to work' : world.live === 'live' ? 'Pause' : 'Resume'}
              </span>
            </Button>
          </JobCard>
          {working && (
            <p className="hi-said" key={world.live}>
              <TypedLine
                text={world.live === 'live' ? liveSaid(WAITING - trialSeen(trial)) : PAUSED_SAID}
                instant={still}
              />
            </p>
          )}
        </Led>
      );
    }
    return null;
  };

  const app = (
    <div
      ref={frame}
      className="hi-window"
      data-still={still}
      data-tile={tile || undefined}
      data-live={world.live}
      onPointerDownCapture={takeOver}
      onKeyDownCapture={takeOver}
    >
      <div className="hi-body">
        <aside className="hi-side">
          <div className="hi-head">
            <Mark />
            {PRODUCT}
            <span className="hi-head-sub">New agent</span>
          </div>
          <div className="hi-plan">
            <Plan
              title={AGENT}
              steps={steps}
              words={{
                step: () => 'Setting up',
                waiting: 'Waiting for you',
                done: world.live === 'paused' ? 'Paused' : 'Live',
              }}
              still={still}
            />
          </div>
        </aside>
        <section ref={hand} className="hi-hand">
          <SceneSwap key={run.nonce} id={view} still={still} render={render} />
        </section>
      </div>
    </div>
  );

  if (tile) return app;

  return (
    <div className="hi-page">
      <div className="hi-strip">
        <div className="hi-strip-lead">{lead}</div>
        <div className="hi-strip-aside">{aside}</div>
      </div>

      {app}

      <div className="hi-strip hi-film">
        <button
          type="button"
          className="kit-chip"
          aria-label={film && !still ? 'Pause' : 'Play film'}
          onClick={() => {
            const on = !film || still;
            if (still) jump(world.scene);
            setFilm(on);
          }}
        >
          {film && !still ? <Pause aria-hidden /> : <Play aria-hidden />}
          <span className="hi-film-word">{film && !still ? 'Pause' : 'Play film'}</span>
        </button>
        <button
          type="button"
          className="kit-chip"
          aria-label="Replay"
          onClick={() => {
            setFilm(true);
            jump('job');
          }}
        >
          <RotateCcw aria-hidden />
          <span className="hi-film-word">Replay</span>
        </button>
        <span className="hi-film-rule" aria-hidden />
        <div className="hi-film-steps">
          <Segmented
            small
            label="Step"
            items={STEPS}
            value={world.scene}
            onChange={(id) => {
              // A step picked by hand is yours to look at: the film stops until it is played again.
              setFilm(false);
              jump(id as Scene);
            }}
          />
        </div>
      </div>
    </div>
  );
}
