/**
 * Tender's backdrop: a colonnade stored as pre-dithered dot grids (one PNG pixel per dot, four
 * brightness levels). The grid is cover-fitted to the screen and every dot is drawn as a circle,
 * so it stays sharp at any size and pixel density.
 */
import { BASE_PATH } from './config';

export interface DotGrid {
  src: string;
  w: number;
  h: number;
}

export const GRIDS: { wide: DotGrid[]; tall: DotGrid[] } = {
  wide: [
    { src: `${BASE_PATH}/backdrop/wide.png`, w: 384, h: 216 },
    { src: `${BASE_PATH}/backdrop/wide-lg.png`, w: 560, h: 315 },
  ],
  tall: [
    { src: `${BASE_PATH}/backdrop/tall.png`, w: 104, h: 225 },
    { src: `${BASE_PATH}/backdrop/tall-lg.png`, w: 192, h: 416 },
  ],
};

/** Distance between dots we aim for, in CSS pixels. */
const TARGET_PITCH = 4.2;
const LEVEL_ALPHA = [0, 0.4, 0.66, 0.92];
const DOT_RADIUS = 0.22;

export function pickGrid(width: number, height: number, grids = GRIDS) {
  const tall = width / height < 0.85;
  const options = tall ? grids.tall : grids.wide;
  let grid = options[0];
  let scale = Math.max(width / grid.w, height / grid.h);
  for (const g of options) {
    const s = Math.max(width / g.w, height / g.h);
    if (Math.abs(Math.log(s / TARGET_PITCH)) < Math.abs(Math.log(scale / TARGET_PITCH))) {
      grid = g;
      scale = s;
    }
  }
  return { grid, scale, tall };
}

async function decode(blob: Blob): Promise<CanvasImageSource & { close?: () => void }> {
  try {
    return await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  } catch {
    // older Safari: fall back to an <img>
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function loadLevels(grid: DotGrid): Promise<Uint8Array> {
  const res = await fetch(grid.src);
  if (!res.ok) throw new Error(`backdrop ${res.status}`);
  const image = await decode(await res.blob());
  const canvas = document.createElement('canvas');
  canvas.width = grid.w;
  canvas.height = grid.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('backdrop: no 2d context');
  ctx.drawImage(image, 0, 0);
  image.close?.();
  const px = ctx.getImageData(0, 0, grid.w, grid.h).data;
  const levels = new Uint8Array(grid.w * grid.h);
  for (let i = 0; i < levels.length; i++) {
    const v = px[i * 4];
    levels[i] = v > 212 ? 3 : v > 127 ? 2 : v > 42 ? 1 : 0;
  }
  return levels;
}

export function drawDots(
  ctx: CanvasRenderingContext2D,
  levels: Uint8Array,
  grid: DotGrid,
  scale: number,
  width: number,
  height: number,
  tall: boolean,
  color: string,
) {
  // Wide grids keep the capitals in view on very wide screens; tall grids hang from the top.
  const ox = (width - grid.w * scale) * 0.5;
  const oy = (height - grid.h * scale) * (tall ? 0 : 0.15);
  const r = scale * DOT_RADIUS;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = color;
  for (let level = 1; level <= 3; level++) {
    ctx.beginPath();
    for (let y = 0; y < grid.h; y++) {
      const cy = oy + (y + 0.5) * scale;
      if (cy < -r || cy > height + r) continue;
      for (let x = 0; x < grid.w; x++) {
        if (levels[y * grid.w + x] !== level) continue;
        const cx = ox + (x + 0.5) * scale;
        if (cx < -r || cx > width + r) continue;
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      }
    }
    ctx.globalAlpha = LEVEL_ALPHA[level];
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draws into a canvas and redraws when it changes size. Returns a cleanup function. */
export function mountBackdrop(canvas: HTMLCanvasElement, grids = GRIDS): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const cache = new Map<string, Promise<Uint8Array>>();
  let drawnKey = '';
  let frame = 0;
  let alive = true;

  const render = async () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { grid, scale, tall } = pickGrid(width, height, grids);
    const key = `${grid.src} ${width}x${height} ${dpr}`;
    if (key === drawnKey) return;
    let pending = cache.get(grid.src);
    if (!pending) {
      pending = loadLevels(grid);
      cache.set(grid.src, pending);
    }
    const levels = await pending.catch(() => null);
    if (!alive || !levels) return;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawDots(ctx, levels, grid, scale, width, height, tall, getComputedStyle(canvas).color);
    drawnKey = key;
    canvas.dataset.ready = '';
  };

  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => void render());
  };
  const observer = new ResizeObserver(schedule);
  observer.observe(canvas);
  schedule();

  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}
