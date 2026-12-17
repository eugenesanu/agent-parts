import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CodeBox, CodeLine } from './code-box';
import type { Run } from './highlight';
import { TEXT_LINK } from './prose';
import { KeyLink } from './shell';
import { SHELVES } from './shelves';
import { AUTHOR, REPO_URL } from './site';

const TEXT = 'max-w-[640px] text-pretty text-base leading-body text-soft';
const HEADING = 'mt-14 text-heading font-medium leading-heading tracking-title text-ink';
const LIST = `mt-3 list-disc space-y-2 pl-5 marker:text-faint ${TEXT}`;

/** Where the skill lives in the repo. scripts/skill.mjs writes its list of parts and their prompts there. */
const FOLDER = 'skills/agent-parts';
/** The repo as the two install lines name it: its owner and its name. */
const REPO = REPO_URL.replace('https://github.com/', '');

const BUILD_ASKS = [
  '“Add an approval step before the refund goes out.”',
  '“Show what the agent is doing while it works.”',
  '“Let people take back what the agent archives.”',
];
const AUDIT_ASKS = ['“Audit our agent’s UI.”', '“People approve everything our agent asks. Why?”'];

// Part of a real report: the skill's audit of a small sample project, made to test it. Lines are kept short, so the
// table stays a table in the box.
const REPORT = `# Agent UI audit: billing agent panel

## Verdict

The screen makes pressing Approve without reading the easiest thing to do.
A label and a refund get the same prompt, and the prompt shows a cut-off
function call where the explanation should be. Fix the Approve handler
first, then put what will change into plain words.

## What the agent does

| Action          | Cost if wrong | Undo | Today     | Should be         |
| --------------- | ------------- | ---- | --------- | ----------------- |
| Tag an invoice  | A wrong label | Yes  | One press | Runs alone        |
| Email a receipt | A stray email | No   | One press | Runs, and says so |
| Refund a card   | Money leaves  | No   | One press | Stops and waits   |
| Delete customer | Data is gone  | No   | One press | Stops, held press |

## Findings

### 1. One press can send a refund twice

- Severity: Critical (C5)
- Where: src/AgentPanel.tsx:19
- What happens: nothing ignores a second press while the request is open,
  so a double click runs the tool twice.
- Why it matters: a refund cannot be reversed once the bank has it.
- Fix: take the first press and ignore the rest until the request settles.

### 2. The prompt shows a function call, and cuts most of it off

- Severity: Critical (B1, B3)
- Where: src/AgentPanel.tsx:38
- What happens: the person gets issue_refund({…}) on one line that cannot
  wrap, so the amount may not show at all.
- Why it matters: they answer for the amount and the customer, and the
  screen may show neither.
- Fix: put what will change in the headline, with the real numbers.
  Part: dry-run-preview
`;

/** The report in the code box's colours: its headings as names, the rest plain. Joined back, the runs are the text. */
function reportRuns(text: string): Run[] {
  const runs: Run[] = [];
  for (const line of text.split(/(?<=\n)/)) {
    const kind = line.startsWith('#') ? 'n' : '';
    const last = runs.at(-1);
    if (last && (last[0] === kind || !line.trim())) last[1] += line;
    else runs.push([kind, line]);
  }
  return runs;
}

/**
 * What the skill holds, counted from its own files, so the page says what the skill says. A file that no longer
 * reads as expected stops the build: a page that counts nothing would say nothing is checked.
 */
function skillFacts() {
  const read = (file: string) => readFileSync(path.join(process.cwd(), FOLDER, file), 'utf8');
  const audit = read('references/audit.md');
  const groups = [...audit.matchAll(/^### ([A-Z])\. (.+)$/gm)].map(([, letter, name]) => ({
    name,
    checks: [...audit.matchAll(new RegExp(`^- \\*\\*${letter}\\d+\\.`, 'gm'))].length,
  }));
  const rules = [
    ...(read('SKILL.md').split('\n## Rules every agent screen keeps\n')[1]?.split('\n## ')[0] ?? '').matchAll(
      /^\d+\. \*\*/gm,
    ),
  ].length;
  if (!groups.length || groups.some((group) => !group.checks) || !rules) {
    throw new Error(`skill page: ${FOLDER} no longer reads as its rules and the audit's groups of checks`);
  }
  return { groups, checks: groups.reduce((sum, group) => sum + group.checks, 0), rules };
}

export function SkillPage() {
  const count = SHELVES.reduce((sum, shelf) => sum + shelf.items.length, 0);
  const { groups, checks, rules } = skillFacts();

  return (
    <div className="mx-auto max-w-[880px]">
      <h1 className="text-balance text-display font-medium leading-display tracking-display">Skill</h1>
      <p className="mt-4 max-w-[640px] text-pretty text-lead leading-lead text-ink">
        The skill puts Agent Parts inside your coding agent. It knows every part and the rules they share. With it the
        agent picks the right part for a moment, puts it in your project, and reviews an agent screen you already have.
      </p>

      <h2 className={HEADING}>Add it</h2>
      <p className={`mt-3 ${TEXT}`}>
        Run this line in your project’s folder. It adds the skill for the coding agent you use.
      </p>
      <CodeLine line={`npx skills add ${REPO}`} label="Command to add the skill" className="mt-4" />
      <p className={`mt-4 ${TEXT}`}>In Claude Code you can add it as a plugin instead, with two lines:</p>
      <CodeLine
        line={`claude plugin marketplace add ${REPO}`}
        label="Command to add the Agent Parts marketplace"
        className="mt-4"
      />
      <CodeLine
        line="claude plugin install agent-parts@agent-parts"
        label="Command to install the plugin"
        className="mt-4"
      />
      <p className={`mt-4 ${TEXT}`}>
        Then ask in your own words. The agent reaches for the skill when you work on a screen where an agent asks, acts,
        fails or answers.
      </p>

      <h2 className={HEADING}>Build a screen</h2>
      <p className={`mt-3 ${TEXT}`}>Ask for what the screen should do:</p>
      <ul className={LIST}>
        {BUILD_ASKS.map((ask) => (
          <li key={ask}>{ask}</li>
        ))}
      </ul>
      <p className={`mt-4 ${TEXT}`}>
        The skill first works out whether the agent should ask at all. People approve almost everything an agent asks,
        as{' '}
        <a
          href={`${AUTHOR.url}/writing/human-in-the-loop-patterns/`}
          target="_blank"
          rel="noreferrer"
          className={TEXT_LINK}
        >
          the article behind this library
        </a>{' '}
        shows, so a prompt on every action is read on none. A small action that can be taken back gets an undo. Only a
        costly one that cannot be taken back stops and waits.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        Then it picks the part and puts it in. In a React 19 project with a dark page it runs the part’s install line.
        In any other project it builds the part from its prompt, in your own stack and your own design system.
      </p>

      <h2 className={HEADING}>Audit a screen you have</h2>
      <p className={`mt-3 ${TEXT}`}>Ask it to review an agent screen that already exists:</p>
      <ul className={LIST}>
        {AUDIT_ASKS.map((ask) => (
          <li key={ask}>{ask}</li>
        ))}
      </ul>
      <p className={`mt-4 ${TEXT}`}>
        It lists what the agent can do, and sorts each action by what a mistake costs and whether it can be taken back.
        Then it runs {checks} checks in {groups.length} groups:
      </p>
      <ul className={LIST}>
        {groups.map((group) => (
          <li key={group.name}>{group.name}</li>
        ))}
      </ul>
      <p className={`mt-4 ${TEXT}`}>
        The report says what to fix first, where it is in the code, and which part fixes it. The skill changes nothing
        until you ask for the fixes.
      </p>
      <p className={`mt-4 ${TEXT}`}>This is part of a report, from a test on a small sample project:</p>
      <CodeBox runs={reportRuns(REPORT)} label="Example: part of an audit report" className="mt-4" />

      <h2 className={HEADING}>What is in it</h2>
      <p className={`mt-3 ${TEXT}`}>
        The skill is a folder in the repo,{' '}
        <a href={`${REPO_URL}/tree/main/${FOLDER}`} target="_blank" rel="noreferrer" className={TEXT_LINK}>
          {FOLDER}
        </a>
        . It holds:
      </p>
      <ul className={LIST}>
        <li>The {rules} rules the parts share, each with its reason.</li>
        <li>All {count} parts, each with the moment it is for.</li>
        <li>Every part’s prompt, so the agent can build a part in any stack.</li>
        <li>The audit’s checks, and the format of its report.</li>
      </ul>
      <p className={`mt-4 ${TEXT}`}>
        The list of parts and their prompts are written from the same files as this site, so the skill always matches
        the parts.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <KeyLink href="/parts/" look={{ variant: 'primary', size: 'large' }}>
          See all {count} parts
        </KeyLink>
        <KeyLink href={`${REPO_URL}/tree/main/${FOLDER}`} look={{ size: 'large' }}>
          Open it on GitHub
          <span className="sr-only"> (opens in a new tab)</span>
        </KeyLink>
      </div>
    </div>
  );
}
