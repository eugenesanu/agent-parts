import { CodeBox, CodeLine } from './code-box';
import { colour } from './highlight';
import { Mono, TEXT_LINK } from './prose';
import { KeyLink, SiteLink } from './shell';
import { SHELVES } from './shelves';
import { INSTALL_FOLDER, installLine, partImport, registryUrl } from './site';
import { readPart } from './sources';

const TEXT = 'max-w-[640px] text-pretty text-base leading-body text-soft';
const HEADING = 'mt-14 text-heading font-medium leading-heading tracking-title text-ink';

/** The part every example on the page uses. */
const EXAMPLE = 'undo-window';
/** A part whose file is not named like its page, to show the import line can differ from the address. */
const RENAMED = 'failed-step';

const USAGE = `'use client';

import { useState } from 'react';

import { UndoWindow, type UndoState } from '@/${INSTALL_FOLDER}/undo-window';

export function RefundNotice() {
  const [state, setState] = useState<UndoState>('counting');

  return (
    <UndoWindow
      title="Refund sent to Anna Keller"
      detail="€48.00 to Visa ending 4421"
      undoneTitle="Refund undone"
      state={state}
      onUndo={() => setState('undone')}
      onKeep={() => setState('kept')}
    />
  );
}
`;

const EXPECTS = [
  'React 19. The parts rely on what it added, and break on React 18.',
  'A dark page. On a white one, many of their words cannot be read.',
  'The usual CSS reset: border-box sizing, no default margins, and buttons that take the page’s font. Tailwind’s preflight gives it, and so does any modern reset.',
  'Your font. A part uses the font of the page it is on.',
  'A place with a width. A part fills the width of what holds it. A holder that only fits its content, such as a chat bubble or a toast with no width of its own, gives most parts nothing to fill, and they shrink to 40px or less, some to nothing. Give that holder a width.',
];

export async function InstallPage() {
  const count = SHELVES.reduce((sum, shelf) => sum + shelf.items.length, 0);
  const usage = await colour(USAGE, 'tsx');
  const renamed = await readPart(RENAMED);
  const react = renamed?.files.find((file) => file.label === 'React');
  const given = react && 'runs' in react ? partImport(react.runs.map(([, text]) => text).join('')) : undefined;
  const renamedName = SHELVES.flatMap((shelf) => shelf.items).find((item) => item.slug === RENAMED)?.name;

  return (
    <div className="mx-auto max-w-[880px]">
      <h1 className="text-balance text-display font-medium leading-display tracking-display">Installation</h1>
      <p className="mt-4 max-w-[640px] text-pretty text-lead leading-lead text-ink">
        There are three ways to put a part in your project: one line, a prompt, or the files copied by hand. Every
        part’s page has all three. The parts are dark only, so put them on a dark page.
      </p>

      <h2 className={HEADING}>With one line</h2>
      <p className={`mt-3 ${TEXT}`}>
        Open a part and go to its Install tab. Copy the line and run it in your project’s folder. This is the line for
        the{' '}
        <SiteLink href={`/${EXAMPLE}/`} className={TEXT_LINK}>
          undo window
        </SiteLink>
        :
      </p>
      <CodeLine line={installLine(EXAMPLE)} label="Install command" className="mt-4" />
      <p className={`mt-4 ${TEXT}`}>
        The line copies the part’s React file and its CSS file into <Mono>{INSTALL_FOLDER}</Mono>. If your project has a{' '}
        <Mono>src</Mono> folder, they go inside it.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        The first part also brings three shared files: <Mono>kit.css</Mono>, <Mono>ui.tsx</Mono> and{' '}
        <Mono>icons.tsx</Mono>. A part that draws line icons installs <Mono>lucide-react</Mono> too.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        The line uses the shadcn CLI only to copy the files. Your project does not need shadcn or Tailwind. It was
        tested in a Next.js App Router project with both, and in a plain Vite project with neither.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        The Next.js Pages Router needs one more step, because it takes global CSS only in <Mono>pages/_app.tsx</Mono>,
        or <Mono>src/pages/_app.tsx</Mono> in a project with a <Mono>src</Mono> folder. Delete the two CSS import lines
        at the top of each part file. Then import those files in <Mono>_app.tsx</Mono> by their full path, such as{' '}
        <Mono>@/components/agent-parts/kit.css</Mono>: <Mono>kit.css</Mono> first, then the CSS file beside each part.
        Until then the build stops with “Global CSS cannot be imported from files other than your Custom {'<App>'}”.
        Installing a part again puts the two lines back.
      </p>

      <h2 className={HEADING}>With a prompt</h2>
      <p className={`mt-3 ${TEXT}`}>
        Every part has a Prompt tab, and a Copy prompt button at the top of its page. The prompt describes the part in
        plain words, with every state and how it moves.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        Paste it into your coding agent, and the agent builds the part in your own stack. Use this way when your project
        is not React, or when the part should follow your own design system.
      </p>

      <h2 className={HEADING}>By hand</h2>
      <p className={`mt-3 ${TEXT}`}>
        Open the React tab and the CSS tab, and copy each file into one folder of your project. Some parts have a Kit
        tab or an Icons tab too. Save each once, as <Mono>ui.tsx</Mono> and <Mono>icons.tsx</Mono>, for all parts. If
        the React file imports <Mono>lucide-react</Mono>, install it:
      </p>
      <CodeLine line="npm install lucide-react" label="Command to install lucide-react" className="mt-4" />
      <p className={`mt-4 ${TEXT}`}>
        Each CSS tab opens with a block shared by every part. With two parts or more, move those blocks into one file
        and load it before the parts. Loaded last, a shared block can undo a part’s own sizes.
      </p>

      <h2 className={HEADING}>Use a part</h2>
      <p className={`mt-3 ${TEXT}`}>
        Import the part and pass in your data as props. A part does not call a model. It only shows what you give it.
      </p>
      <CodeBox runs={usage} label="Example: the undo window in a component" className="mt-4" />
      <p className={`mt-4 ${TEXT}`}>
        The path starts with <Mono>@/</Mono>, which a Next.js project sets up. In a project without it, write the path
        from your own file, for example <Mono>{`./${INSTALL_FOLDER}/${EXAMPLE}`}</Mono>. The props are listed at the top
        of the part’s React file.
      </p>
      {given && renamedName && (
        <>
          <p className={`mt-4 ${TEXT}`}>
            A part’s file is not always named like its page: the{' '}
            <SiteLink href={`/${RENAMED}/`} className={TEXT_LINK}>
              {renamedName.toLowerCase()}
            </SiteLink>{' '}
            is saved as{' '}
            <span className="whitespace-nowrap">
              <Mono>{given.file}.tsx</Mono>
            </span>
            . Every part’s Install tab gives the line that imports it, like this one:
          </p>
          <CodeLine line={given.line} runs={given.runs} label="Import line" className="mt-4" />
        </>
      )}
      <p className={`mt-4 ${TEXT}`}>A part expects five things from your project:</p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 marker:text-faint ${TEXT}`}>
        {EXPECTS.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={`mt-4 ${TEXT}`}>
        The parts work in Chrome 117, Safari 16.4 and Firefox 128, or newer. A few small touches need a newer browser
        still, such as a note field that grows as you type. A part works without them.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        The files are yours, so change anything. The words on a part come from its <Mono>words</Mono> prop. Its accent
        colours are variables at the top of its CSS file.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        To get a newer version of a part, run its line again with <Mono>--overwrite</Mono> at the end. This replaces the
        part’s files and the three shared files, and every edit you made to them is lost. To see what would change
        first, end the line with <Mono>--diff</Mono> instead. That writes nothing. It works in a project that has a{' '}
        <Mono>components.json</Mono>. Without one, it asks to set up shadcn: answer no.
      </p>

      <h2 className={HEADING}>Let your coding agent install parts</h2>
      <p className={`mt-3 ${TEXT}`}>
        A coding agent can find a part by its name and install it for you. It does this through shadcn’s MCP server. Set
        it up once per project, in two steps.
      </p>
      <p className={`mt-4 ${TEXT}`}>First, give your project the name of this library:</p>
      <CodeLine
        line={`npx shadcn@latest registry add @agent-parts=${registryUrl('{name}')}`}
        label="Command to add the Agent Parts registry"
        className="mt-4"
      />
      <p className={`mt-4 ${TEXT}`}>
        Then connect the MCP server to your agent. This line is for Claude Code. For Cursor, VS Code, Codex or OpenCode,
        write <Mono>cursor</Mono>, <Mono>vscode</Mono>, <Mono>codex</Mono> or <Mono>opencode</Mono> in place of{' '}
        <Mono>claude</Mono>.
      </p>
      <CodeLine
        line="npx shadcn@latest mcp init --client claude"
        label="Command to set up the MCP server"
        className="mt-4"
      />
      <p className={`mt-4 ${TEXT}`}>
        Now ask in your own words, for example “Add the undo window from Agent Parts”. The agent looks the part up and
        runs the install.
      </p>
      <p className={`mt-4 ${TEXT}`}>After the first step you can also add a part by name yourself:</p>
      <CodeLine
        line={`npx shadcn@latest add @agent-parts/${EXAMPLE}`}
        label="Command to add a part by name"
        className="mt-4"
      />

      <p className={`mt-4 ${TEXT}`}>
        The{' '}
        <SiteLink href="/skill/" className={TEXT_LINK}>
          skill
        </SiteLink>{' '}
        does more than install. It picks the part for the moment, and reviews the agent screens you already have.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <KeyLink href="/parts/" look={{ variant: 'primary', size: 'large' }}>
          See all {count} parts
        </KeyLink>
        <KeyLink href="/introduction/" look={{ size: 'large' }}>
          Read the introduction
        </KeyLink>
      </div>
    </div>
  );
}
