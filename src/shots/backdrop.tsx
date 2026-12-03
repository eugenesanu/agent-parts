'use client';

import { useEffect, useRef } from 'react';

export type BackdropKind = 'dots' | 'lines' | 'none';

/** A wave over the page, as [x step, y step, sway, phase]. */
/** How far each wave sways and back over one loop, in radians. It returns to where it began, so the loop is seamless. */
const DRIFT = 0.3;

const WAVES: [number, number, number, number][] = [
  [0.0062, 0.0021, 1, 0.4],
  [-0.0033, 0.0058, -1, 1.9],
  [0.0041, -0.0047, 1, 3.1],
  [0.0094, 0.0072, -1, 5.2],
  [-0.0108, 0.0031, 1, 2.6],
];

/** The field the pattern draws, 0 to 1. `turn` runs 0 to 1 over one loop. */
function field(x: number, y: number, turn: number, scale = 1) {
  let sum = 0;
  let weight = 0;
  for (let i = 0; i < WAVES.length; i++) {
    const [kx, ky, w, p] = WAVES[i];
    const a = 1 / (1 + i * 0.35);
    sum += a * Math.sin(scale * (kx * x + ky * y) + w * DRIFT * Math.sin(turn * Math.PI * 2 + p * 1.7) + p);
    weight += a;
  }
  return sum / weight / 2 + 0.5;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of the pattern shows at a point: none behind the card, most at the sides, easing off at the corners. */
function reach(x: number, y: number, w: number, h: number) {
  const dx = (x - w / 2) / (w / 2);
  const dy = (y - h / 2) / (h / 2);
  const d = Math.hypot(dx * 1.05, dy * 0.82);
  return smooth(0.38, 0.92, d) * (1 - 0.55 * smooth(1.05, 1.5, d));
}

function drawDots(ctx: CanvasRenderingContext2D, w: number, h: number, turn: number) {
  const gap = 13;
  const cols = Math.ceil(w / gap) + 1;
  const rows = Math.ceil(h / gap) + 1;
  const ox = (w - (cols - 1) * gap) / 2;
  const oy = (h - (rows - 1) * gap) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ox + c * gap;
      const y = oy + r * gap;
      const m = reach(x, y, w, h);
      if (m < 0.01) continue;
      // The crests of the field read as soft bands of larger, brighter dots sweeping across the grid.
      const lit = smooth(0.5, 0.95, field(x, y, turn, 1.9));
      const radius = 0.5 + 1.7 * lit;
      ctx.globalAlpha = Math.min(1, m * (0.05 + 0.32 * lit));
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Contour lines of the field: marching squares over a fine grid. */
function drawLines(ctx: CanvasRenderingContext2D, w: number, h: number, turn: number) {
  const step = 6;
  const cols = Math.ceil(w / step) + 1;
  const rows = Math.ceil(h / step) + 1;
  const values = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) values[r * cols + c] = field(c * step, r * step, turn, 1.7);
  const levels = 16;
  ctx.lineWidth = 1;
  for (let l = 1; l < levels; l++) {
    const iso = l / levels;
    ctx.beginPath();
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = values[r * cols + c];
        const b = values[r * cols + c + 1];
        const d = values[(r + 1) * cols + c];
        const e = values[(r + 1) * cols + c + 1];
        const x = c * step;
        const y = r * step;
        const points: [number, number][] = [];
        if (a < iso !== b < iso) points.push([x + ((iso - a) / (b - a)) * step, y]);
        if (b < iso !== e < iso) points.push([x + step, y + ((iso - b) / (e - b)) * step]);
        if (d < iso !== e < iso) points.push([x + ((iso - d) / (e - d)) * step, y + step]);
        if (a < iso !== d < iso) points.push([x, y + ((iso - a) / (d - a)) * step]);
        if (points.length >= 2) {
          ctx.moveTo(points[0][0], points[0][1]);
          ctx.lineTo(points[1][0], points[1][1]);
        }
        if (points.length === 4) {
          ctx.moveTo(points[2][0], points[2][1]);
          ctx.lineTo(points[3][0], points[3][1]);
        }
      }
    }
    ctx.globalAlpha = l % 4 === 0 ? 0.075 : 0.04;
    ctx.stroke();
  }
  // The fade is drawn over the lines, so each line keeps one stroke.
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(0.3, 'rgba(0,0,0,0)');
  mask.addColorStop(0.62, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * A faded pattern behind a shot. It moves through one whole loop in `loopMs`, starting again from where
 * window.__shotStart() last set the clock, so the last frame of a recording meets the first.
 */
export function Backdrop({ kind, loopMs }: { kind: BackdropKind; loopMs: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const node = canvas.current;
    if (!node || kind === 'none') return;
    const ctx = node.getContext('2d');
    if (!ctx) return;
    let start = performance.now();
    const shot = window as unknown as { __shotStart?: () => void };
    shot.__shotStart = () => {
      start = performance.now();
    };
    let frame = 0;
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (node.width !== Math.round(w * ratio) || node.height !== Math.round(h * ratio)) {
        node.width = Math.round(w * ratio);
        node.height = Math.round(h * ratio);
      }
      const turn = (((performance.now() - start) % loopMs) + loopMs) % loopMs / loopMs;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      if (kind === 'dots') drawDots(ctx, w, h, turn);
      else drawLines(ctx, w, h, turn);
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [kind, loopMs]);

  return <canvas ref={canvas} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}
