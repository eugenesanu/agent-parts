import type { StaticImageData } from 'next/image';

import home from './boards/agent-parts-home.webp';
import homeSmall from './boards/agent-parts-home-1920.webp';
import parts from './boards/agent-parts-parts.webp';
import partsSmall from './boards/agent-parts-parts-1920.webp';
import { FilmKey } from './film';
import { FLOWS, flowHref } from './flows';
import { Mono, TEXT_LINK } from './prose';
import { KeyLink, SiteLink } from './shell';
import { SHELVES } from './shelves';
import { AUTHOR, REPO_URL } from './site';

const TEXT = 'text-pretty text-base leading-body text-soft';
const HEADING = 'mt-14 text-heading font-medium leading-heading tracking-title text-ink';

/** What sits on each shelf, in one sentence. */
const ON_SHELF: Record<string, string> = {
  Chat: 'The prompt box, suggestions to start from, a question from the agent when your request is not clear, the answer as it streams in, and the buttons under it.',
  Voice:
    'Talking to an agent: words typed as you say them, a check on what it heard, a live call, a read-back before it acts, a person who can take the call over, and what happened once it ends.',
  Working:
    'What you see while the agent works: a thinking line, a plan that ticks off, each tool it calls, and progress on a run that takes minutes.',
  Answers:
    'Answers you can check: every claim linked to its source, a number with the math behind it, a chart, and a mark on each field the agent was not sure about.',
  Results:
    'What the agent hands back: an email to send, options side by side, a small form, a time to book, an order to pay, images, a file, a code change, places on a map and a task that runs on a clock.',
  Checks:
    'The places where a person reviews or approves: approvals sorted by risk, a dry run before the real one, an undo window, the list of what changed, and an inbox of what waits for you.',
  Workflows:
    'Runs with many steps: the state of each step, a step that failed, a timeline of the run, agents working in parallel, a handoff to another agent or to a person, and a stop that leaves nothing half done.',
  Control:
    'How much the agent may do alone: an autonomy dial, permissions for each tool, a confidence threshold, and the sources it may read.',
  Data: 'One table of runs, approvals and agents: pick rows to act on them together, and on a phone it turns into a list.',
};

const RULES = [
  'Small actions run on their own. Only the risky one stops and waits for you.',
  'Approve and Decline are always the same size and colour, so the layout never pushes you toward yes.',
  'Amber is kept for the things that wait for a person.',
  'A button is never greyed out. Once its work starts it turns into the next thing you can do, such as Stop.',
  'A card says each fact once.',
  'Whatever you drag stays under the pointer, and nothing bounces when it lands.',
];

/**
 * A board between two sections, wider than the text. Each file is four times the widest the board is drawn with
 * it: the 3840px one up to 960px, the 1920px one up to 480px, which is as wide as it gets on a screen up to 536px.
 */
function Board({
  picture,
  small,
  alt,
  first = false,
}: {
  picture: StaticImageData;
  small: StaticImageData;
  alt: string;
  first?: boolean;
}) {
  return (
    <figure className="mt-12 overflow-hidden rounded-card shadow-[0_0_0_1px_rgba(255,255,255,0.06)]">
      <picture>
        <source media="(max-width: 536px)" srcSet={small.src} width={small.width} height={small.height} />
        <img
          src={picture.src}
          width={picture.width}
          height={picture.height}
          alt={alt}
          loading={first ? 'eager' : 'lazy'}
          fetchPriority={first ? 'high' : undefined}
          decoding="async"
          className="block h-auto w-full"
        />
      </picture>
    </figure>
  );
}

export function IntroPage() {
  const count = SHELVES.reduce((sum, shelf) => sum + shelf.items.length, 0);
  const flow = FLOWS[0];

  return (
    <div className="mx-auto max-w-[960px]">
      <div className="max-w-[640px]">
        <h1 className="text-balance text-display font-medium leading-display tracking-display">Introduction</h1>
        <p className="mt-2 text-title leading-6 text-soft">
          Designed and built by{' '}
          <a href={AUTHOR.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>
            {AUTHOR.name}
          </a>
        </p>
        <p className="mt-5 text-pretty text-lead leading-lead text-ink">
          Agent Parts is a free set of interface parts for AI agents. Each part is one small moment between a person and
          an agent. For example, the agent asks a question, shows what it is doing, or waits for a yes before it sends a
          refund.
        </p>
        <p className={`mt-4 ${TEXT}`}>
          There are {count} parts today. Each one comes with all its states, its code, and a prompt you can give to a
          coding agent. All the code is on{' '}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className={TEXT_LINK}>
            GitHub
          </a>
          .
        </p>
        {/* As wide as the text on a phone, like the keys on the home page. */}
        <div className="mt-6 flex flex-col sm:flex-row">
          <FilmKey />
        </div>
      </div>

      <Board
        picture={home}
        small={homeSmall}
        alt="Three parts side by side: the autonomy dial, a large knob with a ring of ticks, and tool permissions."
        first
      />

      <div className="max-w-[640px]">
        <h2 className={HEADING}>Why I built it</h2>
        <p className={`mt-3 ${TEXT}`}>
          I wrote{' '}
          <a
            href={`${AUTHOR.url}/writing/human-in-the-loop-patterns/`}
            target="_blank"
            rel="noreferrer"
            className={TEXT_LINK}
          >
            an article
          </a>{' '}
          about how people check an AI agent’s work. Its main point: people say yes to almost everything an agent asks,
          and they rarely read it first. So an agent should ask less often. And when it does ask, the question should be
          quick to read and easy to answer.
        </p>
        <p className={`mt-4 ${TEXT}`}>
          I built the patterns from that article as real parts. Then I added the other pieces an agent screen needs.
        </p>

        <h2 className={HEADING}>What is in it</h2>
        <p className={`mt-3 ${TEXT}`}>The parts sit on {SHELVES.length} shelves.</p>
      </div>

      <dl className="mt-6 max-w-[800px] space-y-6">
        {SHELVES.map((shelf) => {
          const Icon = shelf.icon;
          const size = shelf.items.length;
          return (
            <div key={shelf.name} className="grid gap-x-6 gap-y-1 sm:grid-cols-[160px_minmax(0,1fr)]">
              <dt className="flex items-center gap-3 self-start">
                <span
                  aria-hidden
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-pill bg-chip bg-gradient-to-b from-white/[0.06] to-white/0 text-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3)]"
                >
                  <Icon width={14} height={14} />
                </span>
                <span className="text-title font-medium leading-6 text-ink">{shelf.name}</span>
                <span className="text-detail leading-6 text-faint">{size}</span>
              </dt>
              <dd className="text-pretty text-title leading-6 text-soft">{ON_SHELF[shelf.name] ?? shelf.blurb}</dd>
            </div>
          );
        })}
      </dl>

      <div className="max-w-[640px]">
        {flow && (
          <p className={`mt-8 ${TEXT}`}>
            Flows are whole screens built from several parts. The first is{' '}
            <SiteLink href={flowHref(flow.slug)} className={TEXT_LINK}>
              {flow.name}
            </SiteLink>
            . It shows the setup of a planning tool, from the first time you open it to the first time you come back.
          </p>
        )}

        <h2 className={HEADING}>On a part’s page</h2>
        <p className={`mt-3 ${TEXT}`}>
          Every part has its own page. The part at the top is live: press its buttons, drag what can be dragged. Under
          it are the part’s states, and Replay plays it again from the start.
        </p>
        <p className={`mt-4 ${TEXT}`}>
          The next tabs hold the code: one React file, one CSS file and, for some parts, the kit file (
          <Mono>ui.tsx</Mono>) and the icons file (<Mono>icons.tsx</Mono>). A part imports React and lucide-react (for a
          few line icons). It brings no design system with it and it does not call a model, so you pass in your own data
          as props.
        </p>
        <p className={`mt-4 ${TEXT}`}>
          The Prompt tab describes the part in plain words, with every state and how it moves. Paste it into your coding
          agent and it can build the part in your own stack. The Copy prompt button at the top right copies it in one
          click.
        </p>
        <p className={`mt-4 ${TEXT}`}>The last tab, Install, has one line that adds the part to your project.</p>
      </div>

      <Board
        picture={parts}
        small={partsSmall}
        alt="A board of parts: a bar chart answer, connected tools, a contract checklist, a run timeline and a handover to a person."
      />

      <div className="max-w-[640px]">
        <h2 className={HEADING}>Using a part</h2>
        <p className={`mt-3 ${TEXT}`}>
          There are three ways to put a part in your project. Run the line on its Install tab. Or copy the prompt and
          let your coding agent write it. Or copy every code tab by hand. The{' '}
          <SiteLink href="/installation/" className={TEXT_LINK}>
            Installation
          </SiteLink>{' '}
          page explains each one.
        </p>
        <p className={`mt-4 ${TEXT}`}>
          A part needs React 19 and lucide-react. It expects the usual CSS reset (border-box sizing, no default margins,
          buttons that take the page’s font), which Tailwind’s preflight or any modern reset gives.
        </p>
        <p className={`mt-4 ${TEXT}`}>
          The accent colours of a part are variables at the top of its CSS. Change them there and every tint follows.
        </p>

        <h2 className={HEADING}>Rules the parts share</h2>
        <ul className={`mt-3 list-disc space-y-2 pl-5 marker:text-faint ${TEXT}`}>
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <KeyLink href="/parts/" look={{ variant: 'primary', size: 'large' }}>
            See all {count} parts
          </KeyLink>
          <KeyLink href={`${AUTHOR.url}/writing/human-in-the-loop-patterns/`} look={{ size: 'large' }}>
            Read the article
            <span className="sr-only"> (opens in a new tab)</span>
          </KeyLink>
        </div>
      </div>
    </div>
  );
}
