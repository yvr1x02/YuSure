/**
 * The geometry of the background's dot field (docs/DESIGN.md, "Lo sfondo"): pure, so it can be
 * tested without a canvas. Decoration only: nothing here depends on how far a scan has got.
 */

// Distance between dots in CSS px: fewer dots on phones.
export const NARROW_WIDTH = 640;
const GAP = { wide: 16, narrow: 24 };

// A wave started by an event: speed in px per ms, width of its front in px, life in ms.
export const WAVE = { speed: 0.4, width: 90, life: 4500, strength: 0.6 };

// Crests above this height light up in the accent colour, as thin travelling lines.
export const LIT_HEIGHT = 0.92;

// The text column (max-w-page, 48rem) plus a margin: under it the dots keep the colours the
// contrast test measures; outside it they brighten over RAMP px.
export const COLUMN = { width: 768, margin: 24, ramp: 220 };

export type Wave = { x: number; y: number; at: number };

export function gapFor(width: number): number {
  return width < NARROW_WIDTH ? GAP.narrow : GAP.wide;
}

/**
 * 0–1 at (x, y) after `time` ms: bands that travel diagonally, bent by a slower swell, plus the
 * event waves still alive.
 */
export function heightAt(x: number, y: number, time: number, waves: readonly Wave[]): number {
  // Diagonal: across the page from top left, so the bands never line up with the dot columns.
  let h = 0.5 + 0.5 * Math.sin(x * 0.022 + y * 0.016 - time * 0.0014 + Math.sin(y * 0.03 - x * 0.012 + time * 0.0005));
  for (const wave of waves) {
    const age = time - wave.at;
    if (age < 0 || age >= WAVE.life) continue;
    const front = Math.hypot(x - wave.x, y - wave.y) - age * WAVE.speed;
    h += WAVE.strength * Math.exp(-(front * front) / (WAVE.width * WAVE.width)) * (1 - age / WAVE.life);
  }
  return Math.min(1, Math.max(0, h));
}

export function isLit(height: number): boolean {
  return height > LIT_HEIGHT;
}

/** 0 under the text column, rising to 1 in the side margins of a wide screen. */
export function brightnessAt(x: number, width: number): number {
  const half = Math.min(width, COLUMN.width) / 2 + COLUMN.margin;
  const outside = Math.abs(x - width / 2) - half;
  if (outside <= 0) return 0;
  return Math.min(1, outside / COLUMN.ramp);
}
