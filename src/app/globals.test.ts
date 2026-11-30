import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// "A colour that fails WCAG 2.2 AA is not available" (docs/DESIGN.md): every pair the pages use, checked on the CSS itself.
const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

const raw = Object.fromEntries([...css.matchAll(/^\s*--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gim)].map((m) => [m[1], m[2]]));
const tokens = Object.fromEntries(
  [...css.matchAll(/^\s*--color-([a-z-]+):\s*var\(--([a-z0-9-]+)\);/gim)].map((m) => [m[1], raw[m[2]]]),
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.5; // 1.4.3, normal text
const UI = 3; // 1.4.11, borders of fields and the focus ring

// The dots of the background count as surfaces: text must pass on the brightest one too.
const surfaces = ["surface", "surface-raised", "dot", "dot-lit"];
const pairs: [string, string, number][] = [
  ...["ink", "ink-muted", "ink-subtle", "ink-accent", "status-ok", "status-warn", "status-bad", "status-unknown"].flatMap(
    (text) => surfaces.map((bg): [string, string, number] => [text, bg, TEXT]),
  ),
  ["on-accent", "fill-accent", TEXT],
  ["on-accent", "fill-accent-hover", TEXT],
  ...surfaces.map((bg): [string, string, number] => ["edge", bg, UI]),
  ...surfaces.map((bg): [string, string, number] => ["focus-ring", bg, UI]),
  ["fill-accent", "surface", UI],
];

describe("colour tokens", () => {
  it("reads every token from a raw value", () => {
    for (const [name, value] of Object.entries(tokens)) expect(value, name).toMatch(/^#[0-9a-f]{6}$/i);
    expect(Object.keys(tokens)).toEqual(expect.arrayContaining(pairs.flatMap(([a, b]) => [a, b])));
  });

  it.each(pairs)("%s on %s reaches %s:1", (text, background, minimum) => {
    expect(contrast(tokens[text], tokens[background])).toBeGreaterThanOrEqual(minimum);
  });

  it("computes WCAG contrast like the reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});
