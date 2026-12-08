'use client';

import { buttonLook } from '@/parts/kit/ui';

import { PartCard } from './part-card';
import { PARTS } from './parts';
import { ART, useArtPlay } from './shelf-art';
import { SiteLink } from './shell';
import { shelfHref, SHELVES } from './shelves';

/** One shelf's own page: its name and drawing, then every part on it, then the shelves either side. */
export function ShelfPage({ slug }: { slug: string }) {
  const { ref, on, handlers } = useArtPlay<HTMLDivElement>();
  const at = SHELVES.findIndex((shelf) => shelf.slug === slug);
  const shelf = SHELVES[at];
  const before = SHELVES[(at - 1 + SHELVES.length) % SHELVES.length];
  const after = SHELVES[(at + 1) % SHELVES.length];
  const parts = shelf.items.filter((item) => item.slug in PARTS);
  const Art = ART[shelf.name];

  return (
    <div className="mx-auto max-w-[980px]">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[460px] sm:pb-6">
          <h1 className="text-[36px] font-medium leading-[44px] tracking-[-0.025em]">{shelf.name}</h1>
          <p className="mt-2 text-pretty text-base text-soft">{shelf.blurb}</p>
          <p className="mt-4 text-[14px] leading-5 text-soft">
            {parts.length} {parts.length === 1 ? 'part' : 'parts'}
          </p>
        </div>
        {/* On a phone the parts come first: the drawing waits for a wider screen. */}
        {Art && (
          <div
            ref={ref}
            {...handlers}
            className="hidden w-[320px] flex-shrink-0 overflow-hidden rounded-[28px] bg-stage pt-8 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] sm:block"
          >
            <Art on={on} />
          </div>
        )}
      </div>

      <div className="mt-12 grid gap-x-5 gap-y-9 sm:grid-cols-2">
        {parts.map((item) => (
          <PartCard key={item.slug} slug={item.slug} />
        ))}
      </div>

      <nav aria-label="Other shelves" className="mt-16 flex justify-between gap-3">
        <SiteLink href={shelfHref(before)} {...buttonLook({ size: 'large' })}>
          <span aria-hidden>←</span> {before.name}
        </SiteLink>
        <SiteLink href={shelfHref(after)} {...buttonLook({ size: 'large' })}>
          {after.name} <span aria-hidden>→</span>
        </SiteLink>
      </nav>
    </div>
  );
}
