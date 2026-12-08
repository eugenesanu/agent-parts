'use client';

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
        className="flex h-full flex-col overflow-hidden rounded-[24px] bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] outline-none transition-shadow duration-200 hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] focus-visible:shadow-[0_0_0_2px_rgba(255,255,255,0.5)] sm:rounded-[28px]"
      >
        <div className="px-4 pt-4 sm:px-6 sm:pt-6">
          <h3 className="text-[17px] font-medium leading-[1.25] tracking-[-0.015em] text-ink sm:text-[20px]">
            {shelf.name}
          </h3>
          <p className="mt-0.5 text-[14px] leading-[20px] text-soft sm:text-[15px]">
            {count} {count === 1 ? 'part' : 'parts'}
          </p>
        </div>
        <div className="mt-auto pt-4 sm:pt-6">{Art ? <Art on={on} /> : <div className="aspect-[300/230]" />}</div>
      </SiteLink>
    </div>
  );
}

/** Every shelf of the library as a tile with its own drawing, under the bento. */
export function HomeShelves() {
  return (
    <section className="mx-auto mt-28 max-w-[1240px] sm:mt-36">
      <h2 className="max-w-[600px] text-balance text-[28px] font-medium leading-[1.2] tracking-[-0.025em] sm:text-[34px]">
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
