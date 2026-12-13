'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

/** The id of a tab, so the panel it shows can name it. */
export const tabId = (panel: string, id: string) => `${panel}-tab-${id.replace(/[^\w-]/g, '-')}`;

/**
 * A row of choices in a sunk track, with one raised pill under the choice that is on.
 * The pill slides to the next choice instead of jumping there.
 */
export function Segmented({
  label,
  items,
  value,
  onChange,
  tabs = false,
  panel,
  small = false,
  bleed = false,
}: {
  label: string;
  items: { id: string; label: string }[];
  value: string | undefined;
  onChange: (id: string) => void;
  /** Tabs switch a view under them. Without it the buttons are plain toggles. */
  tabs?: boolean;
  /** With tabs: the id of the panel they switch, which takes role="tabpanel" and aria-labelledby={tabId(panel, value)}. */
  panel?: string;
  small?: boolean;
  /** The row of a whole page: a track too long for a phone runs past the page's sides and scrolls, never squeezed. */
  bleed?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const runway = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  // The pill is put in place first and only moves with a transition after that.
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () => {
      const on = node.querySelector<HTMLElement>('[data-on="true"]');
      if (!on) return;
      const next = { left: on.offsetLeft, width: on.offsetWidth };
      setPill((now) => (now && now.left === next.left && now.width === next.width ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [value, items.length]);

  useEffect(() => setReady(true), []);

  // In a row that scrolls, the choice that is on comes to the middle, so its neighbours show. The page never moves.
  const placed = useRef(false);
  useEffect(() => {
    const first = !placed.current;
    placed.current = true;
    const box = runway.current;
    const on = track.current?.querySelector<HTMLElement>('[data-on="true"]');
    if (!box || !on || box.scrollWidth <= box.clientWidth) return;
    const [at, around] = [on.getBoundingClientRect(), box.getBoundingClientRect()];
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({
      left: box.scrollLeft + at.left - around.left - (around.width - at.width) / 2,
      behavior: first || calm ? 'auto' : 'smooth',
    });
  }, [value]);

  // Tabs move with the arrow keys, Home and End, and only the one that is on takes a Tab stop.
  const current = Math.max(
    items.findIndex((item) => item.id === value),
    0,
  );
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = items.length;
    const keys: Partial<Record<string, number>> = {
      ArrowRight: (current + 1) % count,
      ArrowLeft: (current - 1 + count) % count,
      Home: 0,
      End: count - 1,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(items[next].id);
    track.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  const row = (
    <div
      ref={track}
      role={tabs ? 'tablist' : 'group'}
      aria-label={label}
      onKeyDown={tabs ? move : undefined}
      data-ready={ready && pill !== null}
      className={`site-seg relative flex gap-1 p-1 ${small ? 'rounded-key' : 'rounded-panel'}`}
    >
      {pill && (
        <span
          aria-hidden
          className={`site-seg-pill ${small ? 'rounded-pill' : 'rounded-field'}`}
          style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
        />
      )}
      {items.map((item, index) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            {...(tabs
              ? {
                  role: 'tab',
                  'aria-selected': on,
                  tabIndex: index === current ? 0 : -1,
                  ...(panel && { id: tabId(panel, item.id), 'aria-controls': panel }),
                }
              : { 'aria-pressed': on })}
            data-on={on}
            onClick={() => onChange(item.id)}
            className={`site-seg-item relative z-[1] font-medium transition-colors ${
              small ? 'h-7 rounded-pill px-2.5 text-note' : 'h-8 rounded-field px-3.5 text-detail'
            } ${on ? 'text-ink' : 'text-soft hover:text-ink'}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );

  return bleed ? (
    <div ref={runway} className="site-seg-run">
      {row}
    </div>
  ) : (
    row
  );
}
