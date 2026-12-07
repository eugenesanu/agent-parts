import type { ReactNode } from 'react';

import type { Action, Level } from '@/parts/autonomy-dial/autonomy-dial';
import type { Choice } from '@/parts/clarifying-question/clarifying-question';
import type { ConfidenceDecision } from '@/parts/confidence-fader/confidence-fader';
import type { Admin } from '@/parts/connect-sources/connect-sources';
import { MailIcon, MoneyIcon, PackageIcon, PencilIcon, ReceiptIcon, SendIcon, TicketIcon } from '@/parts/kit/icons';
import type { RuleScope } from '@/parts/teach-rule/teach-rule';

/* Everything the flow shows, in one place. The product, the shop and its customers are made up. */

export const PRODUCT = 'Fernlow';
export const AGENT = 'Refunds agent';

export const PLAN_STEPS = [
  { id: 'job', text: 'Describe the job' },
  { id: 'tools', text: 'Connect its tools' },
  { id: 'limits', text: 'Set its limits' },
  { id: 'trial', text: 'Try it on real requests' },
  { id: 'live', text: 'Put it to work' },
] as const;

export type PlanId = (typeof PLAN_STEPS)[number]['id'];

/* Step 1: the job, said or typed, then read back. */

export const JOB_LEAD = 'What should this agent do? Say it or type it.';
export const JOB_PLACEHOLDER = 'Describe the job';
/** What the mic hears, word by word. */
export const BRIEF_WORDS = [
  'Answer',
  'refund',
  'requests.',
  'Refund',
  'anything',
  'under',
  '€50',
  'on',
  'your',
  'own.',
  'Ask',
  'me',
  'about',
  'the',
  'rest.',
];
export const BRIEF = BRIEF_WORDS.join(' ');

export const JOB_THOUGHTS = [
  { id: 'brief', text: 'Reading the brief', took: 1 },
  { id: 'policy', text: 'Checking it against the refund policy', took: 1 },
];

export const LATE_QUESTION = 'The policy gives 30 days. What about a request that comes later?';
export const LATE_CHOICES: Choice[] = [
  { id: 'ask', title: 'Ask me', hint: 'You decide each one' },
  { id: 'decline', title: 'Decline it', hint: 'It quotes the policy' },
];
export const LATE_OTHER = 'Something else';

export const lateSaid = (id: string) =>
  id === 'ask'
    ? 'Got it. Late requests come to you. Here is the job as I understood it.'
    : id === 'decline'
      ? 'Got it. It declines late requests. Here is the job as I understood it.'
      : 'Got it. Here is the job as I understood it.';

export const JOB_NOTE = 'Refunds under €50';

/* Step 2: what it may read and touch. */

export const TOOLS_LEAD = 'It needs your tickets, orders and payments. Nothing else.';

export interface Tool {
  id: string;
  name: string;
  icon: ReactNode;
  lookFor: string;
  reach: string;
  reads: string[];
  never: string[];
}

export const TOOLS: Tool[] = [
  {
    id: 'tickets',
    name: 'Tickets',
    icon: <TicketIcon />,
    lookFor: 'Refund requests and their history',
    reach: 'Reads and replies, 38 open',
    reads: ['Tickets tagged Refund', 'The customer’s earlier tickets'],
    never: ['Reads internal notes', 'Closes a ticket without a reply'],
  },
  {
    id: 'orders',
    name: 'Orders',
    icon: <PackageIcon />,
    lookFor: 'What was bought, and when',
    reach: 'Read only, 12,480 orders',
    reads: ['The order a ticket is about', 'Its delivery dates'],
    never: ['Edits or cancels an order'],
  },
  {
    id: 'payments',
    name: 'Payments',
    icon: <MoneyIcon />,
    lookFor: 'Sending the refund itself',
    reach: 'Refunds only, up to €50 each',
    reads: ['The payment on the order in hand'],
    never: ['Charges a card', 'Pays out to anyone else'],
  },
  {
    id: 'email',
    name: 'Email',
    icon: <MailIcon />,
    lookFor: 'Requests that arrive by email',
    reach: 'Shared inbox, 214 threads',
    reads: ['Mail sent to the support address'],
    never: ['Reads personal inboxes', 'Sends from your own address'],
  },
];
/** The three the job needs: the film connects these and leaves Email alone. */
export const NEEDED = ['tickets', 'orders', 'payments'];

/* No tool here needs an admin, but the part asks who would be asked. */
export const ADMIN: Admin = { name: 'Dana Moreau', initials: 'DM', role: 'Workspace admin' };
export const REQUEST = 'Hi Dana, could you connect this for the refunds agent?';

/* Step 3: how much it does alone, and how sure it has to be. */

export const LEVEL_LEAD = 'How much should it do on its own?';

export const ACTIONS: Action[] = [
  { id: 'draft', icon: <PencilIcon />, name: 'Draft replies' },
  { id: 'send', icon: <SendIcon />, name: 'Send replies' },
  { id: 'refund', icon: <MoneyIcon />, name: 'Refund under €50' },
  {
    id: 'big',
    icon: <ReceiptIcon />,
    name: 'Refund €50 or more',
    limit: 'ask',
    limitNote: 'Bigger refunds are your call, so it always asks first.',
  },
];

export const LEVELS: Level[] = [
  {
    id: 'suggest',
    name: 'Suggest',
    text: 'It drafts. You send every reply and every refund.',
    modes: { draft: 'own', send: 'you', refund: 'you', big: 'you' },
  },
  {
    id: 'ask-first',
    name: 'Ask first',
    text: 'It is ready to act and asks before each one.',
    modes: { draft: 'own', send: 'ask', refund: 'ask', big: 'ask' },
  },
  {
    id: 'act-and-tell',
    name: 'Act and tell',
    text: 'It answers and refunds small amounts, then tells you.',
    modes: { draft: 'own', send: 'tell', refund: 'tell', big: 'ask' },
  },
  {
    id: 'on-its-own',
    name: 'On its own',
    text: 'It acts inside your limits and still asks about bigger refunds.',
    modes: { draft: 'own', send: 'own', refund: 'own', big: 'ask' },
  },
];
export const LEVEL_START = 1;
export const LEVEL_PICK = 2;

/** What each level means for a small refund, as the job card says it. */
export const OWN_BY_LEVEL = [
  'Drafts only',
  'Nothing without asking',
  'Refunds under €50, tells you after',
  'Refunds under €50',
];

export const SURE_LEAD = 'How sure must it be before it acts alone?';
export const SURE_START = 85;
/** The film slides the fader down, then up to where it rests. */
export const SURE_SWEEP = [78, 90];

/** A small seeded random source, so the dots stand in the same place on every visit. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 200 refunds the team decided by hand last quarter, replayed: most of them sure, a long tail of doubtful ones. */
export const PAST: ConfidenceDecision[] = (() => {
  const random = seeded(11);
  return Array.from({ length: 200 }, (_, id) => {
    const sure = random() < 0.82;
    const bell = (random() + random() + random() + random()) / 4 - 0.5;
    const raw = sure ? 94 + bell * 20 : 50 + random() * 36;
    const confidence = Math.max(50, Math.min(99.9, raw));
    const wrong = random() < 0.42 * ((100 - confidence) / 50) ** 1.6;
    return { id, confidence, wrong };
  });
})();

/* Step 4: five real requests first. */

export const TRIAL_LEAD = 'It answers 5 real requests before it starts.';
export const WAITING = 38;

export interface TrialItem {
  id: string;
  name: string;
  detail: string;
  /** The rule the agent proposes when this one is marked wrong. Without it the person writes the rule. */
  rule?: { after: string; text: string };
}

export const ROUNDS: TrialItem[][] = [
  [
    { id: 'anna', name: 'Anna Keller', detail: 'Refunded €48.00, bought 12 days ago' },
    { id: 'jonas', name: 'Jonas Weber', detail: 'Asked you, €120.00 is over the limit' },
    { id: 'sofia', name: 'Sofia Rossi', detail: 'Refunded €19.50, arrived damaged' },
    // The one a person catches: the shop never refunds gift cards, and nothing in the brief said so.
    {
      id: 'tomas',
      name: 'Tomas Brandt',
      detail: 'Refunded €25.00, a gift card',
      rule: { after: 'Asks you before refunding a gift card', text: 'Ask me before refunding a gift card' },
    },
    { id: 'maya', name: 'Maya Lindqvist', detail: 'Asked you, bought 44 days ago' },
  ],
  [
    { id: 'pine', name: 'Pine Street Bikes', detail: 'Refunded €32.00, wrong size sent' },
    { id: 'harbour', name: 'Harbour Dental', detail: 'Asked you, €210.00 is over the limit' },
    { id: 'dana', name: 'Dana Whitlock', detail: 'Asked you, a gift card' },
    { id: 'lumen', name: 'Café Lumen', detail: 'Refunded €12.00, charged twice' },
    { id: 'okapi', name: 'Okapi Print Studio', detail: 'Refunded €45.00, never arrived' },
  ],
];
/** The row the film marks wrong. */
export const CAUGHT = 'tomas';

export const RULE_SCOPES: RuleScope[] = [
  { id: 'gift', label: 'Gift cards', reach: 'About 6 requests a month' },
  { id: 'credit', label: 'Gift cards and store credit', reach: 'About 15 requests a month' },
];
/** What it now does, said once saved, for each reach. */
export const RULE_SUMMARY: Record<string, string> = {
  gift: 'Asks you before refunding a gift card',
  credit: 'Asks you before refunding a gift card or store credit',
};

/* Step 5: the job card, and the one key that starts it. */

export const LIVE_LEAD = 'Ready. This is what you are putting to work.';
export const LIVE_AT = '14:02';
export const liveSaid = (left: number) =>
  `It starts with the ${left} requests waiting now. You get a summary tomorrow at 9:00.`;
export const PAUSED_SAID = 'Paused. It finishes the reply in hand and takes nothing new.';
