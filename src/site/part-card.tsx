'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

import { CardGlow } from './card-glow';
import { loadPart, PARTS, type Part } from './parts';
import { SHELVES } from './shelves';
import { SiteLink } from './shell';
import { useNear } from './use-near';

// Every card draws its part on the same canvas, then the canvas shrinks or grows to the card's width.
export const CANVAS_WIDE = 488;
export const CANVAS_TALL = 366;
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

/**
 * A part drawn as a picture on the card's canvas, scaled to the box that holds it: still in `view`, or playing its film.
 * The box needs position, overflow hidden, the canvas's aspect ratio and an inline-size container.
 */
export function PartCanvas({
  slug,
  view,
  variant,
  auto,
  scale,
  playing,
  nonce,
}: {
  slug: string;
  view?: string;
  variant?: string;
  auto?: string;
  scale?: number | undefined;
  playing: boolean;
  nonce: number;
}) {
  const part: Part = PARTS[slug];
  const { Demo, tile } = part;
  const column = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  // How wide the part itself draws inside its column, which is often less than the column.
  const [wide, setWide] = useState(tile.wide ?? PART_WIDE);
  const size = Math.min((scale ?? tile.scale ?? 1) * GROW, (CANVAS_WIDE - 2 * MIN_SIDE) / wide);
  // A part that hangs from the top sits as far from the top as from the sides.
  const side = (CANVAS_WIDE - wide * size) / 2;

  // A part draws a new root each time it plays, so the measure follows whichever root is in the column. A root on its way
  // out reads 0 wide: that is never taken, or the part would jump as the card starts to play.
  useEffect(() => {
    const box = column.current;
    if (!box) return;
    const measure = () => {
      const node = box.firstElementChild;
      if (node instanceof HTMLElement && node.offsetWidth) setWide(node.offsetWidth);
    };
    const watch = new ResizeObserver(measure);
    const follow = () => {
      watch.disconnect();
      if (box.firstElementChild) watch.observe(box.firstElementChild);
      measure();
    };
    follow();
    const swaps = new MutationObserver(follow);
    swaps.observe(box, { childList: true });
    return () => {
      watch.disconnect();
      swaps.disconnect();
    };
  }, []);

  // The film starts from the still the card shows: the part's own way in (a fade and a small rise) is skipped, so nothing
  // drops and floats back up under the pointer. Endless loops, and whatever the film starts later, play as they are.
  useLayoutEffect(() => {
    if (!playing) return;
    for (const run of canvas.current?.getAnimations({ subtree: true }) ?? []) {
      if (run instanceof CSSAnimation && run.effect?.getComputedTiming().iterations !== Infinity) run.finish();
    }
  }, [playing, nonce]);

  return (
    <>
      {/* The part is a picture here: the card is the link, so nothing inside takes the pointer or the keyboard. */}
      <div
        ref={canvas}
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
            auto={playing ? (auto ?? tile.auto) : undefined}
            from={playing ? (view ?? tile.view) : undefined}
            variant={variant ?? tile.variant}
            frozen={!playing}
          />
        </div>
      </div>
      {tile.top && !tile.whole && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-stage to-transparent" />
      )}
    </>
  );
}

/** Plays a card's film over and over while the card is on screen, every `every` ms, starting `after` ms in. */
function useLoop(card: RefObject<HTMLElement | null>, every: number | undefined, after: number) {
  const [round, setRound] = useState(0);

  useEffect(() => {
    const node = card.current;
    if (!node || !every || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timers: number[] = [];
    const stop = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers = [];
    };
    const next = (wait: number) => {
      stop();
      timers.push(
        window.setTimeout(() => {
          setRound((value) => value + 1);
          next(every);
        }, wait),
      );
    };
    // Off screen it stands still and costs nothing; back on screen it starts from its still again.
    const watch = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      stop();
      if (entry?.isIntersecting) {
        next(after);
      } else {
        setRound(0);
      }
    });
    watch.observe(node);
    return () => {
      stop();
      watch.disconnect();
    };
  }, [card, every, after]);

  return round;
}

/**
 * `view` stands a card still in another state than the part's own pick, `variant` stages it another way and `auto`
 * plays another film, and `scale` draws it at another size. Under the pointer it plays the same. With `loop`, the card plays by itself instead, every `loop.every` ms, while it is on screen.
 * `eager` draws it at once, for the cards a page opens on; the rest wait until they are near.
 * `showShelf={false}` leaves out the shelf's name, on a shelf's own page where the heading already says it.
 * `bare` is the picture alone, for the home page: the name is still there for a screen reader.
 */
export function PartCard({
  slug,
  view,
  variant,
  auto,
  scale,
  loop,
  eager = false,
  showShelf = true,
  bare = false,
}: {
  slug: string;
  view?: string;
  variant?: string;
  auto?: string;
  scale?: number | undefined;
  loop?: { every: number; after: number };
  eager?: boolean;
  showShelf?: boolean;
  bare?: boolean;
}) {
  const card = useRef<HTMLElement>(null);
  const near = useNear(card, eager, slug, loadPart);
  const [hovered, setHovered] = useState(false);
  const [nonce, setNonce] = useState(0);
  const round = useLoop(card, loop?.every, loop?.after ?? 0);
  // Each round of a loop draws a new film over the last one, which stays until the new one has dissolved in: the card
  // never blinks to empty between rounds.
  const [layers, setLayers] = useState([round]);
  const top = layers[layers.length - 1];
  if (top !== round) setLayers(round > 0 ? [top, round] : [round]);

  const play = () => {
    setHovered(true);
    setNonce((value) => value + 1);
  };

  return (
    <article
      ref={card}
      className="group relative"
      onMouseEnter={loop ? undefined : play}
      onMouseLeave={loop ? undefined : () => setHovered(false)}
    >
      <div
        className="relative overflow-hidden rounded-card bg-stage [content-visibility:auto] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] transition-shadow duration-quick group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
        style={{ aspectRatio: `${CANVAS_WIDE} / ${CANVAS_TALL}`, containerType: 'inline-size' }}
      >
        <CardGlow card={card} />
        {near &&
          layers.map((layer) => (
            <div
              key={layer}
              className="site-loop absolute inset-0"
              data-loop={layers.length > 1 ? (layer === round ? 'in' : 'out') : undefined}
              onAnimationEnd={(event) => {
                if (event.target === event.currentTarget && layer !== round) setLayers([round]);
              }}
            >
              <PartCanvas
                slug={slug}
                view={view}
                variant={variant}
                auto={auto}
                scale={scale}
                playing={loop ? layer > 0 : hovered}
                nonce={loop ? layer : nonce}
              />
            </div>
          ))}
      </div>

      <div className={bare ? undefined : 'mt-3.5 flex items-baseline justify-between gap-3 px-1'}>
        <h2 className="text-title font-medium tracking-title text-ink">
          <SiteLink
            href={`/${slug}/`}
            className="outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:shadow-focus"
          >
            <span className={bare ? 'sr-only' : undefined}>{PARTS[slug].name}</span>
          </SiteLink>
        </h2>
        {showShelf && !bare && <span className="flex-shrink-0 text-xs text-faint">{SHELF_OF[slug]}</span>}
      </div>
    </article>
  );
}
