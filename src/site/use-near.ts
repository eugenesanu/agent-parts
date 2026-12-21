'use client';

import { startTransition, useEffect, useState, type RefObject } from 'react';

/**
 * True once a card is within a screen of the view, and then for good: until then the card is an empty stage, and its
 * demo is neither sent nor started. `eager` is for the cards a page opens on, which are in its HTML. `load` brings the
 * code of the demo called `slug`, and the card is drawn once it is here. In timed loads the cards were all on screen
 * sooner that way, most of all on a slow computer.
 */
export function useNear(
  card: RefObject<HTMLElement | null>,
  eager: boolean,
  slug: string,
  load: (slug: string) => Promise<unknown>,
) {
  const [near, setNear] = useState(eager);
  useEffect(() => {
    const node = card.current;
    if (near || !node) return;
    let gone = false;
    const draw = () => {
      // In steps, between the visitor's own moves: a row of demos drawn in one go would hold the page up.
      if (!gone) startTransition(() => setNear(true));
    };
    const watch = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watch.disconnect();
        // A load that fails is tried again when the card is drawn.
        load(slug).then(draw, draw);
      },
      { rootMargin: '1000px 0px' },
    );
    watch.observe(node);
    return () => {
      gone = true;
      watch.disconnect();
    };
  }, [card, near, slug, load]);
  return near;
}
