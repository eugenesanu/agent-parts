'use client';

import { useEffect, useRef, useState } from 'react';

import { OnboardingFlow } from '@/flows/onboarding/flow';
import { FLOWS, flowHref } from './flows';
import { SiteLink } from './shell';

// A flow is a whole app, so its card is as wide as the grid and draws the app on a wide canvas. On a phone the card
// is the size of a part's card and the app draws in its narrow layout.
const WIDE = 1200;
const NARROW = 488;

/** A card for a flow: the app itself as a picture, still on one step, playing while the pointer is on it. */
export function FlowCard({ slug }: { slug: string }) {
  const flow = FLOWS.find((item) => item.slug === slug);
  const [playing, setPlaying] = useState(false);
  // The card's size and the canvas it draws on. Nothing until measured, so the app never flashes at the wrong size.
  const [box, setBox] = useState<{ wide: number; tall: number; canvas: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () =>
      setBox({
        wide: node.clientWidth,
        tall: node.clientHeight,
        canvas: window.matchMedia('(min-width: 640px)').matches ? WIDE : NARROW,
      });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  if (!flow) return null;
  const fit = box ? box.wide / box.canvas : 0;

  return (
    <article className="group relative" onMouseEnter={() => setPlaying(true)} onMouseLeave={() => setPlaying(false)}>
      <div ref={frame} className="relative aspect-[488/366] overflow-hidden rounded-[20px] bg-[#151515] sm:aspect-[12/5]">
        {/* The app is a picture here: the card is the link, so nothing inside takes the pointer or the keyboard. */}
        <div
          aria-hidden
          inert
          className="pointer-events-none absolute left-0 top-0"
          style={
            box
              ? { width: box.canvas, height: box.tall / fit, transform: `scale(${fit})`, transformOrigin: '0 0' }
              : { opacity: 0 }
          }
        >
          {box && <OnboardingFlow tile playing={playing} />}
        </div>
        {/* On a phone the app runs past the card's foot and fades out there. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#151515] to-transparent sm:hidden" />
        <div className="pointer-events-none absolute inset-0 rounded-[20px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] transition-shadow duration-200 group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]" />
      </div>

      <div className="mt-3.5 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[15px] font-medium tracking-[-0.005em] text-ink">
          <SiteLink
            href={flowHref(slug)}
            className="outline-none after:absolute after:inset-0 after:rounded-[20px] focus-visible:after:shadow-[0_0_0_2px_rgba(255,255,255,0.5)]"
          >
            {flow.name}
          </SiteLink>
        </h2>
        <span className="flex-shrink-0 text-xs text-faint">Flow</span>
      </div>
    </article>
  );
}
