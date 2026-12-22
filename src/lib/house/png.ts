import { crc32, deflateSync } from "node:zlib";

import type { Pixels } from "./pixels";

/*
 * Pixel art as PNG with a palette: one byte per pixel, a few kilobytes for the whole house.
 * PNG specification, third edition: https://www.w3.org/TR/png-3/
 */

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_COLORS = 256;
const INDEXED = 3;

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** `scale`: how many pixels of the image each drawn pixel takes, per side. */
export function encodePng({ data, width, height }: Pixels, scale = 1): Buffer {
  const colors = [...new Set(data)];
  if (colors.length > MAX_COLORS) throw new Error(`Too many colours for a palette: ${colors.length}`);
  const indexOf = new Map(colors.map((color, index) => [color, index]));

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width * scale, 0);
  header.writeUInt32BE(height * scale, 4);
  header.set([8, INDEXED, 0, 0, 0], 8);

  // Each row starts with its filter, 0: none.
  const row = width * scale + 1;
  const rows = Buffer.alloc(row * height * scale);
  for (let y = 0; y < height; y++) {
    const start = y * scale * row;
    for (let x = 0; x < width; x++) rows.fill(indexOf.get(data[y * width + x])!, start + 1 + x * scale, start + 1 + (x + 1) * scale);
    for (let copy = 1; copy < scale; copy++) rows.copyWithin(start + copy * row, start, start + row);
  }

  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("PLTE", Buffer.from(colors.flatMap((color) => (color < 0 ? [0, 0, 0] : [color >> 16, (color >> 8) & 255, color & 255])))),
    // Transparency: only the pixels where nothing is drawn.
    chunk("tRNS", Buffer.from(colors.map((color) => (color < 0 ? 0 : 255)))),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export const toDataUri = (pixels: Pixels) => `data:image/png;base64,${encodePng(pixels).toString("base64")}`;
