'use client';

import { useEffect, useRef } from 'react';

const RAD = Math.PI / 180;
/** Where a knob rests between turns, in degrees from the line that points at the title. Below that line is positive. */
const STOPS = [27, 9, -10, -28];
/** The stops each knob visits by itself. The left and the right one are out of step. */
const ROUTE = [
  [2, 3, 1, 2, 0, 3, 1],
  [1, 0, 2, 3, 2, 0, 3],
];
/** How long a knob rests on a stop, in ms. */
const REST = 3200;
/** How far a knob turns to face the pointer, in degrees. */
const REACH = 33;
/** Degrees between two ticks of the scale, and between two cuts of the grip. */
const TICK = 1.4;
const GRIP = 0.9;
/** Rows of dots past the scale, on a wide page. Each row follows the one before it, a little late. */
const ROWS = 8;
const LAG = 105;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Two large knobs, one rising from each side of the home page's title. Each has the scale of ticks the Autonomy dial
 * has: the ticks below its mark are lit, and so are the rows of dots that fan out past them. A row follows the row
 * inside it a little late, so a turn of the knob travels outward as a wave. Left alone a knob turns from stop to stop;
 * with the pointer on the page both turn to face it.
 */
export function HeroBackdrop() {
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
    // The left knob. The right one is the same picture, mirrored.
    let knob = { x: 0, y: 0, ring: 0, body: 0, unit: 1, dim: 1, rows: ROWS };
    let plate: HTMLCanvasElement | null = null;
    const angle = still ? [STOPS[2], STOPS[1]] : [STOPS[0] + 16, STOPS[0] + 16];
    // Where each row of dots has got to, per knob.
    const wake = angle.map((start) => Array.from({ length: ROWS }, () => start));
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let last = 0;
    let dirty = true;
    const born = performance.now();

    /** Everything that never moves: the knob's body, its shadow and its sunk face. */
    const paintPlate = () => {
      const { x, y, ring, body, unit } = knob;
      const next = document.createElement('canvas');
      next.width = Math.max(1, Math.round((x + ring + 40 * unit) * ratio));
      next.height = canvas.height;
      const c = next.getContext('2d');
      // For a moment while the page lays out it can be shorter than the top bar, which leaves the knob no body.
      if (!c || body <= 0) return;
      c.scale(ratio, ratio);

      const face = c.createLinearGradient(0, y - body, 0, y + body);
      face.addColorStop(0, '#272727');
      face.addColorStop(0.5, '#1c1c1c');
      face.addColorStop(1, '#141414');
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = 46 * unit * ratio;
      c.shadowOffsetY = 20 * unit * ratio;
      c.fillStyle = face;
      c.beginPath();
      c.arc(x, y, body, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // The edge catches the light at the top and loses it on the way down.
      const edge = c.createLinearGradient(0, y - body, 0, y + body);
      edge.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      edge.addColorStop(0.45, 'rgba(255, 255, 255, 0.07)');
      edge.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
      c.strokeStyle = edge;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x, y, body - 0.5, 0, Math.PI * 2);
      c.stroke();

      // The sunk face: darker at the top, where the rim shades it.
      const well = body - 78 * unit;
      if (well > 0) {
        const sunk = c.createLinearGradient(0, y - well, 0, y + well);
        sunk.addColorStop(0, '#111111');
        sunk.addColorStop(1, '#1a1a1a');
        c.fillStyle = sunk;
        c.beginPath();
        c.arc(x, y, well, 0, Math.PI * 2);
        c.fill();
        const lip = c.createLinearGradient(0, y - well, 0, y + well);
        lip.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
        lip.addColorStop(0.55, 'rgba(255, 255, 255, 0.03)');
        lip.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
        c.strokeStyle = lip;
        c.beginPath();
        c.arc(x, y, well - 0.5, 0, Math.PI * 2);
        c.stroke();
      }
      plate = next;
    };

    const layout = () => {
      wide = box.clientWidth;
      tall = box.clientHeight;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(wide * ratio));
      canvas.height = Math.max(1, Math.round(tall * ratio));
      // 0 on a phone, 1 from a laptop up: the knobs come further in and stand out more as the page widens.
      const room = clamp((wide - 640) / 460, 0, 1);
      const ring = (tall - 64) * (0.54 + 0.1 * room);
      const unit = ring / 440;
      const reach = Math.min(wide * (0.09 + 0.075 * room), ring * 0.86);
      knob = {
        x: reach - ring,
        y: 64 + (tall - 64) * 0.47,
        ring,
        body: ring - 42 * unit,
        unit,
        dim: 0.6 + 0.4 * room,
        rows: Math.round(3 + (ROWS - 3) * room),
      };
      paintPlate();
      dirty = true;
    };

    const paintKnob = (turn: number, rows: number[]) => {
      const { x, y, ring, body, unit } = knob;
      if (plate) ctx.drawImage(plate, 0, 0, plate.width / ratio, tall);

      // The dots: on each ray one per row, fainter and smaller the further out, lit below where the row has got to.
      // No two touch, so the dots of one shade are filled as one path: a few fills a row, not one a dot.
      for (let row = 0; row < knob.rows; row += 1) {
        const far = row / ROWS;
        const at = ring + (14 + 15 * row) * unit;
        const size = (1.45 - 0.5 * far) * unit;
        const low = 0.1 * (1 - far);
        const high = 0.62 * (1 - far) ** 1.4;
        const dots = new Map<string, number[]>();
        for (let index = -62; index <= 62; index += 1) {
          const deg = index * TICK;
          const lit = clamp((deg - rows[row] + 0.9) / 1.6, 0, 1);
          const shade = `rgba(255, 255, 255, ${(low + (high - low) * lit).toFixed(3)})`;
          const same = dots.get(shade);
          if (same) same.push(deg);
          else dots.set(shade, [deg]);
        }
        for (const [shade, degs] of dots) {
          ctx.fillStyle = shade;
          ctx.beginPath();
          for (const deg of degs) {
            const cx = x + Math.cos(deg * RAD) * at;
            const cy = y + Math.sin(deg * RAD) * at;
            // Each circle starts where its arc does, or the path would join it to the one before.
            ctx.moveTo(cx + size, cy);
            ctx.arc(cx, cy, size, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      // The scale: every tick below the mark is lit, and the one the mark is passing is on its way. Ticks of one shade
      // are stroked as one path.
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.2, 1.7 * unit);
      const from = body + 20 * unit;
      const ticks = new Map<string, number[]>();
      for (let index = -62; index <= 62; index += 1) {
        const lit = clamp((index * TICK - turn + 0.9) / 1.6, 0, 1);
        const shade = `rgba(255, 255, 255, ${(0.12 + 0.72 * lit).toFixed(3)})`;
        const same = ticks.get(shade);
        if (same) same.push(index);
        else ticks.set(shade, [index]);
      }
      for (const [shade, indexes] of ticks) {
        ctx.strokeStyle = shade;
        ctx.beginPath();
        for (const index of indexes) {
          const deg = index * TICK;
          const to = from + (index % 10 === 0 ? 22 : 13) * unit;
          const cos = Math.cos(deg * RAD);
          const sin = Math.sin(deg * RAD);
          ctx.moveTo(x + cos * from, y + sin * from);
          ctx.lineTo(x + cos * to, y + sin * to);
        }
        ctx.stroke();
      }

      // The grip on the rim turns with the knob.
      ctx.lineCap = 'butt';
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      for (let deg = -90 + (((turn % GRIP) + GRIP) % GRIP); deg <= 90; deg += GRIP) {
        const cos = Math.cos(deg * RAD);
        const sin = Math.sin(deg * RAD);
        ctx.moveTo(x + cos * (body - 7 * unit), y + sin * (body - 7 * unit));
        ctx.lineTo(x + cos * (body - 17 * unit), y + sin * (body - 17 * unit));
      }
      ctx.stroke();

      // The one white mark.
      ctx.lineCap = 'round';
      ctx.lineWidth = 5 * unit;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(turn * RAD) * (body - 30 * unit), y + Math.sin(turn * RAD) * (body - 30 * unit));
      ctx.lineTo(x + Math.cos(turn * RAD) * (body - 58 * unit), y + Math.sin(turn * RAD) * (body - 58 * unit));
      ctx.stroke();
    };

    const draw = () => {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, wide, tall);
      // Shorter than the top bar, as in paintPlate: there is no knob to draw, and a dot of less than no size is an error.
      if (knob.body <= 0) return;
      ctx.globalAlpha = knob.dim;
      paintKnob(angle[0], wake[0]);
      ctx.translate(wide, 0);
      ctx.scale(-1, 1);
      paintKnob(angle[1], wake[1]);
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
          const x = side ? wide - pointer.x : pointer.x;
          goal = clamp(Math.atan2(pointer.y - knob.y, x - knob.x) / RAD, -REACH, REACH);
          ease = 90;
        } else {
          const route = ROUTE[side];
          goal = STOPS[route[Math.floor((now - born + side * REST * 0.5) / REST) % route.length]];
          ease = 260;
        }
        if (Math.abs(goal - angle[side]) > 0.01) {
          angle[side] += (goal - angle[side]) * (1 - Math.exp(-passed / ease));
          dirty = true;
        }
        let lead = angle[side];
        for (let row = 0; row < ROWS; row += 1) {
          if (Math.abs(lead - wake[side][row]) > 0.01) {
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
      pointer = inside ? { x: event.clientX - at.left, y: event.clientY - at.top } : null;
    };
    const onLeave = () => {
      pointer = null;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    // The knobs only turn while they are on screen.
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
