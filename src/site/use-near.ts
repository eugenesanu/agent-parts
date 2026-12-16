'use client';

import { startTransition, useEffect, useState, type RefObject } from 'react';

/**
 * True once a card is within a screen of the view, and then for good: until then the card is an empty stage, and its
 * demo is neither sent nor started. `eager` is for the cards a page opens on, which are in its HTML.
 */
export function useNear(card: RefObject<HTMLElement | null>, eager: boolean) {
  const [near, setNear] = useState(eager);
  useEffect(() => {
    const node = card.current;
    if (near || !node) return;
    const watch = new IntersectionObserver(
      // In steps, between the visitor's own moves: a row of demos drawn in one go would hold the page up.
      (entries) => entries.some((entry) => entry.isIntersecting) && startTransition(() => setNear(true)),
      { rootMargin: '1000px 0px' },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [card, near]);
  return near;
}
