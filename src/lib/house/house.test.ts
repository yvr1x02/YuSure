import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { VISITOR_FAMILIES, type VisitorFamily } from "@/lib/checks/catalog";
import ansa from "@/lib/checks/pagespeed-fixtures/visitors-ansa.json";
import { visitorsOf } from "@/lib/checks/visitors";

import { settleVisitors } from "./guests";
import { HEIGHT, luggageOf, project, ROOMS, settle, under, walk, WALK_MS, WIDTH, ZOOM, zoomOn, type Figure, type Guest } from "./layout";
import { encodePng } from "./png";
import { Pixels } from "./pixels";
import { renderHouse } from "./render";

const guest = (family: VisitorFamily, arrival: number | null = 0, bytes: number | null = 0): Guest => ({ family, arrival, bytes });
const house = (figures: Figure[]) => ({ figures, leavers: [] });
const crowd = settleVisitors(visitorsOf(ansa.lighthouseResult.entities, ansa.lighthouseResult.audits)!);

describe("settle", () => {
  it("finds a place for all 16 services of a news site, each its own", () => {
    expect(crowd.figures).toHaveLength(16);
    expect(new Set(crowd.figures.map(({ path }) => String(path.at(-1)))).size).toBe(16);
  });

  it("lets them in one at a time, in the order of the list", () => {
    const starts = crowd.figures.map(({ start }) => start);
    for (const [i, start] of starts.entries()) if (i > 0) expect(start).toBeGreaterThan(starts[i - 1]);
    expect(crowd.duration).toBe(starts.at(-1)! + WALK_MS);
  });

  it("leaves out who has no place, keeping the numbers of the list", () => {
    const { figures } = settle([...Array.from({ length: 10 }, (_, i) => guest("supplier", i)), guest("unknown", 99)]);
    expect(figures).toHaveLength(7);
    expect(figures.at(-1)).toMatchObject({ index: 10, room: "hall" });
  });

  it("has no replay without guests or without every arrival time", () => {
    expect(settle([])).toEqual({ figures: [], leavers: [], duration: 0 });
    expect(settle([guest("social", 10), guest("social", null)]).duration).toBe(0);
  });

  it("everybody comes from the garden and ends inside the house", () => {
    for (const { path } of crowd.figures) {
      expect(path[0][1]).toBeGreaterThan(10);
      for (const coordinate of path.at(-1)!) expect(coordinate).toBeLessThan(10);
    }
  });
});

describe("who is new and who left (M10)", () => {
  it("marks the new ones and puts who left in the garden, outside the house", () => {
    const { figures, leavers } = settle([guest("supplier"), { ...guest("social"), isNew: true }], ["advertiser", "counter"]);
    expect(figures.map(({ isNew }) => isNew)).toEqual([false, true]);
    expect(leavers.map(({ family }) => family)).toEqual(["advertiser", "counter"]);
    for (const { spot } of leavers) expect(Math.max(...spot)).toBeGreaterThan(10.35);
  });

  it("has places for five, and draws both differently from before", () => {
    expect(settle([], Array.from({ length: 9 }, () => "unknown" as const)).leavers).toHaveLength(5);
    const pictures = [settle([guest("social")]), settle([{ ...guest("social"), isNew: true }]), settle([guest("social")], ["counter"])];
    expect(new Set(pictures.map((stay) => encodePng(renderHouse(stay)).toString("base64"))).size).toBe(3);
  });
});

describe("luggageOf", () => {
  it("grows with what the service downloaded", () => {
    expect([null, 0, 49_999, 50_000, 300_000, 1_000_000].map(luggageOf)).toEqual([0, 0, 0, 1, 2, 3]);
  });
});

describe("walk", () => {
  it("goes from one end to the other, never past them", () => {
    const { path } = crowd.figures[0];
    expect(walk(path, -1)).toMatchObject({ x: path[0][0], y: path[0][1] });
    const end = walk(path, 2);
    expect([end.x, end.y].map((n) => Number(n.toFixed(6)))).toEqual([...path.at(-1)!]);
  });
});

describe("zoomOn", () => {
  it("shows every guest of the room and stays inside the drawing", () => {
    for (const room of ROOMS) {
      const { x, y } = zoomOn(room);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + WIDTH / ZOOM).toBeLessThanOrEqual(WIDTH);
      expect(y + HEIGHT / ZOOM).toBeLessThanOrEqual(HEIGHT);
      for (const figure of crowd.figures.filter((f) => f.room === room)) {
        const [px, py] = project(...figure.path.at(-1)!);
        // Its feet and the top of its number.
        expect(px).toBeGreaterThan(x);
        expect(px).toBeLessThan(x + WIDTH / ZOOM);
        expect(py - 34).toBeGreaterThanOrEqual(y);
        expect(py).toBeLessThan(y + HEIGHT / ZOOM);
      }
    }
  });
});

describe("under", () => {
  it("finds the figure, else the room, else nothing", () => {
    const [figure] = crowd.figures;
    const [x, y] = project(...figure.path.at(-1)!);
    expect(under([figure], x, y - 8)).toEqual({ figure, room: "hall" });
    expect(under([], x, y)).toEqual({ room: "hall" });
    expect(under(crowd.figures, 2, 2)).toEqual({});
  });
});

describe("renderHouse", () => {
  const same = (a: Pixels, b: Pixels) => Buffer.from(a.data.buffer).equals(Buffer.from(b.data.buffer));

  it("draws the same picture every time, also after a replay", () => {
    const first = renderHouse(crowd);
    for (let time = 0; time < crowd.duration; time += 400) renderHouse(crowd, { time });
    expect(same(renderHouse(crowd), first)).toBe(true);
    // The end of the replay is the still picture.
    expect(same(renderHouse(crowd, { time: crowd.duration }), first)).toBe(true);
  });

  it("shows only who has arrived; with reduced motion, already in place", () => {
    const [figure] = settle([guest("counter", 0)]).figures;
    const empty = renderHouse(house([]));
    expect(same(renderHouse(house([{ ...figure, start: 100 }]), { time: 99 }), empty)).toBe(true);
    expect(same(renderHouse(house([figure]), { time: WALK_MS / 2 }), renderHouse(house([figure])))).toBe(false);
    expect(same(renderHouse(house([figure]), { time: WALK_MS / 2, still: true }), renderHouse(house([figure])))).toBe(true);
  });

  it("has a different drawing for every family, and marks the selected one", () => {
    const pictures = (Object.keys(VISITOR_FAMILIES) as VisitorFamily[]).map((family) => {
      const [figure] = settle([guest("unknown")]).figures;
      return encodePng(renderHouse(house([{ ...figure, family }]))).toString("base64");
    });
    expect(new Set(pictures).size).toBe(Object.keys(VISITOR_FAMILIES).length);
    expect(same(renderHouse(crowd, { selected: 3 }), renderHouse(crowd))).toBe(false);
  });
});

describe("encodePng", () => {
  const chunks = (png: Buffer) => {
    const found = new Map<string, Buffer>();
    for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) found.set(png.toString("latin1", at + 4, at + 8), png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    return found;
  };

  it("keeps every pixel, scaled and with its transparency", () => {
    const pixels = new Pixels(2, 1);
    pixels.set(1, 0, 0x102030);
    const parts = chunks(encodePng(pixels, 2));
    expect([parts.get("IHDR")!.readUInt32BE(0), parts.get("IHDR")!.readUInt32BE(4)]).toEqual([4, 2]);
    expect([...parts.get("PLTE")!]).toEqual([0, 0, 0, 0x10, 0x20, 0x30]);
    expect([...parts.get("tRNS")!]).toEqual([0, 255]);
    expect([...inflateSync(parts.get("IDAT")!)]).toEqual([0, 0, 0, 1, 1, 0, 0, 0, 1, 1]);
  });

  it("is a few kilobytes for the fullest house", () => {
    expect(encodePng(renderHouse(crowd)).length).toBeLessThan(20_000);
  });

  it("refuses more colours than a palette holds, instead of drawing wrong ones", () => {
    const pixels = new Pixels(300, 1);
    for (let x = 0; x < 300; x++) pixels.set(x, 0, x);
    expect(() => encodePng(pixels)).toThrow("Too many colours");
  });
});
