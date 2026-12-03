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
  fill = false,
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
  /** On a phone the track takes the full width and the choices share it evenly. */
  fill?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  // Six choices only fit the width of a phone with less air round each.
  const tight = fill && items.length > 5;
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

  return (
    <div
      ref={track}
      role={tabs ? 'tablist' : 'group'}
      aria-label={label}
      onKeyDown={tabs ? move : undefined}
      data-ready={ready && pill !== null}
      className={`site-seg relative flex ${tight ? 'gap-0.5 sm:gap-1' : 'gap-1'} p-1 ${small ? 'rounded-[12px]' : 'rounded-[14px]'} ${fill ? 'w-full sm:w-auto' : ''}`}
    >
      {pill && (
        <span
          aria-hidden
          className={`site-seg-pill ${small ? 'rounded-[8px]' : 'rounded-[10px]'}`}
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
              small
                ? 'h-7 rounded-[8px] px-2.5 text-[12.5px]'
                : `h-8 rounded-[10px] text-[13px] ${tight ? 'px-1 sm:px-3.5' : fill ? 'px-2 sm:px-3.5' : 'px-3.5'}`
            } ${fill ? 'flex-1 sm:flex-none' : ''} ${on ? 'text-ink' : 'text-soft hover:text-ink'}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
