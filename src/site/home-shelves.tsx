'use client';

import { ArrowRight } from 'lucide-react';

import { CardGlow } from './card-glow';
import { ART, useArtPlay } from './shelf-art';
import { SiteLink } from './shell';
import { shelfHref, SHELVES, type Shelf } from './shelves';

/** Shelves with too few parts to browse wait off the grid. */
const BROWSABLE = SHELVES.filter((shelf) => shelf.items.length >= 3);

function ShelfTile({ shelf }: { shelf: Shelf }) {
  const { ref, on, handlers } = useArtPlay<HTMLDivElement>();
  const Art = ART[shelf.name];
  const count = shelf.items.length;

  return (
    <div ref={ref} {...handlers}>
      <SiteLink
        href={shelfHref(shelf)}
        className="group relative flex h-full flex-col overflow-hidden rounded-card bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] outline-none transition-shadow duration-quick hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] focus-visible:shadow-focus sm:rounded-tile"
      >
        <CardGlow card={ref} className="rounded-card sm:rounded-tile" />
        <div className="relative flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h3 className="text-lead font-medium leading-tight tracking-title text-ink sm:text-subhead">
              {shelf.name}
            </h3>
            <p className="mt-0.5 text-row leading-row text-soft sm:text-title">
              {count} {count === 1 ? 'part' : 'parts'}
            </p>
          </div>
          {/* Slides in under the pointer or the keyboard: the tile opens its shelf. */}
          <ArrowRight
            aria-hidden
            className="mt-[2px] size-[18px] flex-shrink-0 -translate-x-1.5 text-ink opacity-0 transition-[opacity,transform] duration-quick ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 sm:size-5"
          />
        </div>
        <div className="relative mt-auto pt-4 sm:pt-6">
          {Art ? <Art on={on} /> : <div className="aspect-[300/230]" />}
        </div>
      </SiteLink>
    </div>
  );
}

/** Every shelf of the library as a tile with its own drawing, under the bento. */
export function HomeShelves() {
  return (
    <section className="mx-auto mt-28 max-w-[1240px] sm:mt-36">
      <h2 className="max-w-[600px] text-balance text-big font-medium leading-big tracking-display sm:text-display sm:leading-display">
        <span className="text-ink">Browse by moment.</span>{' '}
        <span className="text-soft">From the first question to the final check.</span>
      </h2>
      <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {BROWSABLE.map((shelf) => (
          <ShelfTile key={shelf.name} shelf={shelf} />
        ))}
      </div>
    </section>
  );
}
