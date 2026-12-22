import { ORIGIN, TILE } from "./layout";

/*
 * A small pixel canvas: every pixel is decided here, so the server's picture and the browser's
 * replay are the same drawing. No DOM and no library.
 */

/** 0xRRGGBB. */
export type Color = number;
export type Palette = Record<string, Color>;
type Span = readonly [from: number, to: number];
/** The colour of a point of a surface, from its two world coordinates and its pixel; undefined leaves it clear. */
export type Paint = (u: number, v: number, px: number, py: number) => Color | undefined;

const CLEAR = -1;
export const INK: Color = 0x120d1c;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
/** 0–1, the ordered pattern that blends two colours by alternating their pixels. */
export const dither = (px: number, py: number) => BAYER[(py & 3) * 4 + (px & 3)];

/** 0–1, always the same for the same input: scattered details that never move between two renders. */
export function scatter(a: number, b = 0): number {
  let h = Math.imul(Math.floor(a) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.floor(b) + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

export class Pixels {
  readonly data: Int32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Int32Array(width * height).fill(CLEAR);
  }

  get(x: number, y: number): Color | undefined {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return undefined;
    const color = this.data[y * this.width + x];
    return color === CLEAR ? undefined : color;
  }

  set(x: number, y: number, color: Color | undefined) {
    const [px, py] = [Math.floor(x), Math.floor(y)];
    if (color !== undefined && px >= 0 && py >= 0 && px < this.width && py < this.height) this.data[py * this.width + px] = color;
  }

  rect(x: number, y: number, width: number, height: number, color: Color) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.set(x + i, y + j, color);
  }

  /** Draws rows of text, one character per pixel, through a palette; other characters stay clear. */
  art(x: number, y: number, rows: readonly string[], palette: Palette) {
    rows.forEach((row, j) => [...row].forEach((key, i) => this.set(x + i, y + j, palette[key])));
  }

  draw(sprite: Sprite, x = 0, y = 0) {
    const { width, height, data } = sprite.pixels;
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const color = data[j * width + i];
        if (color !== CLEAR) this.set(x + sprite.x + i, y + sprite.y + j, color);
      }
    }
  }

  /** A one pixel dark line around what is drawn. */
  outline(color: Color = INK): this {
    const edge: number[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== undefined) continue;
        const touches = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)].some((c) => c !== undefined);
        if (touches) edge.push(y * this.width + x);
      }
    }
    for (const at of edge) this.data[at] = color;
    return this;
  }

  /** Only the drawn part, with where it was. */
  trim(): Sprite {
    let [left, top, right, bottom] = [this.width, this.height, -1, -1];
    this.data.forEach((color, at) => {
      if (color === CLEAR) return;
      const [x, y] = [at % this.width, Math.floor(at / this.width)];
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    });
    const pixels = new Pixels(Math.max(0, right - left + 1), Math.max(0, bottom - top + 1));
    for (let y = 0; y < pixels.height; y++) {
      const row = (y + top) * this.width + left;
      pixels.data.set(this.data.subarray(row, row + pixels.width), y * pixels.width);
    }
    return { pixels, x: left, y: top };
  }

  /** For ImageData. */
  rgba(): Uint8ClampedArray<ArrayBuffer> {
    const out = new Uint8ClampedArray(this.data.length * 4);
    this.data.forEach((color, at) => {
      if (color !== CLEAR) out.set([color >> 16, (color >> 8) & 255, color & 255, 255], at * 4);
    });
    return out;
  }

  /*
   * The three visible faces of the isometric world. Each one goes over the pixels it can cover and
   * asks `paint` for the colour of the point of the surface behind each.
   */

  /** Horizontal, at height z: paint gets x and y. */
  floor(z: number, x: Span, y: Span, paint: Paint) {
    this.each([x[0] - y[1], x[1] - y[0]], [(x[0] + y[0]) * TILE.height - z, (x[1] + y[1]) * TILE.height - z], (across, down, px, py) => {
      const sum = (down + z) / TILE.height;
      const [wx, wy] = [(across + sum) / 2, (sum - across) / 2];
      if (wx >= x[0] && wx < x[1] && wy >= y[0] && wy < y[1]) this.set(px, py, paint(wx, wy, px, py));
    });
  }

  /** Vertical, facing down-right, at x: paint gets y and z. */
  wallX(x: number, y: Span, z: Span, paint: Paint) {
    this.each([x - y[1], x - y[0]], [(x + y[0]) * TILE.height - z[1], (x + y[1]) * TILE.height - z[0]], (across, down, px, py) => {
      const wy = x - across;
      const wz = (x + wy) * TILE.height - down;
      if (wy >= y[0] && wy < y[1] && wz >= z[0] && wz < z[1]) this.set(px, py, paint(wy, wz, px, py));
    });
  }

  /** Vertical, facing down-left, at y: paint gets x and z. */
  wallY(y: number, x: Span, z: Span, paint: Paint) {
    this.each([x[0] - y, x[1] - y], [(x[0] + y) * TILE.height - z[1], (x[1] + y) * TILE.height - z[0]], (across, down, px, py) => {
      const wx = y + across;
      const wz = (wx + y) * TILE.height - down;
      if (wx >= x[0] && wx < x[1] && wz >= z[0] && wz < z[1]) this.set(px, py, paint(wx, wz, px, py));
    });
  }

  /** Every pixel of a box, given in tiles across and pixels down from the origin. */
  private each(across: Span, down: Span, visit: (across: number, down: number, px: number, py: number) => void) {
    const columns = [Math.max(0, Math.floor(ORIGIN.x + across[0] * TILE.width) - 1), Math.min(this.width, Math.ceil(ORIGIN.x + across[1] * TILE.width) + 1)];
    const rows = [Math.max(0, Math.floor(ORIGIN.y + down[0]) - 1), Math.min(this.height, Math.ceil(ORIGIN.y + down[1]) + 1)];
    for (let py = rows[0]; py < rows[1]; py++) {
      for (let px = columns[0]; px < columns[1]; px++) visit((px + 0.5 - ORIGIN.x) / TILE.width, py + 0.5 - ORIGIN.y, px, py);
    }
  }
}

export type Sprite = { pixels: Pixels; x: number; y: number };
