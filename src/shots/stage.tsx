'use client';

import { useEffect, useRef, useState } from 'react';

import { PARTS } from '@/site/parts';

import { Backdrop, type BackdropKind } from './backdrop';

const FADE_MS = 280;

interface Setup {
  slug: string;
  bg: BackdropKind;
  loopMs: number;
  width: number;
  /** Where the top of the part stands, in px from the top of the page. Left out, the part is centred. */
  top: number | null;
}

/**
 * One part alone on a dark page with a faded pattern behind it, for a recorded shot.
 * Laid over the site shell, so the page needs nothing of its own. window.__shotReset() fades the part out
 * and lets it come in again from its first frame, so a recording can end as it began. window.__shotCenter(selector)
 * waits for the part's ending (the element the selector names) and moves a part held by its top to the middle while
 * the part eases to its new height, so it shrinks straight into the centre.
 */
export function ShotStage() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [nonce, setNonce] = useState(0);
  const [hidden, setHidden] = useState(false);
  // How far a part held by its top moves down to end in the middle. Null until it ends.
  const [shift, setShift] = useState<number | null>(null);
  const inner = useRef<HTMLDivElement>(null);
  const top = useRef<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bg = params.get('bg');
    setSetup({
      slug: params.get('part') ?? 'checklist-review',
      bg: bg === 'lines' || bg === 'none' ? bg : 'dots',
      loopMs: Number(params.get('loop')) || 14000,
      width: Number(params.get('width')) || 440,
      top: params.get('top') ? Number(params.get('top')) : null,
    });
    top.current = params.get('top') ? Number(params.get('top')) : null;
    document.documentElement.style.overflow = 'hidden';
    const shot = window as unknown as { __shotReset?: () => void; __shotCenter?: (ending: string) => void };
    shot.__shotCenter = (ending) => {
      const look = () => {
        const box = inner.current;
        const end = box?.querySelector<HTMLElement>(ending);
        // The part pins its height and eases to the new one: the pinned height is where it lands.
        let card = end?.parentElement ?? null;
        while (card && card !== box && !card.style.height) card = card.parentElement;
        if (!box || !card || card === box || top.current === null) {
          requestAnimationFrame(look);
          return;
        }
        setShift(Math.max(0, (window.innerHeight - parseFloat(card.style.height)) / 2 - top.current));
      };
      look();
    };
    shot.__shotReset = () => {
      setHidden(true);
      window.setTimeout(() => {
        setNonce((n) => n + 1);
        setShift(null);
        setHidden(false);
      }, FADE_MS);
    };
  }, []);

  const part = setup ? PARTS[setup.slug] : undefined;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#121212', overflow: 'hidden' }}>
      {setup && <Backdrop kind={setup.bg} loopMs={setup.loopMs} />}
      <div
        id="shot"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          // A part that grows while it is used keeps its top still, so nothing slides under the pointer.
          alignItems: setup?.top != null ? 'flex-start' : 'center',
          justifyContent: 'center',
          paddingTop: setup?.top ?? 0,
        }}
      >
        <div
          ref={inner}
          style={{
            display: 'flex',
            justifyContent: 'center',
            width: setup?.width ?? 440,
            opacity: hidden ? 0 : 1,
            transform: `translateY(${shift ?? 0}px)`,
            // The same time and curve as the card's change of height, so top and bottom close in together.
            transition: [
              hidden ? `opacity ${FADE_MS}ms cubic-bezier(0.4, 0, 1, 1)` : null,
              shift !== null ? 'transform 420ms cubic-bezier(0.32, 0.72, 0, 1)' : null,
            ]
              .filter(Boolean)
              .join(', ') || 'none',
          }}
        >
          {part && setup && <part.Demo view="play" nonce={nonce} />}
        </div>
      </div>
    </div>
  );
}
