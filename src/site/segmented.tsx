'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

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
  small = false,
  fill = false,
}: {
  label: string;
  items: { id: string; label: string }[];
  value: string | undefined;
  onChange: (id: string) => void;
  /** Tabs switch a view under them. Without it the buttons are plain toggles. */
  tabs?: boolean;
  small?: boolean;
  /** On a phone the track takes the full width and the choices share it evenly. */
  fill?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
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

  return (
    <div
      ref={track}
      role={tabs ? 'tablist' : 'group'}
      aria-label={label}
      data-ready={ready && pill !== null}
      className={`site-seg relative flex gap-1 p-1 ${small ? 'rounded-[12px]' : 'rounded-[14px]'} ${fill ? 'w-full sm:w-auto' : ''}`}
    >
      {pill && (
        <span
          aria-hidden
          className={`site-seg-pill ${small ? 'rounded-[8px]' : 'rounded-[10px]'}`}
          style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
        />
      )}
      {items.map((item) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            {...(tabs ? { role: 'tab', 'aria-selected': on } : { 'aria-pressed': on })}
            data-on={on}
            onClick={() => onChange(item.id)}
            className={`site-seg-item relative z-[1] font-medium transition-colors ${
              small ? 'h-7 rounded-[8px] px-2.5 text-[12.5px]' : `h-8 rounded-[10px] text-[13px] ${fill ? 'px-2 sm:px-3.5' : 'px-3.5'}`
            } ${fill ? 'flex-1 sm:flex-none' : ''} ${on ? 'text-ink' : 'text-soft hover:text-ink'}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
