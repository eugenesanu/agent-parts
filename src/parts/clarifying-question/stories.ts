import type { Choice, Picked } from './clarifying-question';
import { CHOICES, PEOPLE } from './people';

/** A run that has to stop and ask, told on the prompt box. */
export interface Story {
  request: string;
  working: string;
  /** Each step while it runs, and once it is done. */
  steps: readonly (readonly [string, string])[];
  ready: string;
  question: string;
  choices: Choice[];
  placeholder: string;
  /** What was typed into the box: the answer it names, or what the agent says when it names none. */
  read: (typed: string) => Picked | string;
  sending: string;
  sent: (picked: Picked) => string;
  /** Typed by the film, and in the state that shows something typed. */
  typed: string;
  /** Typed in the state where it names no choice. */
  odd: string;
}

export const REPORT: Story = {
  request: 'Build the Q3 report from the sales sheets and send it to Sam.',
  working: 'Building the report',
  steps: [
    ['Reading the 4 sales sheets', 'Read the 4 sales sheets'],
    ['Matching orders to invoices', 'Matched 312 orders to invoices'],
    ['Checking the totals', 'Found 2 totals that did not match'],
    ['Charting revenue by region', 'Charted revenue by region'],
    ['Writing the summary', 'Wrote the summary'],
    ['Making the PDF', 'Made the PDF, 8 pages'],
  ],
  ready: 'The report is ready. Two totals did not match, so I listed them on page 8.',
  question: 'Two people here are called Sam. Who gets the report?',
  choices: CHOICES,
  placeholder: 'Or type another name',
  read: (typed) => {
    const wanted = typed.toLowerCase();
    const found = [...CHOICES, ...PEOPLE].filter((item) => item.title.toLowerCase().includes(wanted));
    if (found.length === 1) return { id: found[0]!.id, title: found[0]!.title };
    return found.length
      ? `${found.length} people here match “${typed}”. What is the full name?`
      : `No one here is called “${typed}”. Who should get it?`;
  },
  sending: 'Sending it',
  sent: (picked) => `Sent. ${picked.title} has the Q3 report.`,
  typed: 'Samira',
  odd: 'zed',
};

/** Two cuts of a film for a made-up lamp. The clips are in public/demo. */
const CUTS: Choice[] = [
  {
    id: 'slow',
    title: 'Slow open',
    hint: '10 s, one long shot',
    picture: '/demo/moth-slow-open.webp',
    clip: '/demo/moth-slow-open.mp4',
  },
  {
    id: 'quick',
    title: 'Quick cuts',
    hint: '6 s, five shots',
    picture: '/demo/moth-quick-cuts.webp',
    clip: '/demo/moth-quick-cuts.mp4',
  },
];

export const FILM: Story = {
  request: 'Cut the launch film for the Moth lamp. Keep it under 15 seconds.',
  working: 'Cutting the film',
  steps: [
    ['Reading the brief', 'Read the brief'],
    ['Going through the 38 shots', 'Went through the 38 shots'],
    ['Matching them to the music', 'Matched them to the music'],
    ['Cutting a slow version', 'Cut a slow version'],
    ['Cutting a quick version', 'Cut a quick version'],
    ['Making the previews', 'Made both previews'],
  ],
  ready: 'I cut it two ways. The full render takes 20 minutes, so I will run only one.',
  question: 'Which cut should I render?',
  choices: CUTS,
  placeholder: 'Or say what to change',
  read: (typed) => {
    const named = CUTS.filter(({ id }) => typed.toLowerCase().includes(id));
    return named.length === 1
      ? { id: named[0]!.id, title: named[0]!.title }
      : 'Got it. I will cut a third one that way and ask again.';
  },
  sending: 'Rendering it in 4K',
  sent: (picked) => `Rendered. ${picked.title} is in the project folder.`,
  typed: 'The slow one',
  odd: 'Neither, start on the name',
};
