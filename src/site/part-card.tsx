'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { PARTS, type Part } from './parts';
import { SHELVES } from './shelves';
import { SiteLink } from './shell';

// Every card draws its part on the same canvas, then the canvas shrinks or grows to the card's width.
const CANVAS_WIDE = 488;
const CANVAS_TALL = 366;
const PART_WIDE = 440;
/** Every part draws a little larger than its own scale, but always keeps this much room at each side. */
const GROW = 1.08;
const MIN_SIDE = 16;

export const SHELF_OF: Record<string, string> = Object.fromEntries(
  SHELVES.flatMap((shelf) => shelf.items.map((item) => [item.slug, shelf.name])),
);

// The parts that open every grid, in this order. The rest follow as they stand in the registry.
const FIRST = [
  'autonomy-dial',
  'confidence-threshold',
  'tool-permissions',
  'chart-answer',
  'show-the-math',
  'review-coverage',
  'connect-a-source',
  'found-for-you',
  'while-you-were-away',
  'autonomy-rail',
  'review-findings',
  'stop-to-a-safe-state',
  'checklist-review',
  'what-changed',
  'approval-inbox',
  'thinking-line',
].filter((slug) => slug in PARTS);

export const PART_ORDER = [...FIRST, ...Object.keys(PARTS).filter((slug) => !FIRST.includes(slug))];

/** `view` stands a card still in another state than the part's own pick. Under the pointer it plays the same. */
export function PartCard({ slug, view }: { slug: string; view?: string }) {
  const part: Part = PARTS[slug];
  const { Demo, tile } = part;
  const [playing, setPlaying] = useState(false);
  const [nonce, setNonce] = useState(0);
  const column = useRef<HTMLDivElement>(null);
  // How wide the part itself draws inside its column, which is often less than the column.
  const [wide, setWide] = useState(tile.wide ?? PART_WIDE);
  const size = Math.min((tile.scale ?? 1) * GROW, (CANVAS_WIDE - 2 * MIN_SIDE) / wide);
  // A part that hangs from the top sits as far from the top as from the sides.
  const side = (CANVAS_WIDE - wide * size) / 2;

  useEffect(() => {
    const node = column.current?.firstElementChild;
    if (!(node instanceof HTMLElement)) return;
    const measure = () => setWide(node.offsetWidth || PART_WIDE);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const play = () => {
    setPlaying(true);
    setNonce((value) => value + 1);
  };

  return (
    <article className="group relative" onMouseEnter={play} onMouseLeave={() => setPlaying(false)}>
      <div
        className="relative overflow-hidden rounded-[20px] bg-stage shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] transition-shadow duration-200 group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
        style={{ aspectRatio: `${CANVAS_WIDE} / ${CANVAS_TALL}`, containerType: 'inline-size' }}
      >
        {/* The part is a picture here: the card is the link, so nothing inside takes the pointer or the keyboard. */}
        <div
          aria-hidden
          inert
          className="site-fit pointer-events-none absolute left-0 top-0 flex justify-center"
          style={
            {
              width: CANVAS_WIDE,
              height: CANVAS_TALL,
              alignItems: tile.top ? 'flex-start' : 'center',
              paddingTop: tile.top ? side : 0,
              // site-fit scales by the card's width over the canvas's, worked out by the browser, so the part is the right size
              // from the server's HTML on. The canvas is a container too, so a part's own container queries never see the card.
              '--canvas': `${CANVAS_WIDE}px`,
              transformOrigin: '0 0',
              containerType: 'inline-size',
            } as CSSProperties
          }
        >
          <div
            ref={column}
            className="flex flex-shrink-0 flex-col items-center"
            style={{
              width: PART_WIDE,
              transform: `scale(${size})`,
              transformOrigin: tile.top ? 'center top' : 'center',
            }}
          >
            <Demo
              view={playing ? 'play' : (view ?? tile.view)}
              nonce={nonce}
              auto={playing ? tile.auto : undefined}
              variant={tile.variant}
              frozen={!playing}
            />
          </div>
        </div>
        {tile.top && !tile.whole && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-stage to-transparent" />
        )}
      </div>

      <div className="mt-3.5 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[15px] font-medium tracking-[-0.005em] text-ink">
          <SiteLink
            href={`/${slug}/`}
            className="outline-none after:absolute after:inset-0 after:rounded-[20px] focus-visible:after:shadow-[0_0_0_2px_rgba(255,255,255,0.5)]"
          >
            {part.name}
          </SiteLink>
        </h2>
        <span className="flex-shrink-0 text-xs text-faint">{SHELF_OF[slug]}</span>
      </div>
    </article>
  );
}
