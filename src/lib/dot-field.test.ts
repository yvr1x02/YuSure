import { describe, expect, it } from "vitest";

import { brightnessAt, COLUMN, gapFor, heightAt, isLit, LIT_HEIGHT, NARROW_WIDTH, WAVE } from "./dot-field";

describe("dot field", () => {
  it("spaces the dots more on phones", () => {
    expect(gapFor(NARROW_WIDTH - 1)).toBeGreaterThan(gapFor(NARROW_WIDTH));
  });

  it("keeps the height between 0 and 1, even under a wave", () => {
    const waves = [{ x: 0, y: 0, at: 0 }, { x: 0, y: 0, at: 0 }];
    for (let x = 0; x < 2000; x += 37) for (let t = 0; t < 20000; t += 997) {
      const h = heightAt(x, x / 2, t, waves);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1);
    }
  });

  it("moves: the same dot changes height over time", () => {
    expect(heightAt(100, 100, 0, [])).not.toBe(heightAt(100, 100, 500, []));
  });

  it("raises the dots on a wave's front, and nothing once the wave is over", () => {
    const wave = { x: 0, y: 0, at: 1000 };
    const x = (2000 - wave.at) * WAVE.speed;
    expect(heightAt(x, 0, 2000, [wave])).toBeGreaterThanOrEqual(heightAt(x, 0, 2000, []));
    expect(heightAt(x, 0, wave.at + WAVE.life, [wave])).toBe(heightAt(x, 0, wave.at + WAVE.life, []));
    expect(heightAt(x, 0, wave.at - 1, [wave])).toBe(heightAt(x, 0, wave.at - 1, []));
  });

  it("lights only the crests", () => {
    expect(isLit(LIT_HEIGHT)).toBe(false);
    expect(isLit(1)).toBe(true);
    expect(isLit(0.5)).toBe(false);
  });

  it("keeps the dots dim under the text column and brightens them only in the margins", () => {
    const width = 1440;
    const edge = width / 2 + COLUMN.width / 2 + COLUMN.margin;
    expect(brightnessAt(width / 2, width)).toBe(0);
    expect(brightnessAt(edge, width)).toBe(0);
    expect(brightnessAt(edge + COLUMN.ramp / 2, width)).toBeCloseTo(0.5);
    expect(brightnessAt(width - 1, width)).toBe(1);
    expect(brightnessAt(0, width)).toBe(1);
  });

  it("keeps the whole field dim when the screen is no wider than the column", () => {
    for (let x = 0; x <= 700; x += 10) expect(brightnessAt(x, 700)).toBe(0);
  });
});
