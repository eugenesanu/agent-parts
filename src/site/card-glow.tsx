'use client';

import { useEffect, useState, type RefObject } from 'react';

import { CornerGlow } from '@/parts/kit/ui';

/** How long the pointer rests on a card before it lights, so crossing the grid or scrolling past lights nothing. */
const REST_MS = 80;
/** A wave is quicker here than in a part: a pointer stays on a card for a second or two. */
const PULSE = 4;

/**
 * The kit's corner glow on a card of the site, round its top right corner while the pointer is on it. It goes first in
 * the card's box, behind the picture. It listens to the card by itself, so lighting it never draws the card's demo
 * again, and there is no canvas on the page until a pointer rests on a card.
 */
export function CardGlow({
  card,
  className = 'rounded-card',
}: {
  card: RefObject<HTMLElement | null>;
  className?: string;
}) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const node = card.current;
    if (!node) return;
    let timer = 0;
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setOn(true), REST_MS);
    };
    const leave = () => {
      window.clearTimeout(timer);
      setOn(false);
    };
    node.addEventListener('pointerenter', enter);
    node.addEventListener('pointerleave', leave);
    return () => {
      window.clearTimeout(timer);
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('pointerleave', leave);
    };
  }, [card]);

  // The clear border is where the glow draws its stroke: on the card's own edge, inside the box that cuts the picture.
  return (
    <span aria-hidden className={`pointer-events-none absolute inset-0 border border-transparent ${className}`}>
      <CornerGlow on={on} corner="top-right" pulse={PULSE} />
    </span>
  );
}
