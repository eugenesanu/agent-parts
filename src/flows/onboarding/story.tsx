import type { ReactNode } from 'react';

import type { Finding, FoundDoc } from '@/parts/found-for-you/found-for-you';
import type { Field } from '@/parts/tool-call/tool-call';
import type { Choice } from '@/parts/clarifying-question/clarifying-question';
import type { AwayChange } from '@/parts/while-away/while-away';
import type { Action, Level } from '@/parts/autonomy-dial/autonomy-dial';
import type { AnswerPart, Source as AnswerSource } from '@/parts/sourced-answer/sourced-answer';
import type { Point, Field as ChartField } from '@/parts/chart-answer/chart-answer';
import type { BriefLine, HandOverPerson, PersonMessage } from '@/parts/hand-over/hand-over';
import {
  ChartIcon,
  DocIcon,
  FolderIcon,
  MailIcon,
  PencilIcon,
  PersonCardIcon,
  SendIcon,
  SlidersIcon,
  TicketIcon,
} from '@/parts/kit/icons';

/* Everything the flow shows, in one place. The product, the team and the docs are made up. */

export const PRODUCT = 'Quarrow';

export const PLAN_STEPS = [
  { id: 'connect', text: 'Connect a first tool' },
  { id: 'look', text: 'Look through Docs' },
  { id: 'check', text: 'Check what it found' },
  { id: 'team', text: 'Answer one question' },
  { id: 'crm', text: 'Connect the CRM' },
  { id: 'answer', text: 'Get a first answer' },
  { id: 'autonomy', text: 'Choose how much it does alone' },
] as const;

export type PlanId = (typeof PLAN_STEPS)[number]['id'];

export const OPENING = 'Connect one tool and it finds what your team already wrote.';
export const AGENT_OPENING = 'Your agent is setting this up. Only what needs you shows here.';

export interface Tool {
  id: string;
  name: string;
  icon: ReactNode;
  lookFor: string;
  reach: string;
  /** What the agent looks for there once it is in, one after the other. */
  targets: string[];
  reads: string[];
  never: string[];
  admin?: boolean;
  missing?: string;
}

export const TOOLS: Tool[] = [
  {
    id: 'docs',
    name: 'Docs',
    icon: <DocIcon />,
    lookFor: 'Personas, roadmaps, strategy',
    reach: 'Read only, 214 pages',
    targets: ['personas', 'roadmaps', 'strategy notes'],
    reads: ['Pages in Product and Research', 'Comments on those pages'],
    never: ['Edits or posts', 'Opens private pages'],
  },
  {
    id: 'drive',
    name: 'Drive',
    icon: <FolderIcon />,
    lookFor: 'Interview notes, research decks',
    reach: 'Read only, 1,032 files',
    targets: ['interview notes', 'research decks', 'survey results'],
    reads: ['Files shared with the product team'],
    never: ['Edits, moves or deletes files', 'Shares anything'],
  },
  {
    id: 'crm',
    name: 'CRM',
    icon: <PersonCardIcon />,
    lookFor: 'Deal notes, why deals were lost',
    reach: 'Read only, 3,410 deals',
    targets: ['lost deals', 'deal notes', 'renewals'],
    reads: ['Deals, their stages and notes', 'Reasons given for lost deals'],
    never: ['Edits deals or contacts', 'Emails anyone'],
    admin: true,
    missing: "Until then it can't see why deals are lost.",
  },
  {
    id: 'tickets',
    name: 'Tickets',
    icon: <TicketIcon />,
    lookFor: 'Requests and bugs, by customer',
    reach: 'Read only, 1,380 tickets',
    targets: ['top requests', 'open bugs', 'repeat complaints'],
    reads: ['Tickets from the last 12 months', 'Their tags and customers'],
    never: ['Replies to customers', 'Closes or edits tickets'],
  },
];

export const ADMIN = { name: 'Dana Moreau', initials: 'DM', role: 'Workspace admin' };
export const REQUEST = 'Hi Dana, could you connect our CRM for Quarrow? Read only.';

/** The agent's first look, before it calls any tool. */
export const THOUGHTS = [
  { id: 'tree', text: 'Reading the page tree', took: 1 },
  { id: 'where', text: 'Choosing where to look', took: 1 },
];

export interface Call {
  id: string;
  icon: ReactNode;
  says: { running: string; done: string; failed: string };
  detail: string;
  sent: Field[];
  got: Field[];
  tool: string;
  took: number;
}

export const CALLS: Call[] = [
  {
    id: 'personas',
    icon: <DocIcon />,
    says: {
      running: 'Searching Docs for personas',
      done: 'Searched Docs for personas',
      failed: 'Could not search Docs for personas',
    },
    detail: '3 docs',
    sent: [
      { label: 'Looking for', value: 'personas' },
      { label: 'In', value: 'Product, Research' },
    ],
    got: [
      { label: 'Personas 2026', value: '3 days ago' },
      { label: 'Buyer personas', value: '8 months ago' },
      { label: 'Persona workshop', value: 'last year' },
    ],
    tool: 'docs.search',
    took: 0.8,
  },
  {
    id: 'roadmaps',
    icon: <DocIcon />,
    says: {
      running: 'Comparing two roadmaps',
      done: 'Compared two roadmaps',
      failed: 'Could not compare two roadmaps',
    },
    detail: 'They disagree',
    sent: [{ label: 'Docs', value: 'Roadmap 2026, Q3 planning notes' }],
    got: [
      { label: 'Same', value: 'Research inbox in Q4' },
      { label: 'Different', value: 'When shared workspaces ship' },
    ],
    tool: 'docs.compare',
    took: 1.1,
  },
  {
    id: 'strategy',
    icon: <DocIcon />,
    says: {
      running: 'Searching Docs for a strategy',
      done: 'Searched Docs for a strategy',
      failed: 'Could not search Docs for a strategy',
    },
    detail: 'None found',
    sent: [{ label: 'Looking for', value: 'strategy, vision, goals' }],
    got: [{ label: 'Matches', value: 'None' }],
    tool: 'docs.search',
    took: 0.7,
  },
];

const PERSONAS_DOC: FoundDoc = {
  id: 'personas-2026',
  name: 'Personas 2026',
  icon: <DocIcon />,
  place: 'Docs › Product › Research',
  edited: '3 days ago',
  editor: 'Priya Shah',
  quote:
    'Our core buyer is a research lead at a software company of 50 to 200 people. She runs about ten interviews a month.',
};

export const ROADMAP_NEW: FoundDoc = {
  id: 'roadmap-2026',
  name: 'Roadmap 2026',
  icon: <DocIcon />,
  place: 'Docs › Product',
  edited: '2 days ago',
  editor: 'Tom Berg',
  quote: 'Shared workspaces ship on 14 July, to every team plan. The research inbox follows in Q4.',
  differs: ['14 July'],
};

const ROADMAP_OLD: FoundDoc = {
  id: 'q3-notes',
  name: 'Q3 planning notes',
  icon: <DocIcon />,
  place: 'Docs › Product › Planning',
  edited: '4 months ago',
  editor: 'Lena Ortiz',
  quote: 'Shared workspaces ship on 2 September, to every team plan. The research inbox follows in Q4.',
  differs: ['2 September'],
};

/** What a person can point the agent to when it found nothing. All of it lives in Docs. */
export const LIBRARY: FoundDoc[] = [
  {
    id: 'bets',
    name: 'Company bets 2026',
    icon: <DocIcon />,
    place: 'Docs › Leadership',
    edited: 'last month',
    editor: 'Ana Ruiz',
    quote: 'Three bets this year: a research inbox, shared workspaces, and partners on the API.',
  },
  {
    id: 'goals',
    name: 'Q3 goals',
    icon: <DocIcon />,
    place: 'Docs › Product',
    edited: '3 weeks ago',
    editor: 'Tom Berg',
    quote: 'Ship shared workspaces to every team plan. Cut time to first insight to under a day.',
  },
  {
    id: 'scan',
    name: 'Competitor scan',
    icon: <DocIcon />,
    place: 'Docs › Research',
    edited: '4 weeks ago',
    editor: 'Priya Shah',
    quote: 'Most tools stop at the transcript. None of them link a finding back to the call it came from.',
  },
];

export const FINDINGS: Finding[] = [
  { id: 'personas', kind: 'Personas', docs: [PERSONAS_DOC], why: 'Newest of 3 docs about personas', status: 'open' },
  { id: 'roadmap', kind: 'Roadmap', docs: [ROADMAP_NEW, ROADMAP_OLD], status: 'open' },
  { id: 'strategy', kind: 'Strategy', docs: [], status: 'open' },
];

/* Step 4: the one thing Docs could not tell. */

export const TEAM_QUESTION = 'Two teams write in these docs. Which one is this workspace for?';

export const TEAMS: Choice[] = [
  { id: 'product', title: 'Product', hint: 'Owns Roadmap 2026 · 6 people', initials: 'P', tint: '#7cb8ff' },
  { id: 'research', title: 'Research', hint: 'Wrote Personas 2026 · 4 people', initials: 'R', tint: '#c9a2ff' },
];

export const OTHER_TEAMS: Choice[] = [
  { id: 'design', title: 'Design', hint: '5 people', tint: '#f5b544' },
  { id: 'engineering', title: 'Engineering', hint: '14 people', tint: '#6ee7a0' },
  { id: 'sales', title: 'Sales', hint: '8 people', tint: '#ff9d8a' },
  { id: 'support', title: 'Support', hint: '6 people', tint: '#7ad7e0' },
  { id: 'marketing', title: 'Marketing', hint: '4 people', tint: '#c9a2ff' },
];

export const teamSaid = (team: string) => `Got it. Quarrow is set up for ${team}.`;

/* Step 5: the CRM needs an admin. */

export const CRM_LEAD = 'Lost deals live in the CRM. Only an admin can connect it.';
export const CRM_ASKED = 'Asked Dana. Lost deals stay locked until she connects.';
export const CRM_SKIPPED = 'Not asked yet';
export const CRM_CONNECTED = 'Connected by Dana on Saturday';

/* Step 9, pressed once at step 5: a person joins, then hands back. */

export const MAYA: HandOverPerson = { name: 'Maya', role: 'onboarding specialist', initials: 'MK', tint: '#c9a2ff' };
export const HELP_REQUEST = 'Set up Quarrow for our product team.';
export const HELP_WORKING = 'Reading Docs for customer asks';
export const HELP_WORKED = 'Read Docs for customer asks';

export interface Help {
  stuck: string;
  brief: BriefLine[];
  said: PersonMessage[];
  outcome: string;
}

const HI: PersonMessage = { id: 'hi', text: 'Hi, I’ve read your brief, so no need to go over it.' };

/** What the agent tells the person who joins. At the CRM it is stuck for real; anywhere else it is only checking in. */
export function helpAt(step: string, crm: boolean): Help {
  if (crm) {
    return {
      stuck: 'Docs is in. The CRM needs a workspace admin to connect it, and that isn’t you.',
      brief: [
        { id: 'doing', label: 'Doing', text: 'Setting up Quarrow from Docs' },
        { id: 'stopped', label: 'Stopped at', text: 'The CRM needs an admin to connect' },
        { id: 'tried', label: 'Tried', text: 'Looking for who the admin is' },
      ],
      said: [HI, { id: 'admin', text: 'Dana Moreau is your admin. Ask her from the CRM row, it’s one click for her.' }],
      outcome: 'Maya pointed me to Dana Moreau. Ask her from the CRM row.',
    };
  }
  return {
    stuck: 'You asked for a person. I’ll keep setting up while you talk.',
    brief: [
      { id: 'doing', label: 'Doing', text: 'Setting up Quarrow from Docs' },
      { id: 'stopped', label: 'Now at', text: step },
      { id: 'tried', label: 'Tried', text: 'Nothing is stuck yet' },
    ],
    said: [HI, { id: 'fine', text: 'All of this looks right so far. Hand it back whenever you like.' }],
    outcome: 'Maya checked the setup. Going on.',
  };
}

/* Step 6: the first answer, from the team's own docs. */

export const QUESTION = 'What do customers ask for most?';

export const ANSWER_THOUGHTS = [
  { id: 'notes', text: 'Reading 38 call notes', took: 1 },
  { id: 'count', text: 'Counting asks by topic', took: 1 },
];

export const ANSWER_SOURCES: AnswerSource[] = [
  {
    id: 'requests',
    icon: <DocIcon />,
    tint: '#7cb8ff',
    name: 'Feature requests',
    where: 'Docs › Product',
    quote: 'Export to slides: 64 asks from 41 customers since January.',
    mark: '64 asks from 41 customers',
  },
  {
    id: 'calls',
    icon: <DocIcon />,
    tint: '#c9a2ff',
    name: 'Customer call notes',
    where: 'Docs › Research, 12 May',
    quote: 'Every research lead we spoke to builds the readout deck by hand.',
    mark: 'builds the readout deck by hand',
  },
  {
    id: 'roadmap',
    icon: <DocIcon />,
    tint: '#6ee7a0',
    name: 'Roadmap 2026',
    where: 'Docs › Product',
    quote: 'Shared workspaces ship on 14 July, to every team plan.',
    mark: '14 July',
  },
];

export const ANSWER: AnswerPart[] = [
  { id: 'top', text: 'Export to slides, by a wide margin: 64 asks from 41 customers.', source: 'requests' },
  ' ',
  { id: 'why', text: 'Research leads build their readout decks by hand.', source: 'calls' },
  ' ',
  { id: 'next', text: 'Shared workspaces come second, and they ship on 14 July.', source: 'roadmap' },
  ' ',
  { id: 'deals', text: 'Lost deals may say the same.' },
];

export const ANSWER_GUESS = {
  name: 'No source yet',
  where: 'Needs the CRM',
  text: 'Lost deals live in the CRM, and Dana hasn’t connected it yet.',
};

export const ASKS_BY_TOPIC: Point[] = [
  { id: 'exports', name: 'Export to slides', value: 64, tick: 'Export' },
  { id: 'workspaces', name: 'Shared workspaces', value: 41, tick: 'Shared' },
  { id: 'tags', name: 'Tags on quotes', value: 29, tick: 'Tags' },
  { id: 'sso', name: 'Single sign-on', value: 22, tick: 'SSO' },
  { id: 'mobile', name: 'Mobile app', value: 14, tick: 'Mobile' },
  { id: 'api', name: 'Public API', value: 9, tick: 'API' },
];

export const ASKS_METHOD: ChartField[] = [
  { label: 'Counted', value: 'Asks in Feature requests and call notes' },
  { label: 'Grouped by', value: 'Topic' },
  { label: 'Left out', value: '35 asks from our own team' },
  { label: 'Read', value: '214 rows, 38 call notes' },
];

/* Step 7: how much it does alone. */

export const AUTONOMY_LEAD = 'Keep this up to date on its own?';

export const AUTONOMY_ACTIONS: Action[] = [
  { id: 'refresh', icon: <ChartIcon />, name: 'Refresh answers' },
  { id: 'file', icon: <FolderIcon />, name: 'File new docs' },
  { id: 'digest', icon: <SendIcon />, name: 'Post a weekly digest' },
  {
    id: 'roadmap',
    icon: <PencilIcon />,
    name: 'Edit the roadmap',
    limit: 'ask',
    limitNote: 'The roadmap is your team’s call, so it always asks first.',
  },
];

export const AUTONOMY_LEVELS: Level[] = [
  {
    id: 'suggest',
    name: 'Suggest',
    text: 'It finds and proposes. You make every change.',
    modes: { refresh: 'own', file: 'you', digest: 'you', roadmap: 'you' },
  },
  {
    id: 'ask-first',
    name: 'Ask first',
    text: 'It is ready to act and asks before each change.',
    modes: { refresh: 'own', file: 'ask', digest: 'ask', roadmap: 'ask' },
  },
  {
    id: 'act-and-tell',
    name: 'Act and tell',
    text: 'It does the small things and tells you after.',
    modes: { refresh: 'own', file: 'tell', digest: 'ask', roadmap: 'ask' },
  },
  {
    id: 'on-its-own',
    name: 'On its own',
    text: 'It acts inside your limits and still asks before the roadmap.',
    modes: { refresh: 'own', file: 'own', digest: 'tell', roadmap: 'ask' },
  },
];

export const AUTONOMY_START = 1;
export const AUTONOMY_PICK = 2;

/* Step 8: three days later. */

export const AWAY_LEAD = 'Welcome back.';

export const AWAY_SUMMARY =
  'Dana connected the CRM. Lost deals name Export to slides too, so one roadmap change waits for you.';

export const AWAY_DONE: AwayChange[] = [
  {
    id: 'answer',
    what: 'Updated “What do customers ask for most”',
    cause: '12 new call notes in Docs',
    when: 'Sun 18:02',
  },
  { id: 'deals', what: 'Read 3,410 deals in the CRM', cause: 'CRM connected by Dana', when: 'Sat 10:14' },
  { id: 'personas', what: 'Synced Personas 2026', cause: 'Personas 2026 edited by Priya', when: 'Fri 16:40' },
];

export const AWAY_UNDO: AwayChange[] = [
  { id: 'filed', what: 'Filed 4 call notes under Research', cause: 'Notes added to Docs by Priya', when: 'Sat 11:20' },
];

export const AWAY_WAITS: AwayChange[] = [
  {
    id: 'export',
    what: 'Move Export to slides into Q3 on Roadmap 2026',
    cause: 'Named in 23 lost deals',
    when: 'Mon 08:05',
  },
];

/** In Agent mode every step reaches the person as a request: only what the agent may not decide alone. */
export const AGENT_ASKS = {
  connect: {
    id: 'connect',
    icon: <DocIcon />,
    title: 'Connect Docs, read only',
    detail: 'Your agent asks for 214 pages',
  },
  personas: {
    id: 'personas',
    icon: <DocIcon />,
    title: 'Follow Personas 2026',
    detail: 'Newest of 3 docs, kept in sync',
  },
  roadmap: {
    id: 'roadmap',
    icon: <DocIcon />,
    title: 'Use Roadmap 2026 over Q3 planning notes',
    detail: 'They disagree on a ship date',
  },
  team: {
    id: 'team',
    icon: <PersonCardIcon />,
    title: 'Set this up for the Product team',
    detail: 'Two teams write here. Product owns the roadmap',
  },
  crm: {
    id: 'crm',
    icon: <MailIcon />,
    title: 'Ask Dana Moreau to connect the CRM',
    detail: 'Read only. Lost deals stay locked until then',
  },
  answer: {
    id: 'answer',
    icon: <ChartIcon />,
    title: 'Pin “What do customers ask for most” to Home',
    detail: 'Export to slides leads, with 64 asks',
  },
  autonomy: {
    id: 'autonomy',
    icon: <SlidersIcon />,
    title: 'Keep this up to date: act and tell',
    detail: 'It still asks before it edits the roadmap',
  },
};
