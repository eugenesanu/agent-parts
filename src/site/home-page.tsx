'use client';

import { buttonLook } from '@/parts/kit/ui';

import { FilmKey } from './film';
import { FlowCard } from './flow-card';
import { FLOWS } from './flows';
import { HeroBackdrop } from './hero-backdrop';
import { HomeBento } from './home-bento';
import { HomeShelves } from './home-shelves';
import { PART_ORDER, PartCard } from './part-card';
import { GitHubMark, SiteLink } from './shell';
import { REPO_URL } from './site';

// On this page a card may stand still in a calmer state than on the Parts page.
const HOME_VIEW: Record<string, string> = { 'tool-permissions': 'resting' };

export function HomePage() {
  return (
    <>
      {/* Pulled out to the page's edges and up under the top bar, so the knobs behind the title run off three sides. */}
      <div className="site-art relative isolate -mx-5 -mt-16 overflow-hidden px-5 pt-16 sm:-mx-7 sm:px-7">
        <HeroBackdrop />
        <section className="mx-auto flex max-w-[720px] flex-col items-center pb-24 pt-20 text-center sm:pb-32 sm:pt-28">
          <h1 className="text-[clamp(24px,calc((100vw_-_44px)/9.8),44px)] font-medium leading-[1.04] tracking-[-0.035em] sm:text-[clamp(44px,6.2vw,64px)]">
            UI components for
            <br />
            <span className="whitespace-nowrap">human-in-the-loop</span> AI
          </h1>
          <p className="mt-5 max-w-[580px] text-balance text-[17px] leading-[26px] text-soft">
            Small, finished pieces for the moments an agent asks, acts, fails and answers. Each one comes with its
            states, its code and a prompt.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
            <SiteLink href="/parts/" {...buttonLook({ variant: 'primary', size: 'large' })}>
              Explore all parts
            </SiteLink>
            <FilmKey />
            {REPO_URL && (
              <a href={REPO_URL} target="_blank" rel="noreferrer" {...buttonLook({ size: 'large' })}>
                <GitHubMark />
                GitHub
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </div>
        </section>
      </div>

      {/* Four parts on a phone and a tablet, two rows of three on a laptop. The rest are a press away. */}
      <div className="mx-auto grid max-w-[1240px] gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {PART_ORDER.slice(0, 6).map((slug, index) => (
          <div key={slug} className={index >= 4 ? 'hidden lg:block' : undefined}>
            <PartCard slug={slug} view={HOME_VIEW[slug]} />
          </div>
        ))}
      </div>
      <div className="mt-12 flex justify-center">
        <SiteLink href="/parts/" {...buttonLook({ size: 'large' })}>
          Explore more
        </SiteLink>
      </div>

      {/* The parts put together: a whole story as one wide card. */}
      <div className="mx-auto mt-20 max-w-[1240px] sm:mt-24">
        <FlowCard slug={FLOWS[0].slug} />
      </div>

      <HomeBento />
      <HomeShelves />
    </>
  );
}
