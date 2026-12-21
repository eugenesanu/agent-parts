'use client';

import { buttonLook } from '@/parts/kit/ui';

import { FlowCard } from './flow-card';
import { FLOWS } from './flows';
import { HeroBackdrop } from './hero-backdrop';
import { HomeBento } from './home-bento';
import { HomeShelves } from './home-shelves';
import { PartCard } from './part-card';
import { preloadPart } from './parts';
import { SiteLink } from './shell';

/**
 * The home page's own picks, four rows of three, each playing its film over and over: `every` is the film and a short
 * rest after it, in ms. A card may rest in a calmer state, or be staged another way, than on the Parts page.
 */
const HOME_PARTS: { slug: string; every: number; view?: string; variant?: string; auto?: string; scale?: number }[] = [
  { slug: 'autonomy-dial', every: 5500 },
  { slug: 'confidence-threshold', every: 8000 },
  { slug: 'tool-permissions', every: 7000, view: 'resting' },
  { slug: 'chart-answer', every: 7500 },
  { slug: 'clarifying-question', every: 19500, variant: 'clips' },
  { slug: 'voice-session', every: 16500 },
  { slug: 'talk-to-type', every: 8500 },
  { slug: 'tool-call', every: 5500 },
  { slug: 'checklist-review', every: 7500 },
  { slug: 'autonomy-rail', every: 5500 },
  { slug: 'voice-note', every: 8500, variant: 'orb', scale: 0.7 },
  { slug: 'voice-note', every: 8500, variant: 'pill' },
];
/** The cards start one after another, not all on the same beat. */
const STAGGER_MS = 700;

// A large screen shows the second row at once, so its code is asked for here, before the page has come alive. On a
// phone and a tablet two of its cards are never drawn.
if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
  for (const { slug } of HOME_PARTS.slice(3, 6)) preloadPart(slug);
}

export function HomePage() {
  return (
    <>
      {/* Pulled out to the page's edges and up under the top bar, so the knobs behind the title run off three sides. */}
      <div className="site-art relative isolate -mx-5 -mt-16 overflow-hidden px-5 pt-16 sm:-mx-7 sm:px-7">
        <HeroBackdrop />
        <section className="mx-auto flex max-w-[720px] flex-col items-center pb-24 pt-20 text-center sm:pb-32 sm:pt-28">
          <h1 className="text-hero font-medium leading-hero tracking-display">
            UI components for
            <br />
            <span className="whitespace-nowrap">human-in-the-loop</span> AI
          </h1>
          <p className="mt-5 max-w-[580px] text-balance text-lead leading-body text-soft">
            Small, finished pieces for the moments an agent asks, acts, fails and answers. Each one comes with its
            states, its code and a prompt.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
            <SiteLink href="/installation/" {...buttonLook({ variant: 'primary', size: 'large' })}>
              Get started
            </SiteLink>
            <SiteLink href="/parts/" {...buttonLook({ size: 'large' })}>
              Explore all parts
            </SiteLink>
          </div>
        </section>
      </div>

      {/* Four parts on a phone and a tablet, four rows of three on a laptop. The rest are a press away. */}
      <div className="mx-auto grid max-w-[1240px] gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {HOME_PARTS.map(({ slug, every, view, variant, auto, scale }, index) => (
          <div key={`${slug}-${variant ?? ''}`} className={index >= 4 ? 'hidden lg:block' : undefined}>
            <PartCard
              slug={slug}
              view={view}
              variant={variant}
              auto={auto}
              scale={scale}
              loop={{ every, after: (index % 3) * STAGGER_MS }}
              eager={index < 3}
              bare
            />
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
        <FlowCard slug={FLOWS[0].slug} bare />
      </div>

      <HomeBento />
      <HomeShelves />
    </>
  );
}
