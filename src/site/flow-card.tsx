'use client';

import dynamic from 'next/dynamic';
import { useRef, useState, type ReactNode } from 'react';

import { CardGlow } from './card-glow';
import { FLOWS, flowHref } from './flows';
import { SiteLink } from './shell';
import { useNear } from './use-near';

const HireFlow = dynamic(() => import('@/flows/hire/flow').then((mod) => mod.HireFlow));
const OnboardingFlow = dynamic(() => import('@/flows/onboarding/flow').then((mod) => mod.OnboardingFlow));
const PlanCheckFlow = dynamic(() => import('@/flows/plan-check/flow').then((mod) => mod.PlanCheckFlow));

const LOADERS: Record<string, () => Promise<unknown>> = {
  'onboarding-that-fills-itself': () => import('@/flows/onboarding/flow'),
  'plan-check-beside-the-drawing': () => import('@/flows/plan-check/flow'),
  'hire-an-agent': () => import('@/flows/hire/flow'),
};
async function loadFlow(slug: string) {
  await LOADERS[slug]?.();
}

// A flow is a whole app, so its card is as wide as the grid and draws the app on a wide canvas, 1200 by 500. On a
// phone the card is the size of a part's card and the app draws in its narrow layout, on a canvas of 488 by 366.

/** Each flow's app, drawn as a picture: still on one step, or playing from the start. */
const TILES: Record<string, (playing: boolean) => ReactNode> = {
  'onboarding-that-fills-itself': (playing) => <OnboardingFlow tile playing={playing} />,
  'plan-check-beside-the-drawing': (playing) => <PlanCheckFlow tile playing={playing} />,
  'hire-an-agent': (playing) => <HireFlow tile playing={playing} />,
};

/** A flow's app in its narrow layout, still or playing, for a box the size of a part's card. */
export function FlowStage({ slug, playing }: { slug: string; playing: boolean }) {
  return (
    <>
      <div
        aria-hidden
        inert
        className="site-fit pointer-events-none absolute left-0 top-0 h-[366px] w-[488px] [--canvas:488px]"
        style={{ transformOrigin: '0 0', containerType: 'inline-size' }}
      >
        {TILES[slug]?.(playing)}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#151515] to-transparent" />
    </>
  );
}

/** A card for a flow: the app itself as a picture, still on one step, playing while the pointer is on it. `bare` and `eager` as on a part's card. */
export function FlowCard({ slug, bare = false, eager = false }: { slug: string; bare?: boolean; eager?: boolean }) {
  const card = useRef<HTMLElement>(null);
  const near = useNear(card, eager, slug, loadFlow);
  const flow = FLOWS.find((item) => item.slug === slug);
  const [playing, setPlaying] = useState(false);

  if (!flow) return null;

  return (
    <article
      ref={card}
      className="group relative"
      onMouseEnter={() => setPlaying(true)}
      onMouseLeave={() => setPlaying(false)}
    >
      <div
        className="relative aspect-[488/366] overflow-hidden rounded-card bg-[#151515] [content-visibility:auto] sm:aspect-[12/5]"
        style={{ containerType: 'inline-size' }}
      >
        {/* The app is a picture here: the card is the link, so nothing inside takes the pointer or the keyboard. */}
        <div
          aria-hidden
          inert
          className="site-fit pointer-events-none absolute left-0 top-0 h-[366px] w-[488px] [--canvas:488px] sm:h-[500px] sm:w-[1200px] sm:[--canvas:1200px]"
          style={{
            // site-fit scales by the card's width over the canvas's, worked out by the browser, so the app is the right size
            // from the server's HTML on. The canvas is a container too, so the app's own container queries never see the card.
            transformOrigin: '0 0',
            containerType: 'inline-size',
          }}
        >
          {near && TILES[slug]?.(playing)}
        </div>
        {/* On a phone the app runs past the card's foot and fades out there. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#151515] to-transparent sm:hidden" />
        <div className="pointer-events-none absolute inset-0 rounded-card shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] transition-shadow duration-quick group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]" />
        {/* The app fills the card to its edges, so the light is laid over it. */}
        <CardGlow card={card} />
      </div>

      <div className={bare ? undefined : 'mt-3.5 flex items-baseline justify-between gap-3 px-1'}>
        <h2 className="text-title font-medium tracking-title text-ink">
          <SiteLink
            href={flowHref(slug)}
            className="outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:shadow-focus"
          >
            <span className={bare ? 'sr-only' : undefined}>{flow.name}</span>
          </SiteLink>
        </h2>
        {!bare && <span className="flex-shrink-0 text-xs text-faint">Flow</span>}
      </div>
    </article>
  );
}
