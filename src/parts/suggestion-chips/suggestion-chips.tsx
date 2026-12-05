'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import './suggestion-chips.css';

/** Reduced motion: whatever this part moves from code jumps to its end, as in a still picture. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Suggestion {
  id: string;
  /** The few words on the chip: "Summarise this week". */
  label: string;
  /** What goes into the box, when it is more than the label says. */
  prompt?: string;
  /** A small mark before the words, drawn at 14px. */
  icon?: ReactNode;
}

export interface SuggestionChipsProps {
  items: Suggestion[];
  /** Called with the chip that was pressed. Put its prompt in the box. Do not send it for the person. */
  onPick: (item: Suggestion) => void;
  /** A few faint words over the chips: "Try asking". */
  title?: string;
  /** False folds the chips away: while there is text in the box, or while the agent works. */
  open?: boolean;
  /**
   * Where the prompt lands: the text field of your box. With it, a pressed chip drops into the box and melts into it,
   * and `onPick` is called once it has. Without it, `onPick` is called at once.
   * A chip that held the focus hands it on to the field.
   */
  into?: () => HTMLElement | null;
  /** What the chips are, for a screen reader. Wins over `words.label`. */
  label?: string;
  words?: Partial<typeof WORDS>;
  /** Draws the current state with no motion, for a picture or a docs page. */
  still?: boolean;
}

const WORDS = {
  label: 'Suggestions',
};

/** How long a pressed chip takes to drop onto the box's edge and melt into it, in ms. */
const MELT_MS = 240;
/** How long the prompt then takes to appear in the box, in ms. */
const SHOW_MS = 110;

let probe: CanvasRenderingContext2D | null = null;

// A colour written as oklch(), lab() or color() keeps that form when computed, so it is read back through a canvas pixel.
const fill = (element: Element) => {
  const css = getComputedStyle(element).backgroundColor;
  if (/^rgba?\(/.test(css)) return (css.match(/[\d.]+/g) ?? []).map(Number) as [number, number, number, number?];
  probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
    willReadFrequently: true,
  });
  if (!probe) return [0, 0, 0, 0] as [number, number, number, number?];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = 'transparent';
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a! / 255] as [number, number, number, number?];
};

/** The colour an element shows, with the see-through fills behind it mixed in. Two drops only join cleanly when both are solid. */
function shown(element: Element) {
  const layers: [number, number, number, number][] = [];
  for (let node: Element | null = element; node; node = node.parentElement) {
    const [r, g, b, a = 1] = fill(node);
    if (a > 0) layers.push([r, g, b, a]);
    if (a >= 1) break;
  }
  const [r, g, b] = layers.reduceRight<[number, number, number]>(
    (under, [red, green, blue, a]) => [
      red * a + under[0] * (1 - a),
      green * a + under[1] * (1 - a),
      blue * a + under[2] * (1 - a),
    ],
    [0, 0, 0],
  );
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

// Joins shapes that touch: blur them, sharpen the edge again, then draw the crisp shapes back on top. The same drops as the prompt box.
const goo = (id: string) =>
  `<svg class="sc-defs"><filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">` +
  '<feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />' +
  '<feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />' +
  '<feComposite in="SourceGraphic" in2="goo" operator="atop" /></filter></svg>';

export function SuggestionChips({
  items,
  onPick,
  title,
  open = true,
  into,
  label,
  words: ownWords,
  still = false,
}: SuggestionChipsProps) {
  const words = { ...WORDS, ...ownWords };
  const list = useRef<HTMLDivElement>(null);
  // The chips are one stop for the Tab key. The arrow keys move inside them.
  const [at, setAt] = useState(0);
  // On a narrow card the chips are one row that scrolls sideways. Whether there are more out of sight, at each end.
  const [more, setMore] = useState({ start: false, end: false });
  // The chip that is on its way into the box. Its place in the row stays, empty, while the others leave.
  const [flown, setFlown] = useState<string | null>(null);
  // What ends each drop still under way, for when the chips go away mid-drop.
  const flights = useRef<Set<() => void>>(new Set());
  const gooId = `sc-goo-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  useEffect(() => {
    const now = flights.current;
    return () => now.forEach((stop) => stop());
  }, []);

  /**
   * The pressed chip drops straight down onto the box and melts into it like a drop: a neck joins it to the box's
   * top edge, it hits the edge, flattens into it and takes the box's grey. Then the prompt appears in the box.
   * It falls in a layer of its own over the whole page, so the fold it leaves cannot cut it. In that layer a copy of
   * the top of the box, in the box's own grey, is what the chip flows into.
   */
  const pick = (item: Suggestion, chip: HTMLButtonElement) => {
    // One drop at a time: while it falls the other chips fade out, but a press still reaches them.
    if (flown !== null) return;
    const target = into?.();
    const calm = still || reducedMotion();
    // The chips fold away once the prompt is in the box, so a chip that held the focus hands it on to the box.
    const hadFocus = document.activeElement === chip;
    if (!target || calm || typeof chip.animate !== 'function') {
      onPick(item);
      if (target && hadFocus) target.focus({ preventScroll: true });
      return;
    }
    // The box is the first thing round the field with a fill of its own.
    let box: Element = target;
    for (let node: Element | null = target; node; node = node.parentElement) {
      if ((fill(node)[3] ?? 1) >= 1) {
        box = node;
        break;
      }
    }
    const from = chip.getBoundingClientRect();
    const edge = box.getBoundingClientRect();
    const look = getComputedStyle(box);
    // A hair inside the box's edge, so the box's own fine edge stays in sight.
    const inset = 2;
    const radius = Math.max(0, (parseFloat(look.borderTopLeftRadius) || 0) - inset);
    const top = {
      left: edge.left + inset,
      top: edge.top + inset,
      width: edge.width - inset * 2,
      bottom: edge.top + 28,
    };
    const room = {
      left: Math.min(from.left, top.left) - 24,
      top: Math.min(from.top, top.top) - 24,
      right: Math.max(from.right, top.left + top.width) + 24,
      bottom: Math.max(from.bottom, top.bottom) + 24,
    };

    const layer = document.createElement('div');
    layer.className = 'sc sc-fly';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = goo(gooId);
    const pool = document.createElement('div');
    pool.className = 'sc-pool';
    Object.assign(pool.style, {
      left: `${room.left}px`,
      top: `${room.top}px`,
      width: `${room.right - room.left}px`,
      height: `${room.bottom - room.top}px`,
      filter: `url(#${gooId})`,
    });
    const surface = document.createElement('div');
    surface.className = 'sc-surface';
    Object.assign(surface.style, {
      left: `${top.left - room.left}px`,
      top: `${top.top - room.top}px`,
      width: `${top.width}px`,
      height: `${top.bottom - top.top}px`,
      borderRadius: `${radius}px ${radius}px 0 0`,
      backgroundColor: shown(box),
      backgroundImage: look.backgroundImage,
      backgroundSize: `${edge.width}px ${edge.height}px`,
      backgroundPosition: `-${inset}px -${inset}px`,
    });
    const ghost = chip.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('tabindex');
    const face = document.createElement('span');
    face.className = 'sc-fly-words';
    face.append(...Array.from(ghost.childNodes));
    ghost.append(face);
    Object.assign(ghost.style, {
      left: `${from.left - room.left}px`,
      top: `${from.top - room.top}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
      backgroundColor: shown(chip),
    });
    pool.append(surface, ghost);
    layer.append(pool);
    document.body.append(layer);
    setFlown(item.id);

    // It falls, gathering speed, until it hits the box's border, then flattens into the border: a line 2px thick, a little
    // wider than the chip, right on the border's own line. Its grey is the border's grey, so it becomes part of the border.
    const touch = edge.top - from.bottom;
    const onBorder = edge.top - 0.5 - (from.top + from.height / 2);
    // The border is straight only between its rounded corners. A chip over a corner narrows as it falls, so it lands on
    // the straight part and never hangs past the curve. It moves sideways only when its own middle is over a corner.
    const straight = { left: edge.left + radius + inset + 2, right: edge.right - radius - inset - 2 };
    const middle = from.left + from.width / 2;
    const fit = (width: number) => {
      const centre = Math.min(Math.max(middle, straight.left + 12), straight.right - 12);
      const half = Math.max(0, Math.min(width / 2, centre - straight.left, straight.right - centre));
      return { x: centre - middle, wide: (half * 2) / from.width };
    };
    const hit = fit(from.width * 0.96);
    const flat = fit(from.width * 1.25);
    ghost.animate(
      [
        {
          transform: 'translate(0, 0) scale(1, 1)',
          borderRadius: getComputedStyle(chip).borderRadius,
          easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
        },
        {
          transform: `translate(${hit.x}px, ${touch}px) scale(${hit.wide}, 1.04)`,
          offset: 0.55,
          easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        },
        {
          transform: `translate(${flat.x}px, ${onBorder}px) scale(${flat.wide}, ${2 / from.height})`,
          borderRadius: '1px',
        },
      ],
      { duration: MELT_MS, fill: 'forwards' },
    );
    face.animate([{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }], {
      duration: MELT_MS,
      fill: 'forwards',
    });
    // On the border the line thins away into it.
    ghost.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], {
      duration: MELT_MS,
      fill: 'forwards',
    });
    // The field empties as the chip sets off and shows the prompt as soon as the chip has gone in.
    const total = MELT_MS + SHOW_MS;
    const blank = target.animate(
      [{ opacity: 1 }, { opacity: 0, offset: 100 / total }, { opacity: 0, offset: MELT_MS / total }, { opacity: 1 }],
      { duration: total },
    );

    const timers: number[] = [];
    const stop = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      blank.cancel();
      layer.remove();
      flights.current.delete(stop);
    };
    timers.push(
      window.setTimeout(() => {
        layer.remove();
        onPick(item);
        if (
          hadFocus &&
          (document.activeElement === chip ||
            document.activeElement === document.body ||
            document.activeElement === null)
        ) {
          target.focus({ preventScroll: true });
        }
      }, MELT_MS),
      // The row has folded away by now, so the chip's place can come back unseen.
      window.setTimeout(() => {
        stop();
        setFlown(null);
      }, total + 200),
    );
    flights.current.add(stop);
  };

  const read = useCallback(() => {
    const element = list.current;
    if (!element) return;
    const next = {
      start: element.scrollLeft > 1,
      end: element.scrollWidth - element.clientWidth - element.scrollLeft > 1,
    };
    setMore((old) => (old.start === next.start && old.end === next.end ? old : next));
  }, []);

  // Other chips of the same count change the row's width but not the list's own box, which is all the observer sees.
  const shape = items.map((item) => `${item.id}:${item.label}`).join('\n');
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    read();
    const watch = new ResizeObserver(read);
    watch.observe(element);
    return () => watch.disconnect();
  }, [read, shape]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = items.length - 1;
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? Math.min(last, at + 1)
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? Math.max(0, at - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setAt(next);
    list.current?.querySelectorAll<HTMLButtonElement>('.sc-chip')[next]?.focus();
  };

  return (
    <div className="sc" data-still={still}>
      <div className="sc-fold" data-open={open}>
        <div className="sc-fold-in" inert={!open}>
          <div className="sc-room" data-leaving={flown !== null}>
            {title && <div className="sc-title">{title}</div>}
            <div
              ref={list}
              className="sc-list"
              role="group"
              aria-label={label ?? words.label}
              data-start={more.start}
              data-end={more.end}
              onScroll={read}
              onKeyDown={onKeyDown}
            >
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="sc-chip"
                  tabIndex={index === Math.min(at, items.length - 1) ? 0 : -1}
                  style={{ '--sc-i': index } as CSSProperties}
                  data-flown={flown === item.id}
                  onFocus={() => setAt(index)}
                  onClick={(event) => pick(item, event.currentTarget)}
                >
                  {item.icon && (
                    <span className="sc-icon" aria-hidden>
                      {item.icon}
                    </span>
                  )}
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
