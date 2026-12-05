import { AboutBackdrop } from './about-backdrop';
import { GitHubMark } from './shell';
import { AUTHOR } from './site';

const TEXT_LINK =
  'text-ink underline decoration-white/25 decoration-1 underline-offset-[3px] transition-colors hover:decoration-white';

export function AboutPage() {
  return (
    // Pulled out to the page’s edges and up under the top bar, like the home page, so the faders run off three sides.
    <div className="site-art relative isolate -mx-5 -mt-16 overflow-hidden px-5 pt-16 sm:-mx-7 sm:px-7">
      <AboutBackdrop />
      <section className="mx-auto max-w-[640px] pb-20 pt-10 sm:pb-28 sm:pt-16">
        <h1 className="text-[34px] font-medium leading-[1.1] tracking-[-0.03em] sm:text-[40px]">{AUTHOR.name}</h1>
        <p className="mt-3 text-[17px] leading-[26px] text-soft">Product designer and design engineer</p>

        <div className="mt-10 space-y-5 text-pretty text-[17px] leading-[28px] text-soft">
          <p className="text-ink">I lead concepts from 0 to 1. I design products and I ship them in code.</p>
          <p>
            I’ve done this for more than 12 years because I love technology. These days that means AI agents. I build
            with them every day, and I keep thinking about how people work with them: how you hand an agent a task,
            check what it did and step in when it gets it wrong.
          </p>
          <p>
            When something makes me curious, I build it. Agent Parts started with{' '}
            <a
              href={`${AUTHOR.url}/writing/human-in-the-loop-patterns/`}
              target="_blank"
              rel="noreferrer"
              className={TEXT_LINK}
            >
              an article I wrote
            </a>{' '}
            on how people check an AI agent’s work. I built its patterns as real parts, then added the rest of an agent
            screen: chat, working states, answers, checks, workflows and control.
          </p>
          <p>
            It is my second free library. The first is{' '}
            <a href="https://filtersui.com" target="_blank" rel="noreferrer" className={TEXT_LINK}>
              FiltersUI
            </a>
            , filters for search pages. I also{' '}
            <a href={`${AUTHOR.url}/writing/`} target="_blank" rel="noreferrer" className={TEXT_LINK}>
              write about design
            </a>{' '}
            on my site.
          </p>
        </div>

        <div className="mt-9 flex flex-wrap items-center gap-3">
          <a href={AUTHOR.url} target="_blank" rel="noreferrer" className="site-key" data-lit="true">
            Visit eugenesanu.com
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a href={`${AUTHOR.url}/contact/`} target="_blank" rel="noreferrer" className="site-key">
            Get in touch
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a href={AUTHOR.github} target="_blank" rel="noreferrer" className="site-key">
            <GitHubMark />
            GitHub
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </section>
    </div>
  );
}
