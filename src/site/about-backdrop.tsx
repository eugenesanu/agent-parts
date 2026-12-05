'use client';

import { useEffect, useRef } from 'react';

/** Where a cap rests between moves, as a share of its travel from the top. */
const STOPS = [0.2, 0.4, 0.6, 0.8];
/** The stops each cap visits by itself. The left and the right one are out of step. */
const ROUTE = [
  [2, 0, 3, 1, 2, 0, 3],
  [1, 3, 0, 2, 3, 1, 0],
];
/** How long a cap rests on a stop, in ms. */
const REST = 3200;
/** Pixels between two ticks of the scale. */
const STEP = 10;
/** Rows of dots past the scale, on a wide page. Each row follows the one before it, a little late. */
const ROWS = 8;
const LAG = 105;
/** The page's text column, which the dots stay clear of. */
const COLUMN = 640;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * The About page's backdrop: the home page's knobs, laid flat. A fader stands at each side of the page with the same
 * scale of ticks: the ticks below its cap are lit, and so are the rows of dots that run in toward the text. A row
 * follows the row beside it a little late, so a move of the cap travels inward as a wave. Left alone a cap moves from
 * stop to stop; with the pointer on the page both caps follow it up and down.
 */
export function AboutBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !box || !ctx) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let wide = 0;
    let tall = 0;
    let ratio = 1;
    // The left fader. The right one is the same picture, mirrored. `edge` is where its body ends, from the page's edge.
    let fader = {
      edge: 0,
      unit: 1,
      dim: 1,
      rows: ROWS,
      top: 0,
      bottom: 0,
      slot: 0,
    };
    let plate: HTMLCanvasElement | null = null;
    const level = still ? [STOPS[2], STOPS[1]] : [STOPS[3] + 0.12, STOPS[3] + 0.12];
    // Where each row of dots has got to, per fader.
    const wake = level.map((start) => Array.from({ length: ROWS }, () => start));
    let pointer: number | null = null;
    let frame = 0;
    let last = 0;
    let dirty = true;
    const born = performance.now();

    /** The span the cap's middle travels. */
    const travel = () => {
      const { top, bottom, unit } = fader;
      return {
        from: top + 46 * unit,
        length: Math.max(1, bottom - top - 92 * unit),
      };
    };

    /** Everything that never moves: the body, its shadow and the slot the cap runs in. */
    const paintPlate = () => {
      const { edge, top, bottom, unit, slot } = fader;
      const next = document.createElement('canvas');
      next.width = Math.max(1, Math.round((edge + 60 * unit) * ratio));
      next.height = canvas.height;
      const c = next.getContext('2d');
      plate = next;
      if (!c || edge <= 0) return;
      c.scale(ratio, ratio);

      const face = c.createLinearGradient(0, top, 0, bottom);
      face.addColorStop(0, '#272727');
      face.addColorStop(0.5, '#1c1c1c');
      face.addColorStop(1, '#141414');
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = 46 * unit * ratio;
      c.shadowOffsetY = 20 * unit * ratio;
      c.fillStyle = face;
      c.beginPath();
      c.roundRect(-40, top, edge + 40, bottom - top, 28 * unit);
      c.fill();
      c.restore();

      // The edge catches the light at the top and loses it on the way down.
      const rim = c.createLinearGradient(0, top, 0, bottom);
      rim.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      rim.addColorStop(0.45, 'rgba(255, 255, 255, 0.07)');
      rim.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
      c.strokeStyle = rim;
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(-40.5, top + 0.5, edge + 40, bottom - top - 1, 28 * unit);
      c.stroke();

      // The slot: darker at the top, where its lip shades it.
      const width = 10 * unit;
      const from = top + 26 * unit;
      const to = bottom - 26 * unit;
      const sunk = c.createLinearGradient(0, from, 0, to);
      sunk.addColorStop(0, '#0c0c0c');
      sunk.addColorStop(1, '#151515');
      c.fillStyle = sunk;
      c.beginPath();
      c.roundRect(slot - width / 2, from, width, to - from, width / 2);
      c.fill();
      const lip = c.createLinearGradient(slot - width / 2, 0, slot + width / 2, 0);
      lip.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
      lip.addColorStop(1, 'rgba(255, 255, 255, 0.07)');
      c.strokeStyle = lip;
      c.beginPath();
      c.roundRect(slot - width / 2 + 0.5, from + 0.5, width - 1, to - from - 1, width / 2);
      c.stroke();
    };

    const layout = () => {
      wide = box.clientWidth;
      tall = box.clientHeight;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(wide * ratio));
      canvas.height = Math.max(1, Math.round(tall * ratio));
      // 0 on a phone, 1 from a laptop up: the faders come further in and stand out more as the page widens.
      const room = clamp((wide - 640) / 460, 0, 1);
      const unit = 0.8 + 0.2 * room;
      const gutter = Math.max(0, (wide - COLUMN) / 2);
      // On a phone the body sits past the edge and only the scale shows.
      const edge = clamp(gutter * 0.38, 0, 170) - 18 * (1 - room);
      const ring = edge + 42 * unit;
      fader = {
        edge,
        unit,
        dim: 0.6 + 0.4 * room,
        rows: clamp(Math.floor((gutter - 24 - ring - 14 * unit) / (15 * unit)) + 1, 0, ROWS),
        top: 64 + 20 * unit,
        bottom: tall - 20 * unit,
        slot: edge - 36 * unit,
      };
      paintPlate();
      dirty = true;
    };

    const paintFader = (at: number, rows: number[]) => {
      const { edge, unit, slot, top, bottom } = fader;
      const { from, length } = travel();
      const cap = from + at * length;
      if (plate) ctx.drawImage(plate, 0, 0, plate.width / ratio, tall);

      const step = STEP * unit;
      const first = top + 26 * unit;
      const count = Math.floor((bottom - 26 * unit - first) / step);
      const lit = (y: number, mark: number) => clamp((y - mark + 0.6 * step) / (1.1 * step), 0, 1);

      // The dots: on each line one per row, fainter and smaller the further in, lit below where the row has got to.
      // No two touch, so the dots of one shade are filled as one path: a few fills a row, not one a dot.
      const ring = edge + 42 * unit;
      for (let row = 0; row < fader.rows; row += 1) {
        const far = row / ROWS;
        const x = ring + (14 + 15 * row) * unit;
        const size = (1.45 - 0.5 * far) * unit;
        const low = 0.1 * (1 - far);
        const high = 0.62 * (1 - far) ** 1.4;
        const mark = from + rows[row] * length;
        const dots = new Map<string, number[]>();
        for (let index = 0; index <= count; index += 1) {
          const y = first + index * step;
          const shade = `rgba(255, 255, 255, ${(low + (high - low) * lit(y, mark)).toFixed(3)})`;
          const same = dots.get(shade);
          if (same) same.push(y);
          else dots.set(shade, [y]);
        }
        for (const [shade, ys] of dots) {
          ctx.fillStyle = shade;
          ctx.beginPath();
          for (const y of ys) {
            // Each circle starts where its arc does, or the path would join it to the one before.
            ctx.moveTo(x + size, y);
            ctx.arc(x, y, size, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      // The scale: every tick below the cap is lit, and the one the cap is passing is on its way. Ticks of one shade
      // are stroked as one path.
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.2, 1.7 * unit);
      const ticks = new Map<string, number[]>();
      for (let index = 0; index <= count; index += 1) {
        const shade = `rgba(255, 255, 255, ${(0.12 + 0.72 * lit(first + index * step, cap)).toFixed(3)})`;
        const same = ticks.get(shade);
        if (same) same.push(index);
        else ticks.set(shade, [index]);
      }
      for (const [shade, indexes] of ticks) {
        ctx.strokeStyle = shade;
        ctx.beginPath();
        for (const index of indexes) {
          const y = first + index * step;
          ctx.moveTo(edge + 20 * unit, y);
          ctx.lineTo(edge + (index % 10 === 0 ? 42 : 33) * unit, y);
        }
        ctx.stroke();
      }

      // The cap, raised over its slot, with grip lines and the one white mark across it.
      const capWide = 56 * unit;
      const capTall = 30 * unit;
      const face = ctx.createLinearGradient(0, cap - capTall / 2, 0, cap + capTall / 2);
      face.addColorStop(0, '#2c2c2c');
      face.addColorStop(1, '#181818');
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 16 * unit * ratio;
      ctx.shadowOffsetY = 6 * unit * ratio;
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.roundRect(slot - capWide / 2, cap - capTall / 2, capWide, capTall, 8 * unit);
      ctx.fill();
      ctx.restore();
      const rim = ctx.createLinearGradient(0, cap - capTall / 2, 0, cap + capTall / 2);
      rim.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
      rim.addColorStop(1, 'rgba(255, 255, 255, 0.03)');
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(slot - capWide / 2 + 0.5, cap - capTall / 2 + 0.5, capWide - 1, capTall - 1, 8 * unit);
      ctx.stroke();

      ctx.lineCap = 'butt';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      for (const offset of [-10, -6, 6, 10]) {
        ctx.moveTo(slot - 16 * unit, cap + offset * unit);
        ctx.lineTo(slot + 16 * unit, cap + offset * unit);
      }
      ctx.stroke();

      ctx.lineCap = 'round';
      ctx.lineWidth = 3 * unit;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.moveTo(slot - 16 * unit, cap);
      ctx.lineTo(slot + 16 * unit, cap);
      ctx.stroke();
    };

    const draw = () => {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, wide, tall);
      ctx.globalAlpha = fader.dim;
      paintFader(level[0], wake[0]);
      ctx.translate(wide, 0);
      ctx.scale(-1, 1);
      paintFader(level[1], wake[1]);
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const passed = Math.min(64, now - (last || now));
      last = now;
      for (const side of [0, 1]) {
        let goal: number;
        let ease: number;
        if (pointer) {
          const { from, length } = travel();
          goal = clamp((pointer - from) / length, 0, 1);
          ease = 90;
        } else {
          const route = ROUTE[side];
          goal = STOPS[route[Math.floor((now - born + side * REST * 0.5) / REST) % route.length]];
          ease = 260;
        }
        if (Math.abs(goal - level[side]) > 0.0005) {
          level[side] += (goal - level[side]) * (1 - Math.exp(-passed / ease));
          dirty = true;
        }
        let lead = level[side];
        for (let row = 0; row < ROWS; row += 1) {
          if (Math.abs(lead - wake[side][row]) > 0.0005) {
            wake[side][row] += (lead - wake[side][row]) * (1 - Math.exp(-passed / LAG));
            dirty = true;
          }
          lead = wake[side][row];
        }
      }
      if (!dirty) return;
      dirty = false;
      draw();
    };

    layout();
    draw();

    const sizes = new ResizeObserver(() => {
      layout();
      draw();
    });
    sizes.observe(box);
    if (still) return () => sizes.disconnect();

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const at = canvas.getBoundingClientRect();
      const inside = event.clientY >= at.top && event.clientY <= at.bottom;
      pointer = inside ? event.clientY - at.top : null;
    };
    const onLeave = () => {
      pointer = null;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    // The caps only move while they are on screen.
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      } else if (!entry.isIntersecting && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    watch.observe(canvas);
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      watch.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <canvas ref={ref} aria-hidden className="hero-backdrop pointer-events-none absolute inset-0 -z-10 h-full w-full" />
  );
}
