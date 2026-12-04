'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

import {
  ApprovalInbox,
  type ApprovalDecision,
  type ApprovalRequest,
  type ApprovalVerdict,
} from '@/parts/approval-inbox/approval-inbox';
import { AutonomyDial } from '@/parts/autonomy-dial/autonomy-dial';
import { ChartAnswer } from '@/parts/chart-answer/chart-answer';
import { ClarifyingQuestion, Typed as TypedLine, type Picked } from '@/parts/clarifying-question/clarifying-question';
import { ConnectSources, type Source, type SourceStatus } from '@/parts/connect-sources/connect-sources';
import { FoundForYou, type Finding, type FoundDoc, type Sync } from '@/parts/found-for-you/found-for-you';
import { HandOver, type BriefLine, type HandOverStep, type PersonMessage } from '@/parts/hand-over/hand-over';
import { BoltIcon, ChatsIcon, HandIcon, UndoIcon } from '@/parts/kit/icons';
import { Plan, type StepState } from '@/parts/plan/plan';
import { SourcedAnswer } from '@/parts/sourced-answer/sourced-answer';
import { ThinkingLine, type Status as ThinkStatus } from '@/parts/thinking-line/thinking-line';
import { ToolCall, type Status as CallStatus } from '@/parts/tool-call/tool-call';
import { WhileAway, type AwayTier, type AwayDecision } from '@/parts/while-away/while-away';
import { Segmented } from '@/site/segmented';
import {
  ADMIN,
  AGENT_ASKS,
  AGENT_OPENING,
  ANSWER,
  ANSWER_GUESS,
  ANSWER_SOURCES,
  ANSWER_THOUGHTS,
  ASKS_BY_TOPIC,
  ASKS_METHOD,
  AUTONOMY_ACTIONS,
  AUTONOMY_LEAD,
  AUTONOMY_LEVELS,
  AUTONOMY_PICK,
  AUTONOMY_START,
  AWAY_DONE,
  AWAY_LEAD,
  AWAY_SUMMARY,
  AWAY_UNDO,
  AWAY_WAITS,
  CALLS,
  CRM_ASKED,
  CRM_CONNECTED,
  CRM_LEAD,
  CRM_SKIPPED,
  FINDINGS,
  HELP_REQUEST,
  HELP_WORKED,
  HELP_WORKING,
  LIBRARY,
  MAYA,
  OPENING,
  OTHER_TEAMS,
  PLAN_STEPS,
  PRODUCT,
  QUESTION,
  REQUEST,
  TEAM_QUESTION,
  TEAMS,
  THOUGHTS,
  TOOLS,
  helpAt,
  teamSaid,
  type PlanId,
} from './story';

import './flow.css';

type Scene = 'start' | 'looking' | 'found' | 'team' | 'crm' | 'answer' | 'autonomy' | 'away';
/** A step that can be opened alone. "person" is the CRM step with a person called in. */
type StepId = Scene | 'person';
type Mode = 'person' | 'agent';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'start', label: 'Connect' },
  { id: 'looking', label: 'Looking' },
  { id: 'found', label: 'Findings' },
  { id: 'team', label: 'Team' },
  { id: 'crm', label: 'CRM' },
  { id: 'person', label: 'A person' },
  { id: 'answer', label: 'Answer' },
  { id: 'autonomy', label: 'Autonomy' },
  { id: 'away', label: 'Later' },
];

const MODES = [
  { id: 'person', label: 'Person' },
  { id: 'agent', label: 'Agent' },
];

interface SourceRow {
  status: SourceStatus;
  counted: boolean;
  /** Which of the tool's targets it looks for now. */
  look?: number;
}

interface Think {
  status: ThinkStatus;
  reached: number;
  seconds: number;
}

/** A person called in with "Get a person": where the hand-over stands, and the brief they get. */
interface HelpRun {
  step: HandOverStep;
  /** The step in hand when they were called, for the brief. */
  at: string;
  /** True when the agent is stuck for real, at the CRM. */
  crm: boolean;
  brief: BriefLine[];
  messages: PersonMessage[];
  working?: string;
  worked: boolean;
}

interface Away {
  read: boolean;
  open: string | null;
  undone: string[];
  decision: AwayDecision | null;
  seen: boolean;
}

/** Everything on the stage at one moment. Both modes read the same world; each shows its own side of it. */
interface World {
  scene: Scene;
  plan: Record<PlanId, StepState>;
  notes: Partial<Record<PlanId, string>>;
  sources: Record<string, SourceRow>;
  open: string | null;
  continued: boolean;
  think: Think;
  calls: (CallStatus | null)[];
  findings: Finding[];
  asks: ApprovalRequest[];
  decided: ApprovalDecision[];
  team: Picked | null;
  teamSaid: boolean;
  help: HelpRun | null;
  helped: boolean;
  crmContinued: boolean;
  answer: { think: Think; phase: 'thinking' | 'answer' | 'chart'; continued: boolean };
  level: number;
  levelTouched: boolean;
  levelContinued: boolean;
  away: Away;
}

/** How long a connection takes, how long its reach is counted under the skeleton, and how long each look lasts. */
const CONNECT_MS = 1600;
const COUNT_MS = 750;
const LOOK_AT = 1100;
const LOOK_MS = 2400;
/** How long a choice shows before its finding folds to a line, and how long the agent reads a doc that rises in. */
const SYNC_MS = 560;
const SKIP_MS = 520;
const PICK_MS = 820;
const READ_MS = 900;
/** How long the old step takes to leave the right side. */
const LEAVE_MS = 180;
/** The hand-over: finding who is online, working meanwhile, the person joining and writing, and the line after. */
const FIND_MS = 900;
const WORK_MS = 1700;
const JOIN_MS = 3300;
const WRITE_MS = 800;
const BACK_MS = 3200;
/** The answer is typed at the part's own pace. The chart follows once the words are whole. */
const TYPE_MS = 12;
const ANSWER_LENGTH = ANSWER.reduce(
  (sum, part) => sum + (typeof part === 'string' ? part.length : part.text.length),
  0,
);

const ANSWER_NOTE = 'Export to slides, 64 asks';
const levelName = (index: number) => AUTONOMY_LEVELS[index]?.name ?? '';

const planOf = (set: Partial<Record<PlanId, StepState>>) =>
  Object.fromEntries(PLAN_STEPS.map((step) => [step.id, set[step.id] ?? 'queued'])) as Record<PlanId, StepState>;
const allDone = planOf(Object.fromEntries(PLAN_STEPS.map((step) => [step.id, 'done'])));

const IDLE: SourceRow = { status: 'idle', counted: false };
const READY: SourceRow = { status: 'connected', counted: true };
const ASKED: SourceRow = { status: 'asked', counted: false };
const rowsOf = (set: Record<string, SourceRow> = {}) => ({ docs: IDLE, drive: IDLE, crm: IDLE, tickets: IDLE, ...set });

type AskId = keyof typeof AGENT_ASKS;
const ask = (key: AskId): ApprovalRequest => AGENT_ASKS[key];
const asksOf = (...keys: AskId[]) => keys.map(ask);
const yes = (...keys: AskId[]): ApprovalDecision[] => keys.map((id) => ({ id, verdict: 'approved' }));
const settled = (finding: Finding, patch: Partial<Finding>): Finding => ({
  ...finding,
  ...patch,
  status: 'done',
  read: true,
});

const FRESH_THINK: Think = { status: 'thinking', reached: 0, seconds: 0 };
const AWAY_START: Away = { read: false, open: null, undone: [], decision: null, seen: false };

const START: World = {
  scene: 'start',
  plan: planOf({ connect: 'waiting' }),
  notes: {},
  sources: rowsOf(),
  open: null,
  continued: false,
  think: FRESH_THINK,
  calls: [null, null, null],
  findings: [],
  asks: [],
  decided: [],
  team: null,
  teamSaid: false,
  help: null,
  helped: false,
  crmContinued: false,
  answer: { think: FRESH_THINK, phase: 'thinking', continued: false },
  level: AUTONOMY_START,
  levelTouched: false,
  levelContinued: false,
  away: AWAY_START,
};
const LOOKING: World = {
  ...START,
  scene: 'looking',
  plan: planOf({ connect: 'done', look: 'running' }),
  sources: rowsOf({ docs: READY }),
  continued: true,
  asks: asksOf('connect'),
  decided: yes('connect'),
};
const THOUGHT: Think = { status: 'done', reached: THOUGHTS.length, seconds: 2 };
const FOUND: World = {
  ...LOOKING,
  scene: 'found',
  plan: planOf({ connect: 'done', look: 'done', check: 'waiting' }),
  think: THOUGHT,
  calls: ['done', 'done', 'done'],
};
const SETTLED: Finding[] = [
  settled(FINDINGS[0], { use: 'personas-2026', sync: 'follow' }),
  settled(FINDINGS[1], { use: 'roadmap-2026' }),
  settled(FINDINGS[2], { skipped: true }),
];
const TEAM: World = {
  ...FOUND,
  scene: 'team',
  plan: planOf({ connect: 'done', look: 'done', check: 'done', team: 'waiting' }),
  findings: SETTLED,
  asks: asksOf('connect', 'personas', 'roadmap'),
  decided: yes('connect', 'personas', 'roadmap'),
};
const PRODUCT_TEAM: Picked = { id: TEAMS[0].id, title: TEAMS[0].title };
const CRM: World = {
  ...TEAM,
  scene: 'crm',
  plan: { ...TEAM.plan, team: 'done', crm: 'waiting' },
  notes: { team: PRODUCT_TEAM.title },
  team: PRODUCT_TEAM,
  teamSaid: true,
  asks: asksOf('connect', 'personas', 'roadmap', 'team'),
  decided: yes('connect', 'personas', 'roadmap', 'team'),
};
const ANSWER_THOUGHT: Think = { status: 'done', reached: ANSWER_THOUGHTS.length, seconds: 2 };
const ANSWERING: World = {
  ...CRM,
  scene: 'answer',
  plan: { ...CRM.plan, crm: 'done', answer: 'running' },
  notes: { ...CRM.notes, crm: CRM_ASKED },
  sources: rowsOf({ docs: READY, crm: ASKED }),
  helped: true,
  crmContinued: true,
  asks: asksOf('connect', 'personas', 'roadmap', 'team', 'crm'),
  decided: yes('connect', 'personas', 'roadmap', 'team', 'crm'),
};
const AUTONOMY: World = {
  ...ANSWERING,
  scene: 'autonomy',
  plan: { ...ANSWERING.plan, answer: 'done', autonomy: 'waiting' },
  notes: { ...ANSWERING.notes, answer: ANSWER_NOTE },
  answer: { think: ANSWER_THOUGHT, phase: 'chart', continued: true },
  asks: asksOf('connect', 'personas', 'roadmap', 'team', 'crm', 'answer'),
  decided: yes('connect', 'personas', 'roadmap', 'team', 'crm', 'answer'),
};
const AWAY: World = {
  ...AUTONOMY,
  scene: 'away',
  plan: allDone,
  notes: { ...AUTONOMY.notes, crm: CRM_CONNECTED, autonomy: levelName(AUTONOMY_PICK) },
  sources: rowsOf({ docs: READY, crm: READY }),
  level: AUTONOMY_PICK,
  levelTouched: true,
  levelContinued: true,
  asks: asksOf('connect', 'personas', 'roadmap', 'team', 'crm', 'answer', 'autonomy'),
  decided: yes('connect', 'personas', 'roadmap', 'team', 'crm', 'answer', 'autonomy'),
};
const BASES: Record<Scene, World> = {
  start: START,
  looking: LOOKING,
  found: FOUND,
  team: TEAM,
  crm: CRM,
  answer: ANSWERING,
  autonomy: AUTONOMY,
  away: AWAY,
};

const helpRun = (world: World, step: HandOverStep): HelpRun => {
  const crm = world.scene === 'crm' && (world.sources.crm.status === 'idle' || world.sources.crm.status === 'asking');
  const open = PLAN_STEPS.find((item) => world.plan[item.id] === 'waiting' || world.plan[item.id] === 'running');
  const at = open?.text ?? 'Setup is done';
  return { step, at, crm, brief: helpAt(at, crm).brief, messages: [], worked: false };
};

/** One telling moment of each step, drawn with no motion: ?step=<id>, and &mode=agent for the other side. */
const PERSON_STILL: World = {
  ...CRM,
  help: {
    ...helpRun(CRM, 'joined'),
    messages: helpAt('', true).said,
    working: HELP_WORKED,
    worked: true,
  },
};
const AWAY_STILL: World = { ...AWAY, away: { ...AWAY_START, read: true, open: 'waits' } };
const STILLS: Record<Mode, Record<StepId, World>> = {
  person: {
    start: START,
    looking: { ...LOOKING, think: THOUGHT, calls: ['done', 'done', 'running'] },
    found: {
      ...FOUND,
      findings: [settled(FINDINGS[0], { use: 'personas-2026', sync: 'follow' }), { ...FINDINGS[1], read: true }],
    },
    team: TEAM,
    crm: {
      ...CRM,
      helped: true,
      sources: rowsOf({ docs: READY, crm: ASKED }),
      plan: { ...CRM.plan, crm: 'done' },
      notes: { ...CRM.notes, crm: CRM_ASKED },
    },
    person: PERSON_STILL,
    answer: {
      ...ANSWERING,
      plan: { ...ANSWERING.plan, answer: 'done' },
      notes: { ...ANSWERING.notes, answer: ANSWER_NOTE },
      answer: { think: ANSWER_THOUGHT, phase: 'chart', continued: false },
    },
    autonomy: { ...AUTONOMY, level: AUTONOMY_PICK, levelTouched: true },
    away: AWAY_STILL,
  },
  agent: {
    start: { ...START, asks: asksOf('connect') },
    looking: { ...LOOKING, think: THOUGHT, calls: ['done', 'done', 'running'] },
    found: { ...FOUND, asks: asksOf('connect', 'personas', 'roadmap') },
    team: { ...TEAM, asks: [...TEAM.asks, ask('team')] },
    crm: { ...CRM, asks: [...CRM.asks, ask('crm')] },
    person: PERSON_STILL,
    answer: { ...ANSWERING, plan: { ...ANSWERING.plan, answer: 'waiting' }, asks: [...ANSWERING.asks, ask('answer')] },
    autonomy: { ...AUTONOMY, asks: [...AUTONOMY.asks, ask('autonomy')] },
    away: AWAY_STILL,
  },
};

/**
 * Where a step stands the moment it is opened by hand. On the agent's side its request is already waiting, so the
 * list never shows "All clear" for a beat first. Looking has no request, and the return visit reads the same on both sides.
 */
const entryOf = (step: StepId, mode: Mode): World => {
  if (step === 'person') return { ...CRM, help: helpRun(CRM, 'finding') };
  if (mode === 'agent' && step !== 'looking' && step !== 'away') return STILLS.agent[step];
  return BASES[step];
};

/** The step a card of the flow rests on. */
const TILE_STEP: StepId = 'start';
/** How long the first press waits when a card's film picks up from its still: the screen has been read already. */
const PICK_UP_MS = 900;

/** A button the film presses next, how long it waits before it does, and a key so each press happens once. */
interface Cue {
  key: string;
  wait: number;
  press: string;
}

function cueOf(world: World, mode: Mode): Cue | null {
  const help = world.help;
  if (help) {
    if (help.step === 'brief') return { key: 'help-send', wait: 2600, press: '.ho-send' };
    const all = helpAt(help.at, help.crm).said.length;
    if (help.step === 'joined' && help.messages.length === all && !help.messages.some((message) => message.typing)) {
      return { key: 'help-back', wait: 2800, press: '.ho-strip .ho-chip' };
    }
    return null;
  }
  if (world.scene === 'away') {
    const away = world.away;
    if (!away.read) return null;
    const waits = '.wa-tier[data-tone="waits"]';
    if (!away.decision && away.open !== 'waits') return { key: 'away-open', wait: 3000, press: `${waits} .wa-row` };
    if (!away.decision) return { key: 'away-approve', wait: 2400, press: `${waits} .wa-slot:first-child .wa-key` };
    return null;
  }
  if (mode === 'agent') {
    const decided = new Set(world.decided.map((item) => item.id));
    const next = world.asks.find((item) => !decided.has(item.id));
    if (!next) return null;
    return {
      key: `approve-${next.id}`,
      wait: 1900,
      press: '.ap-card[data-top="true"][data-state="waiting"] .ap-btn[data-verdict="approved"]',
    };
  }
  if (world.scene === 'start') {
    const docs = world.sources.docs;
    if (docs.status === 'idle') return { key: 'connect-docs', wait: 2100, press: '.cs-item:nth-child(1) .cs-key' };
    if (docs.status === 'connected' && docs.counted && !world.continued)
      return { key: 'continue', wait: 2300, press: '.cs-go' };
    return null;
  }
  if (world.scene === 'found') {
    const last = world.findings.at(-1);
    if (!last || last.read === false) return null;
    const type = last.docs.length === 0 ? 'none' : last.docs.length > 1 ? 'conflict' : 'found';
    if (last.status === 'asking')
      return { key: `sync-${last.id}`, wait: 1500, press: '.ff-item[data-status="asking"] .ff-choice' };
    if (last.status !== 'open') return null;
    if (type === 'found')
      return { key: `use-${last.id}`, wait: 1900, press: '.ff-item[data-status="open"] .ff-slot:first-child .ff-key' };
    if (type === 'conflict')
      return { key: `pick-${last.id}`, wait: 2600, press: '.ff-item[data-status="open"] .ff-pick' };
    return { key: `skip-${last.id}`, wait: 2000, press: '.ff-item[data-status="open"] .ff-slot:nth-child(2) .ff-key' };
  }
  if (world.scene === 'team') {
    if (!world.team) return { key: 'pick-team', wait: 3400, press: '.cq-item:first-child .cq-row' };
    return null;
  }
  if (world.scene === 'crm') {
    // Once, at this step, the person calls someone in. Then they ask the admin the person named.
    if (!world.helped) return { key: 'get-person', wait: 2600, press: '.of-person' };
    const crm = world.sources.crm.status;
    if (crm === 'idle') return { key: 'ask-crm', wait: 1800, press: '.cs-item:nth-child(3) .cs-key' };
    if (crm === 'asking') return { key: 'send-crm', wait: 2400, press: '.cs-send' };
    if (crm === 'asked' && !world.crmContinued) return { key: 'crm-go', wait: 2600, press: '.cs-go' };
    return null;
  }
  if (world.scene === 'answer') {
    if (world.answer.phase === 'chart' && !world.answer.continued)
      return { key: 'answer-go', wait: 5200, press: '.of-go' };
    return null;
  }
  if (world.scene === 'autonomy') {
    if (!world.levelTouched) return { key: 'turn', wait: 2800, press: '.au-stop:nth-of-type(3)' };
    if (!world.levelContinued) return { key: 'autonomy-go', wait: 3000, press: '.of-go' };
  }
  return null;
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
    <p className="of-lead">
      <span className="of-sr">{text}</span>
      <span aria-hidden>
        {text.slice(0, shown)}
        {shown < text.length && <span className="of-caret" />}
        <span className="of-untyped">{text.slice(shown)}</span>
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
    <div className="of-col">
      <Typed text={text} still={still} onDone={done} />
      <div className="of-next" data-held={held || undefined}>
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
    <div key={shown} className="of-scene" data-leaving={leaving}>
      {render(shown)}
    </div>
  );
}

/** The made-up product's mark: three bars of a plan, stepped. */
function Mark() {
  return (
    <span className="of-mark" aria-hidden>
      <svg viewBox="0 0 16 16" fill="currentColor">
        <rect x="2" y="3" width="7" height="2.4" rx="1.2" />
        <rect x="5" y="6.8" width="8" height="2.4" rx="1.2" />
        <rect x="9" y="10.6" width="5" height="2.4" rx="1.2" />
      </svg>
    </span>
  );
}

function awayTiers(away: Away): AwayTier[] {
  return [
    { id: 'own', kind: 'done', name: 'Did on its own', icon: <BoltIcon />, changes: AWAY_DONE },
    {
      id: 'undo',
      kind: 'undoable',
      name: 'Can still be undone',
      icon: <UndoIcon />,
      changes: AWAY_UNDO.map((change) => ({ ...change, undone: away.undone.includes(change.id) })),
    },
    {
      id: 'waits',
      kind: 'waiting',
      name: 'Waits for you',
      icon: <HandIcon />,
      changes: AWAY_WAITS.map((change) => ({ ...change, decision: away.decision ?? undefined })),
    },
  ];
}

/**
 * Onboarding that fills itself: a planning tool set up from first open to a first return visit, built only from the
 * library's parts. It takes the whole page as a small app of its own: the Plan that ticks off is its sidebar, the step
 * in hand is its screen. A strip over it says who sets it up, a strip under it runs the film. It plays by itself; a
 * press inside the app hands it to the person, and the agent's own work goes on. `lead` and `aside` are the site's own
 * ends of the top strip. With `tile` it draws only the app, as a picture for a card: still on one step, and playing
 * on from that step while `playing` is on.
 */
export function OnboardingFlow({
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
  const [run, setRun] = useState<{ step: StepId; mode: Mode; nonce: number }>({
    step: tile ? TILE_STEP : 'start',
    mode: 'person',
    nonce: 0,
  });
  const [still, setStill] = useState(tile);
  // A page opens with the film paused: the visitor tries the app first and presses Play to watch. A card plays it.
  const [film, setFilm] = useState(tile);
  const [world, setWorld] = useState<World>(tile ? STILLS.person[TILE_STEP] : START);
  const now = useRef(world);
  const timers = useRef<Map<string, number[]>>(new Map());
  const frame = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLElement>(null);
  const filmNow = useRef(film);
  filmNow.current = film;
  // True while a step opened by hand rests on its last frame instead of moving on by itself.
  const held = useRef(false);
  // The agent's opening line is typed once for each visit to its side, not again on every step.
  const agentLed = useRef(false);
  // True from the moment a card starts to play until its first press.
  const pickedUp = useRef(false);
  // While a step's opening sentence is being typed, the film waits with its next press.
  const [leading, setLeading] = useState(false);
  const mode = run.mode;
  const agent = mode === 'agent';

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

  /* Connect a source, as its own demo runs it. */
  const row = (id: string, change: Partial<SourceRow>) =>
    patch({ sources: { ...now.current.sources, [id]: { ...now.current.sources[id], ...change } } });

  const settleSource = (id: string) => {
    const targets = TOOLS.find((tool) => tool.id === id)?.targets ?? [];
    later(id, COUNT_MS, () => row(id, { counted: true }));
    targets.forEach((_, index) => later(id, LOOK_AT + index * LOOK_MS, () => row(id, { look: index })));
    later(id, LOOK_AT + targets.length * LOOK_MS, () => row(id, { look: undefined }));
  };
  const connect = (id: string) => {
    stop(id);
    row(id, { status: 'connecting', counted: false, look: undefined });
    later(id, CONNECT_MS, () => {
      row(id, { status: 'connected', counted: false });
      settleSource(id);
    });
  };
  const cancel = (id: string) => {
    stop(id);
    row(id, { status: 'idle', counted: false, look: undefined });
  };
  const disconnect = (id: string) => {
    stop(id);
    put({ ...now.current, open: null, sources: { ...now.current.sources, [id]: { status: 'idle', counted: false } } });
  };
  const sendAsk = (id: string) => {
    row(id, { status: 'asked' });
    if (id === 'crm' && now.current.scene === 'crm') tick('crm', CRM_ASKED);
  };

  /* Step 2: a short think, then one tool call per thing it looks for. */
  const lookBeats = (hold = false) => {
    const think = (change: Partial<Think>) => patch({ think: { ...now.current.think, ...change } });
    const call = (index: number, status: CallStatus) =>
      patch({ calls: now.current.calls.map((old, at) => (at === index ? status : old)) });
    later('scene', 300, () => think({ reached: 1 }));
    later('scene', 1000, () => think({ seconds: 1 }));
    later('scene', 1300, () => think({ reached: 2 }));
    later('scene', 2000, () => think({ seconds: 2 }));
    later('scene', 2300, () => think({ status: 'done' }));
    CALLS.forEach((_, index) => {
      const from = 2800 + index * 1350;
      later('scene', from, () => call(index, 'running'));
      later('scene', from + 1000, () => call(index, 'done'));
    });
    later('scene', 2800 + CALLS.length * 1350 + 700, () => {
      // A step opened by hand stays on its last frame until the film is played again.
      if (hold && !filmNow.current) held.current = true;
      else beginFound();
    });
  };
  const beginLooking = () => {
    put({
      ...now.current,
      scene: 'looking',
      plan: { ...now.current.plan, connect: 'done', look: 'running' },
      think: FRESH_THINK,
      calls: CALLS.map(() => null),
    });
    lookBeats();
  };
  const goOn = () => {
    patch({ continued: true });
    planSet({ connect: 'done' });
    next(1100, beginLooking);
  };

  /* Step 3: Found for you, as its own demo runs it, with the three findings of this story. */
  const change = (id: string, edit: Partial<Finding>) =>
    patch({ findings: now.current.findings.map((finding) => (finding.id === id ? { ...finding, ...edit } : finding)) });
  const get = (id: string) => now.current.findings.find((finding) => finding.id === id);
  const read = (id: string) => {
    change(id, { read: false });
    later(id, READ_MS, () => change(id, { read: true }));
  };
  const checkDone = () => {
    planSet({ check: 'done' });
    next(1300, beginTeam);
  };
  const reopenCheck = () => {
    stop('next');
    if (now.current.scene === 'found' && now.current.plan.check === 'done') planSet({ check: 'waiting' });
  };
  const finish = (id: string) => {
    change(id, { status: 'done' });
    const list = now.current.findings;
    if (list.length >= FINDINGS.length) {
      if (list.every((finding) => finding.status === 'done')) checkDone();
      return;
    }
    if (list[list.length - 1]?.id !== id) return;
    const following = FINDINGS[list.length];
    patch({ findings: [...list, { ...following, status: 'open' }] });
    read(following.id);
  };
  const settle = (id: string, edit: Partial<Finding>, ms: number) => {
    if (!get(id)) return;
    stop(id);
    change(id, { ...edit, status: 'closing' });
    later(id, ms, () => finish(id));
  };
  /** Agent mode: the agent reads on, then asks about the two findings it may not settle alone. */
  const askBeats = () => {
    later('scene', 700, () => {
      patch({ asks: [...now.current.asks, ask('personas')] });
      planSet({ check: 'waiting' });
    });
    later('scene', 1500, () => patch({ asks: [...now.current.asks, ask('roadmap')] }));
  };
  const firstFinding = () => {
    patch({ findings: [{ ...FINDINGS[0], status: 'open', read: false }] });
    later(FINDINGS[0].id, READ_MS, () => change(FINDINGS[0].id, { read: true }));
  };
  const beginFound = () => {
    put({
      ...now.current,
      scene: 'found',
      plan: { ...now.current.plan, look: 'done', check: agent ? 'running' : 'waiting' },
    });
    if (agent) askBeats();
    else firstFinding();
  };

  /** Agent mode: a step's one request comes in a beat after the step starts, and the step waits for it. */
  const askLater = (id: AskId & PlanId, ms = 900) =>
    later('scene', ms, () => {
      patch({ asks: [...now.current.asks, ask(id)] });
      planSet({ [id]: 'waiting' });
    });

  /* Step 4: the one question Docs could not answer. */
  const beginTeam = () => {
    put({
      ...now.current,
      scene: 'team',
      plan: { ...now.current.plan, check: 'done', team: agent ? 'running' : 'waiting' },
    });
    if (agent) askLater('team');
  };
  const pickTeam = (picked: Picked) => {
    if (now.current.team) return;
    patch({ team: picked });
    tick('team', picked.title);
    later('scene', 620, () => patch({ teamSaid: true }));
  };
  const teamHeard = () => {
    if (!still && now.current.scene === 'team') next(1500, beginCrm);
  };

  /* Step 5: the CRM needs an admin. The setup goes on without it. */
  const beginCrm = () => {
    put({
      ...now.current,
      scene: 'crm',
      plan: { ...now.current.plan, team: 'done', crm: agent ? 'running' : 'waiting' },
    });
    if (agent) askLater('crm');
  };
  const crmGoOn = () => {
    patch({ crmContinued: true });
    if (now.current.plan.crm !== 'done') tick('crm', CRM_SKIPPED);
    next(1100, beginAnswer);
  };

  /* Step 9, at step 5: a person joins with the brief, says what they know, and hands back. */
  const helpSet = (edit: Partial<HelpRun>) => {
    const help = now.current.help;
    if (help) patch({ help: { ...help, ...edit } });
  };
  const openHelp = () => {
    if (now.current.help) return;
    stop('help');
    patch({ help: helpRun(now.current, 'finding') });
    later('help', FIND_MS, () => helpSet({ step: 'brief' }));
  };
  const joinHelp = () => {
    const help = now.current.help;
    if (!help) return;
    const said = helpAt(help.at, help.crm).said;
    helpSet({ step: 'joined', messages: [{ ...said[0], typing: true }] });
    later('help', WRITE_MS, () => helpSet({ messages: [said[0]] }));
    later('help', WRITE_MS * 2, () => helpSet({ messages: [said[0], { ...said[1], typing: true }] }));
    later('help', WRITE_MS * 3.2, () => helpSet({ messages: said }));
  };
  const sendHelp = () => {
    stop('help');
    helpSet({ step: 'waiting', working: HELP_WORKING, worked: false });
    later('help', WORK_MS, () => helpSet({ working: HELP_WORKED, worked: true }));
    later('help', JOIN_MS, joinHelp);
  };
  const handBack = () => {
    stop('help');
    helpSet({ step: 'back' });
    later('help', BACK_MS, () => patch({ help: null, helped: true }));
  };
  const closeHelp = (step: HandOverStep) => {
    stop('help');
    helpSet({ step });
    later('help', BACK_MS, () => patch({ help: null, helped: true }));
  };

  /* Step 6: the first answer, from the team's own docs. */
  const answerSet = (edit: Partial<World['answer']>) => patch({ answer: { ...now.current.answer, ...edit } });
  const answerBeats = () => {
    const think = (edit: Partial<Think>) => answerSet({ think: { ...now.current.answer.think, ...edit } });
    later('scene', 300, () => think({ reached: 1 }));
    later('scene', 1000, () => think({ seconds: 1 }));
    later('scene', 1300, () => think({ reached: 2 }));
    later('scene', 2000, () => think({ seconds: 2 }));
    later('scene', 2300, () => think({ status: 'done' }));
    later('scene', 2600, () => answerSet({ phase: 'answer' }));
    later('scene', 2600 + ANSWER_LENGTH * TYPE_MS + 500, () => {
      answerSet({ phase: 'chart' });
      tick('answer', ANSWER_NOTE);
    });
  };
  const beginAnswer = () => {
    put({
      ...now.current,
      scene: 'answer',
      plan: { ...now.current.plan, crm: 'done', answer: 'running' },
      answer: { think: FRESH_THINK, phase: 'thinking', continued: false },
    });
    if (agent) askLater('answer', 2400);
    else answerBeats();
  };
  const answerGoOn = () => {
    answerSet({ continued: true });
    next(700, beginAutonomy);
  };

  /* Step 7: how much it does alone. */
  const beginAutonomy = () => {
    put({ ...now.current, scene: 'autonomy', plan: { ...now.current.plan, autonomy: agent ? 'running' : 'waiting' } });
    if (agent) askLater('autonomy');
  };
  const autonomyGoOn = () => {
    patch({ levelContinued: true });
    tick('autonomy', levelName(now.current.level));
    next(1500, beginAway);
  };

  /* Step 8: three days later. Dana has connected the CRM; one change waits. */
  const awaySet = (edit: Partial<Away>) => patch({ away: { ...now.current.away, ...edit } });
  const beginAway = () => {
    put({
      ...now.current,
      scene: 'away',
      plan: allDone,
      notes: { ...now.current.notes, crm: CRM_CONNECTED },
      sources: { ...now.current.sources, crm: READY },
      away: AWAY_START,
    });
    later('scene', READ_MS, () => awaySet({ read: true }));
  };

  /* Agent mode: the agent asks only what it may not decide alone, and each answer moves the setup on. */
  const decide = (id: string, verdict: ApprovalVerdict) => {
    patch({ decided: [...now.current.decided, { id, verdict }] });
    const approved = verdict === 'approved';
    if (id === 'connect') {
      if (!approved) return;
      patch({ sources: { ...now.current.sources, docs: READY }, continued: true });
      planSet({ connect: 'done' });
      next(900, beginLooking);
      return;
    }
    if (id === 'personas' || id === 'roadmap') {
      const done = new Set(now.current.decided.map((item) => item.id));
      if (done.has('personas') && done.has('roadmap')) checkDone();
      return;
    }
    if (id === 'team') {
      if (approved) patch({ team: PRODUCT_TEAM });
      tick('team', approved ? PRODUCT_TEAM.title : undefined);
      next(1100, beginCrm);
      return;
    }
    if (id === 'crm') {
      if (approved) row('crm', { status: 'asked' });
      tick('crm', approved ? CRM_ASKED : CRM_SKIPPED);
      next(1100, beginAnswer);
      return;
    }
    if (id === 'answer') {
      tick('answer', ANSWER_NOTE);
      next(1100, beginAutonomy);
      return;
    }
    if (id === 'autonomy') {
      const level = approved ? AUTONOMY_PICK : AUTONOMY_START;
      patch({ level, levelTouched: true, levelContinued: true });
      tick('autonomy', levelName(level));
      next(1500, beginAway);
    }
  };
  const undo = (id: string) => {
    patch({ decided: now.current.decided.filter((item) => item.id !== id) });
    reopenCheck();
  };

  /** Starts a step from where the story stands before it. */
  const enter = (step: StepId) => {
    stop();
    held.current = false;
    put(entryOf(step, mode));
    if (step === 'person') later('help', FIND_MS, () => helpSet({ step: 'brief' }));
    else if (step === 'looking') lookBeats(!film);
    else if (step === 'away') later('scene', READ_MS, () => awaySet({ read: true }));
    else if (agent) return;
    else if (step === 'found') firstFinding();
    else if (step === 'answer') answerBeats();
  };

  // The latest enter, for the effect below: it reads the mode of the run it starts.
  const enterRef = useRef(enter);
  enterRef.current = enter;

  // ?step=<id> draws one step still, &mode=agent the other side, for a picture. Decided after mount, so the server
  // and the first frame agree.
  useEffect(() => {
    if (tile) return;
    const params = new URLSearchParams(window.location.search);
    const step = params.get('step');
    const wanted = params.get('mode') === 'agent' ? 'agent' : 'person';
    if (step && STEPS.some((item) => item.id === step)) {
      setStill(true);
      setRun({ step: step as StepId, mode: wanted, nonce: 1 });
    } else if (wanted === 'agent') {
      setRun({ step: 'start', mode: 'agent', nonce: 1 });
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
    if (!playing) setRun((last) => ({ step: TILE_STEP, mode: 'person', nonce: last.nonce + 1 }));
  }, [tile, playing]);

  // The parts' own ways in were held while the card stood still; letting go of the still must not play them now.
  useLayoutEffect(() => {
    if (!tile || still) return;
    for (const run of frame.current?.getAnimations({ subtree: true }) ?? []) {
      if (run instanceof CSSAnimation && run.effect?.getComputedTiming().iterations !== Infinity) run.finish();
    }
  }, [tile, still]);

  useEffect(() => {
    stop();
    if (still) {
      put(STILLS[run.mode][run.step]);
      return;
    }
    enterRef.current(run.step);
    return () => stop();
  }, [run, still]);

  // The film presses the next button by itself, as a person would, once the screen has had time to be read.
  const cue = film && !still && !leading ? cueOf(world, mode) : null;
  const cueKey = cue?.key;
  const cuePress = cue?.press ?? '';
  const cueWait = cue?.wait ?? 0;
  useEffect(() => {
    if (!cueKey) return;
    const timer = window.setTimeout(
      () => {
        pickedUp.current = false;
        frame.current?.querySelector<HTMLButtonElement>(cuePress)?.click();
      },
      pickedUp.current ? Math.min(cueWait, PICK_UP_MS) : cueWait,
    );
    return () => window.clearTimeout(timer);
  }, [cueKey, cuePress, cueWait]);

  // A real press inside the window hands the story to the person. The agent's own work goes on.
  const takeOver = (event: PointerEvent | KeyboardEvent) => {
    if (event.nativeEvent.isTrusted && film) setFilm(false);
  };

  const view = world.help ? 'help' : world.scene === 'away' ? 'away' : agent ? 'inbox' : world.scene;

  // A new step starts at the top of the right side.
  useEffect(() => {
    hand.current?.scrollTo({ top: 0 });
  }, [view]);

  // While the film plays, the right side follows what arrives at its foot, as a person would scroll to it.
  const grew = `${view}|${world.answer.phase}|${world.away.open}|${world.help?.step}|${world.help?.messages.length}|${world.teamSaid}`;
  useEffect(() => {
    const pane = hand.current;
    if (!film || still || !pane) return;
    const timer = window.setTimeout(() => {
      if (pane.scrollHeight > pane.clientHeight + 4) pane.scrollTo({ top: pane.scrollHeight, behavior: 'smooth' });
    }, 420);
    return () => window.clearTimeout(timer);
  }, [grew, film, still]);

  const jump = (step: StepId, nextMode: Mode = mode) => {
    // The step's world goes in with the switch itself, so no frame draws the old world in the new view.
    stop();
    held.current = false;
    put(entryOf(step, nextMode));
    setStill(false);
    setRun({ step, mode: nextMode, nonce: run.nonce + 1 });
  };

  const sources: Source[] = TOOLS.map((tool) => {
    const { status, counted, look } = world.sources[tool.id];
    return {
      id: tool.id,
      name: tool.name,
      icon: tool.icon,
      lookFor: tool.lookFor,
      reach: counted ? tool.reach : undefined,
      reads: tool.reads,
      never: tool.never,
      admin: tool.admin,
      missing: tool.missing,
      status,
      looking: look === undefined ? undefined : tool.targets[look],
    };
  });

  const thoughtsOf = (list: { id: string; text: string; took: number }[], think: Think) =>
    list.slice(0, think.reached).map((thought, index) => ({
      id: thought.id,
      text: thought.text,
      took: index < think.reached - 1 || think.status === 'done' ? thought.took : undefined,
    }));

  const steps = PLAN_STEPS.map((step) => ({
    id: step.id,
    text: step.text,
    state: world.plan[step.id],
    note: world.notes[step.id],
  }));
  const doneCount = PLAN_STEPS.filter((step) => world.plan[step.id] === 'done').length;
  const lastDecided = world.decided.at(-1);
  const canUndo = world.scene === 'found' && (lastDecided?.id === 'personas' || lastDecided?.id === 'roadmap');
  const shownStep: StepId = world.help && world.scene === 'crm' ? 'person' : world.scene;
  const chips = STEPS.filter((step) => !agent || step.id !== 'person');

  const connectSources = (scene: 'start' | 'crm') => (
    <ConnectSources
      title="Connect your tools"
      sources={sources}
      admin={ADMIN}
      request={REQUEST}
      open={world.open}
      onOpen={(id) => patch({ open: id })}
      onConnect={connect}
      onCancel={cancel}
      onAsk={(id) => row(id, { status: 'asking' })}
      onSend={sendAsk}
      onRemind={(id) => row(id, { status: 'reminded' })}
      onDisconnect={disconnect}
      onContinue={scene === 'start' ? goOn : crmGoOn}
      continued={scene === 'start' ? world.continued : world.crmContinued}
      words={
        scene === 'crm' && world.sources.crm.status !== 'connected'
          ? { starting: () => 'Going on without the CRM for now' }
          : undefined
      }
      still={still}
    />
  );

  const render = (id: string): ReactNode => {
    if (id === 'help' && world.help) {
      const help = world.help;
      const said = helpAt(help.at, help.crm);
      return (
        <HandOver
          title="Help with setup"
          progress={`${doneCount} of ${PLAN_STEPS.length} done`}
          request={HELP_REQUEST}
          stuck={said.stuck}
          person={MAYA}
          joinsIn="about 1 min"
          replyBy="tomorrow 10:00"
          brief={help.brief}
          step={help.step}
          working={help.working}
          worked={help.worked}
          messages={help.messages}
          outcome={said.outcome}
          words={{ ask: 'Bringing in a person.' }}
          onBring={() => {
            stop('help');
            helpSet({ step: 'finding' });
            later('help', FIND_MS, () => helpSet({ step: 'brief' }));
          }}
          onKeep={() => closeHelp('kept')}
          onBrief={(line, text) =>
            helpSet({ brief: help.brief.map((item) => (item.id === line ? { ...item, text } : item)) })
          }
          onSend={sendHelp}
          onCancel={() => {
            stop('help');
            helpSet({ step: 'brief', working: undefined, worked: false });
          }}
          onLeave={() => closeHelp('left')}
          onHandBack={handBack}
          still={still}
        />
      );
    }
    if (id === 'inbox') {
      return (
        <Led text={AGENT_OPENING} still={still || agentLed.current} onHold={setLeading}>
          <ApprovalInbox
            title="Needs you"
            requests={world.asks}
            decided={world.decided.filter((item) => world.asks.some((request) => request.id === item.id))}
            onDecide={decide}
            onUndo={canUndo ? undo : undefined}
            still={still}
          />
        </Led>
      );
    }
    if (id === 'away') {
      return (
        <Led text={AWAY_LEAD} still={still} onHold={setLeading}>
          <WhileAway
            title="While you were away"
            away="3 days"
            summary={AWAY_SUMMARY}
            since="Friday"
            tiers={awayTiers(world.away)}
            open={world.away.open}
            onOpen={(open) => awaySet({ open })}
            onUndo={(change) =>
              awaySet({
                undone: world.away.undone.includes(change)
                  ? world.away.undone.filter((item) => item !== change)
                  : [...world.away.undone, change],
              })
            }
            onDecide={(_, decision) => awaySet({ decision })}
            seen={world.away.seen}
            onSeen={() => awaySet({ seen: true })}
            read={world.away.read}
            still={still}
          />
        </Led>
      );
    }
    if (id === 'start') {
      return (
        <Led text={OPENING} still={still} onHold={setLeading}>
          {connectSources('start')}
        </Led>
      );
    }
    if (id === 'looking') {
      return (
        <div className="of-col of-work">
          <ThinkingLine
            status={world.think.status}
            steps={thoughtsOf(THOUGHTS, world.think)}
            seconds={world.think.seconds}
            still={still}
          />
          <div className="of-calls">
            {CALLS.map((call, index) => {
              const status = world.calls[index];
              if (!status) return null;
              return (
                <ToolCall
                  key={call.id}
                  status={status}
                  icon={call.icon}
                  says={call.says}
                  detail={call.detail}
                  sent={call.sent}
                  got={call.got}
                  tool={call.tool}
                  took={call.took}
                  still={still}
                />
              );
            })}
          </div>
        </div>
      );
    }
    if (id === 'found') {
      return (
        <FoundForYou
          title="Found for you"
          findings={world.findings}
          total={FINDINGS.length}
          library={LIBRARY}
          onUse={(finding) => change(finding, { status: 'asking' })}
          onSkip={(finding) => settle(finding, { skipped: true, use: undefined, sync: undefined }, SKIP_MS)}
          onSync={(finding, how: Sync) =>
            settle(finding, { use: get(finding)?.docs[0]?.id, sync: how, skipped: false }, SYNC_MS)
          }
          onPick={(finding, doc) => settle(finding, { use: doc, skipped: false }, PICK_MS)}
          onSearch={(finding) => change(finding, { status: 'searching' })}
          onPoint={(finding, doc: FoundDoc) => {
            change(finding, { docs: [doc], why: 'You pointed me to it', status: 'asking', skipped: false });
            read(finding);
          }}
          onBack={(finding) => change(finding, { status: get(finding)?.skipped ? 'done' : 'open' })}
          onChange={(finding) => {
            stop(finding);
            change(finding, { status: 'open', use: undefined, sync: undefined, skipped: false, read: true });
            reopenCheck();
          }}
          still={still}
        />
      );
    }
    if (id === 'team') {
      return (
        <div className="of-col">
          <ClarifyingQuestion
            question={TEAM_QUESTION}
            choices={TEAMS}
            other="Another team"
            options={OTHER_TEAMS}
            picked={world.team}
            onPick={pickTeam}
            instant={still}
            still={still}
          />
          {world.teamSaid && world.team && (
            <p className="of-said">
              <TypedLine text={teamSaid(world.team.title)} instant={still} onDone={teamHeard} />
            </p>
          )}
        </div>
      );
    }
    if (id === 'crm') {
      return (
        <Led text={CRM_LEAD} still={still || world.helped} onHold={setLeading}>
          {connectSources('crm')}
        </Led>
      );
    }
    if (id === 'answer') {
      const { think, phase, continued } = world.answer;
      return (
        <div className="of-col of-answer">
          <div className="of-ask">{QUESTION}</div>
          <ThinkingLine
            status={think.status}
            steps={thoughtsOf(ANSWER_THOUGHTS, think)}
            seconds={think.seconds}
            still={still}
          />
          {phase !== 'thinking' && (
            <SourcedAnswer
              parts={ANSWER}
              sources={ANSWER_SOURCES}
              guessName={ANSWER_GUESS.name}
              guessWhere={ANSWER_GUESS.where}
              guessText={ANSWER_GUESS.text}
              instant={still}
              still={still}
            />
          )}
          {phase === 'chart' && (
            <>
              <ChartAnswer
                title="Asks by topic"
                range="Jan to Jun"
                points={ASKS_BY_TOPIC}
                focus={['exports', 'workspaces']}
                total={{ value: '179', label: 'asks since January' }}
                method={ASKS_METHOD}
                still={still}
              />
              <button type="button" className="of-go" data-done={continued} onClick={answerGoOn}>
                Continue
              </button>
            </>
          )}
        </div>
      );
    }
    if (id === 'autonomy') {
      return (
        <Led text={AUTONOMY_LEAD} still={still} onHold={setLeading}>
          <AutonomyDial
            title="Autonomy"
            note={PRODUCT}
            levels={AUTONOMY_LEVELS}
            actions={AUTONOMY_ACTIONS}
            value={world.level}
            onChange={(level) => patch({ level, levelTouched: true })}
            still={still}
          />
          <button type="button" className="of-go" data-done={world.levelContinued} onClick={autonomyGoOn}>
            Save
          </button>
        </Led>
      );
    }
    return null;
  };

  const app = (
    <div
      ref={frame}
      className="of-window"
      data-still={still}
      data-mode={mode}
      data-tile={tile || undefined}
      onPointerDownCapture={takeOver}
      onKeyDownCapture={takeOver}
    >
      <div className="of-body">
        <aside className="of-side">
          <div className="of-head">
            <Mark />
            {PRODUCT}
            <span className="of-head-sub">{world.scene === 'away' ? 'Monday' : 'New workspace'}</span>
          </div>
          <div className="of-plan">
            <Plan
              title="Setup"
              steps={steps}
              words={{ step: () => 'Setting up', waiting: 'Waiting for you', done: 'Ready' }}
              still={still}
            />
          </div>
          <div className="of-foot">
            <button type="button" className="of-person" data-on={Boolean(world.help)} onClick={openHelp}>
              <ChatsIcon aria-hidden />
              Get a person
            </button>
          </div>
        </aside>
        <section ref={hand} className="of-hand">
          <SceneSwap key={`${mode}-${run.nonce}`} id={view} still={still} render={render} />
        </section>
      </div>
    </div>
  );

  if (tile) return app;

  return (
    <div className="of-page">
      <div className="of-strip">
        <div className="of-strip-lead">{lead}</div>
        <Segmented
          small
          label="Who sets it up"
          items={MODES}
          value={mode}
          onChange={(id) => {
            setFilm(false);
            agentLed.current = false;
            jump(shownStep === 'person' && id === 'agent' ? 'crm' : shownStep, id as Mode);
          }}
        />
        <div className="of-strip-aside">{aside}</div>
      </div>

      {app}

      <div className="of-strip of-film">
        <button
          type="button"
          className="site-chip"
          onClick={() => {
            const on = !film || still;
            if (still) jump(shownStep);
            else if (on && held.current) {
              held.current = false;
              beginFound();
            }
            setFilm(on);
          }}
        >
          {film && !still ? <Pause aria-hidden /> : <Play aria-hidden />}
          <span className="of-film-word">{film && !still ? 'Pause' : 'Play film'}</span>
        </button>
        <button
          type="button"
          className="site-chip"
          aria-label="Replay"
          onClick={() => {
            setFilm(true);
            agentLed.current = false;
            jump('start');
          }}
        >
          <RotateCcw aria-hidden />
          <span className="of-film-word">Replay</span>
        </button>
        <span className="of-film-rule" aria-hidden />
        <div className="of-film-steps">
          <Segmented
            small
            label="Step"
            items={chips.map((step) => ({ id: step.id, label: step.label }))}
            value={shownStep}
            onChange={(id) => {
              // A step picked by hand is yours to look at: the film stops until it is played again.
              setFilm(false);
              agentLed.current = agent;
              jump(id as StepId);
            }}
          />
        </div>
      </div>
    </div>
  );
}
