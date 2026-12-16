'use client';

import { buttonLook } from '@/parts/kit/ui';

import { PartCard } from './part-card';
import { PARTS } from './parts';
import { ART, useArtPlay } from './shelf-art';
import { SiteLink } from './shell';
import { shelfHref, SHELVES } from './shelves';

const CARD_WIDE = 320;
const CARD_TALL = 277;
const SCALE = CARD_WIDE / 300;
/**
 * Where each drawing's middle sits in its 300 x 230 frame, so the card can centre it; a home tile keeps every drawing
 * at its foot, under the name. Chat and Control run off the card's edge on purpose, so they keep to its foot here too,
 * and Answers off its right side. Left out, x is the frame's own middle.
 */
const MIDDLE: Partial<Record<string, { x?: number; y: number }>> = {
  Voice: { y: 118 },
  Working: { y: 124 },
  Answers: { y: 116 },
  Results: { y: 134 },
  Checks: { x: 160, y: 106 },
  Workflows: { x: 154, y: 105 },
};

/** One shelf's own page: its name and drawing, then every part on it, then the shelves either side. */
export function ShelfPage({ slug }: { slug: string }) {
  const { ref, on, handlers } = useArtPlay<HTMLDivElement>();
  const at = SHELVES.findIndex((shelf) => shelf.slug === slug);
  const shelf = SHELVES[at];
  const before = SHELVES[(at - 1 + SHELVES.length) % SHELVES.length];
  const after = SHELVES[(at + 1) % SHELVES.length];
  const parts = shelf.items.filter((item) => item.slug in PARTS);
  const Art = ART[shelf.name];
  const middle = MIDDLE[shelf.name];
  const top = middle ? CARD_TALL / 2 - middle.y * SCALE : CARD_TALL - 230 * SCALE;
  const left = middle?.x ? (150 - middle.x) * SCALE : 0;

  return (
    <div className="mx-auto max-w-[980px]">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[460px] sm:pb-6">
          <h1 className="text-balance text-display font-medium leading-display tracking-display">{shelf.name}</h1>
          <p className="mt-2 text-pretty text-base text-soft">{shelf.blurb}</p>
          <p className="mt-4 text-row leading-5 text-soft">
            {parts.length} {parts.length === 1 ? 'part' : 'parts'}
          </p>
        </div>
        {/* On a phone the parts come first: the drawing waits for a wider screen. */}
        {Art && (
          <div
            ref={ref}
            {...handlers}
            className="relative hidden flex-shrink-0 overflow-hidden rounded-tile bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] sm:block [&_svg]:overflow-visible"
            style={{ width: CARD_WIDE, height: CARD_TALL }}
          >
            <div className="absolute w-full" style={{ top, left }}>
              <Art on={on} />
            </div>
          </div>
        )}
      </div>

      <div className="mt-12 grid gap-x-5 gap-y-9 sm:grid-cols-2">
        {parts.map((item, at) => (
          <PartCard key={item.slug} slug={item.slug} eager={at < 4} showShelf={false} />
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
