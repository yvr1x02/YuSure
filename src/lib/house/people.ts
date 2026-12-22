import type { VisitorFamily } from "@/lib/checks/catalog";

import type { Luggage } from "./layout";
import { Pixels, type Color, type Palette, type Sprite } from "./pixels";

/*
 * The visitors: one body for all, with the clothes, the hat and the object of each family. Drawn
 * by hand as rows of characters, one per pixel (docs/DESIGN.md, "La casa").
 * h hair, s skin, e eyes, b cheeks, c clothes, p trousers; capitals are the shaded side.
 */

const BODY = [
  "....hhhh....",
  "..hhhhhhhh..",
  ".hhhhhhhhhH.",
  ".hhhsssshHH.",
  ".hsssssssSH.",
  ".hsessssesH.",
  "..sessssesS.",
  "..sbssssbSS.",
  "...ssssSSS..",
  "..ccccccCC..",
  ".cccccccCCC.",
  ".cccccccCCC.",
  ".scccccccCS.",
  "..ccccccCC..",
];

/** Standing, then the two steps. */
const LEGS = [
  ["..pppppPPP..", "..ppp..PPP..", "..ppp..PPP..", "..bbb..bbb.."],
  ["..pppppPPP..", "..ppp..PPP..", "..bbb..PPP..", ".......bbb.."],
  ["..pppppPPP..", "..ppp..PPP..", "..ppp..bbb..", "..bbb......."],
];

const CLOTHES: Record<VisitorFamily, Palette> = {
  supplier: { c: 0xb5774f, C: 0x8b5548, p: 0x5b4a6a, P: 0x453751, h: 0x5c3638, H: 0x44293a },
  handyman: { c: 0x4f7fb0, C: 0x365f8f, p: 0x365f8f, P: 0x28476f, h: 0x3a2230, H: 0x2b1c2b },
  counter: { c: 0x4f9a86, C: 0x357566, p: 0x44405c, P: 0x322e47, h: 0xc08656, H: 0x966047 },
  entertainer: { c: 0xd95f7a, C: 0xa8425f, p: 0x2d2f5c, P: 0x212247, h: 0xe8b86a, H: 0xc48d4a },
  social: { c: 0x6a7fe0, C: 0x4c5cb8, p: 0xd8d2c4, P: 0xa8a0a4, h: 0xe08ab0, H: 0xb8628c },
  advertiser: { c: 0xf0a04a, C: 0xc4742f, p: 0x4d2f36, P: 0x3a2230, h: 0x2f1d2b, H: 0x201420 },
  doorkeeper: { c: 0xa33b4a, C: 0x782a3c, p: 0x2b2840, P: 0x201c33, h: 0x8f7f94, H: 0x6b5c72 },
  unknown: { c: 0xb3adc4, C: 0x8a8499, p: 0x6a647a, P: 0x524d62, h: 0x3d3a4e, H: 0x2b2838 },
};

type Part = { x: number; y: number; rows: string[]; palette: Palette };

const HATS: Partial<Record<VisitorFamily, Part>> = {
  supplier: {
    x: 0,
    y: -1,
    rows: [
      "...rrrrrr...",
      "..rrrrrrrr..",
      "..rrrrrrrRR.",
      "..RRRRRRRRRR",
    ],
    palette: { r: 0xc4683f, R: 0x964a33 },
  },
  handyman: {
    x: 0,
    y: -2,
    rows: [
      "....yyyy....",
      "..yyyYyyyy..",
      ".yyyyYyyyyy.",
      ".yyyyYyyyyY.",
      "YYYYYYYYYYYY",
    ],
    palette: { y: 0xffd04a, Y: 0xd99a2b },
  },
  doorkeeper: {
    x: 0,
    y: -2,
    rows: [
      "..rrrrrrrr..",
      ".rrrrrrrrrr.",
      ".rrrrggrrrR.",
      ".gggggggggg.",
      "..kkkkkkkk..",
    ],
    palette: { r: 0xa33b4a, R: 0x782a3c, g: 0xf0c14b, k: 0x201420 },
  },
  unknown: {
    x: -1,
    y: -2,
    rows: [
      "....kkkkkk....",
      "...kkkkkkkk...",
      "...kkkkkkkK...",
      "...rrrrrrrr...",
      ".kkkkkkkkkkkk.",
      "...KKKKKKKK...",
    ],
    palette: { k: 0x8a8499, K: 0x645e74, r: 0x40307a },
  },
  counter: {
    x: 0,
    y: 5,
    rows: [
      "..www..www..",
      "..wgwwwwgw..",
      "..www..www..",
    ],
    palette: { w: 0x201c33, g: 0xbfe3d0 },
  },
};

const OBJECTS: Record<VisitorFamily, Part> = {
  supplier: {
    x: 5,
    y: 8,
    rows: [
      ".lllllll",
      "lllttlll",
      "kkkttkkk",
      "kkkttkkd",
      "kkkkkkkd",
      "kkkkkkdd",
    ],
    palette: { l: 0xe8c088, k: 0xc08f5c, d: 0x96683f, t: 0xf4ecd0 },
  },
  handyman: {
    x: 8,
    y: 11,
    rows: [
      "..kkk..",
      ".k...k.",
      "rrrrrrr",
      "rryyrrR",
      "rrrrrrR",
    ],
    palette: { k: 0x8fa3b5, r: 0xe0564a, R: 0xa83a3a, y: 0xffd04a },
  },
  counter: {
    x: 7,
    y: 7,
    rows: [
      "..kk..",
      "wwwwww",
      "wgggww",
      "wwwwww",
      "wggwww",
      "wwwwww",
      "wgggww",
    ],
    palette: { k: 0xc08656, w: 0xf4ecd0, g: 0x7a7488 },
  },
  entertainer: {
    x: 6,
    y: 6,
    rows: [
      "..k..k..",
      "...kk...",
      "tttttttt",
      "tbbwbbkt",
      "tbbwwbtt",
      "tbbwbbkt",
      "tttttttt",
    ],
    palette: { k: 0x8f7f94, t: 0x70443d, b: 0x4fc0c8, w: 0xffffff },
  },
  social: {
    x: 8,
    y: -6,
    rows: [
      ".wwwwwww.",
      "wwwwwwwww",
      "wwrwrwwww",
      "wwrrrwwww",
      "wwwrwwwww",
      ".wwwwwww.",
      "..ww.....",
      "..w......",
    ],
    palette: { w: 0xf4f0ff, r: 0xe0567a },
  },
  advertiser: {
    x: 7,
    y: 5,
    rows: [
      "......ww",
      "....wwwr",
      "rrwwwwwr",
      "rrwwwwwr",
      "rrwwwwwr",
      ".k..wwwr",
      ".k....ww",
    ],
    palette: { w: 0xf4ecd0, r: 0xe0564a, k: 0x4d2f36 },
  },
  doorkeeper: {
    x: 9,
    y: 8,
    rows: [
      ".ggg.",
      "g...g",
      "g...g",
      ".ggg.",
      "..g..",
      "..gg.",
      "..g..",
      "..gg.",
    ],
    palette: { g: 0xffd04a },
  },
  unknown: {
    x: 9,
    y: -5,
    rows: [
      ".www.",
      "w...w",
      "...w.",
      "..w..",
      ".....",
      "..w..",
    ],
    palette: { w: 0xd8d2c4 },
  },
};

const SHOES: Color = 0x2f1d2b;
const SKIN: Palette = { s: 0xf2c39b, S: 0xd49a7c, e: SHOES, b: 0xeba293 };
/** In the shadow of the hat, so nobody can tell who it is. */
const SHADED_SKIN: Palette = { s: 0xa87f78, S: 0x86615f, e: 0xf4ecd0, b: 0xa87f78 };

export type Pose = { step: 0 | 1 | 2; back: boolean };
export const STANDING: Pose = { step: 0, back: false };

// Room around the body for hats and objects; `x` and `y` of a sprite are from the body's corner.
const MARGIN = 10;
const BODY_WIDTH = 12;
export const FEET = { x: BODY_WIDTH / 2, y: BODY.length + LEGS[0].length - 1 };

const once = <Key extends string, Value>(make: () => Value, store: Map<Key, Value>, key: Key): Value => {
  const kept = store.get(key);
  if (kept) return kept;
  const made = make();
  store.set(key, made);
  return made;
};

const people = new Map<string, Sprite>();
export function person(family: VisitorFamily, { step, back }: Pose): Sprite {
  return once(() => {
    const pixels = new Pixels(BODY_WIDTH + MARGIN * 2, FEET.y + MARGIN * 2);
    const clothes = CLOTHES[family];
    // From behind the face is all hair.
    const head = back ? { s: clothes.h, S: clothes.H, e: clothes.h, b: clothes.h } : family === "unknown" ? SHADED_SKIN : SKIN;
    pixels.art(MARGIN, MARGIN, BODY, { ...clothes, ...head });
    pixels.art(MARGIN, MARGIN + BODY.length, LEGS[step], { ...clothes, b: SHOES });
    const add = (part: Part | undefined) => part && pixels.art(MARGIN + part.x, MARGIN + part.y, part.rows, part.palette);
    // The counter's "hat" is a pair of glasses.
    if (!back || family !== "counter") add(HATS[family]);
    if (!back) {
      if (family === "advertiser") pixels.rect(MARGIN + 5, MARGIN + 9, 1, 4, 0xe0564a); // the tie
      add(OBJECTS[family]);
    }
    const { x, y, pixels: trimmed } = pixels.outline().trim();
    return { pixels: trimmed, x: x - MARGIN, y: y - MARGIN };
  }, people, `${family}-${step}-${back}`);
}

const LUGGAGE: Record<Exclude<Luggage, 0>, Part> = {
  1: { x: -8, y: 0, rows: ["..kkk..", "..k.k..", "bbbbbbb", "BbbbbbB", "bbbbbbb", "BBBBBBB"], palette: { k: 0xd9a066, b: 0x8a5fc0, B: 0x64429a } },
  2: {
    x: -12,
    y: 0,
    rows: [".wwwwwwwww.", "wwgwwwwwgww", "wwgwwwwwgww", "kkgkkykkgkk", "wwgwwywwgww", "wwgwwwwwgww", "wWgWWWWWgWW", "WWgWWWWWgWW"],
    palette: { w: 0xb0744c, W: 0x85503f, g: 0xe8c14b, y: 0xffe08a, k: 0x5c3638 },
  },
  3: {
    x: -16,
    y: 0,
    rows: [
      "....bbbbbb....k",
      "....bBbbBb....k",
      "....bbbbbb....k",
      "..wwwwwwwwww..k",
      "..wwgwwwwgww..k",
      "..wwgwwwwgww..k",
      "..WWgWWWWgWW..k",
      ".rrrrrrrrrrrr.k",
      ".rryrrrrrryrr.k",
      ".rryrrrrrryrr.k",
      ".RRyRRRRRRyRR.k",
      "kkkkkkkkkkkkkkk",
      "..oo......oo...",
      "..oo......oo...",
    ],
    palette: { b: 0x8a5fc0, B: 0x64429a, w: 0xb0744c, W: 0x85503f, g: 0xe8c14b, r: 0xc4683f, R: 0x964a33, y: 0xffe08a, k: 0x8fa3b5, o: 0x3a3a52 },
  },
};

const bags = new Map<string, Sprite>();
/** What a visitor carries, beside its feet: `x` and `y` from the feet. */
export function luggage(size: Luggage): Sprite | undefined {
  if (size === 0) return undefined;
  return once(() => {
    const { x, rows, palette } = LUGGAGE[size];
    const pixels = new Pixels(rows[0].length + 2, rows.length + 2);
    pixels.art(1, 1, rows, palette);
    return { pixels: pixels.outline(), x: x - rows[0].length / 2 - 1, y: -rows.length };
  }, bags, String(size));
}

/** Digits 4 pixels wide and 7 high. */
const DIGITS = [
  "0110100110011001100110010110",
  "0010011000100010001000100111",
  "0110100100010010010010001111",
  "1110000100010110000100011110",
  "0001001101011001111100010001",
  "1111100011100001000110010110",
  "0110100010001110100110010110",
  "1111000100010010001001000100",
  "0110100110010110100110010110",
  "0110100110010111000100010110",
];

export type TagKind = "plain" | "new" | "selected";
const PLATES: Record<TagKind, Color> = { plain: 0xf4ecd0, new: 0xffc93c, selected: 0x9d8ff0 };

const tags = new Map<string, Sprite>();
/** The number of a visitor in the list, on a plate with a small point; `x` and `y` from the point's tip. */
export function tag(number: number, kind: TagKind): Sprite {
  return once(() => {
    const digits = [...String(number)];
    const width = digits.length * 5 + 3;
    const plate = PLATES[kind];
    const pixels = new Pixels(width + 2, 15);
    pixels.rect(2, 1, width - 2, 11, plate);
    pixels.rect(1, 2, width, 9, plate);
    pixels.rect(width / 2, 12, 2, 1, plate);
    digits.forEach((digit, i) => {
      [...DIGITS[Number(digit)]].forEach((on, at) => on === "1" && pixels.set(3 + i * 5 + (at % 4), 3 + Math.floor(at / 4), 0x201c33));
    });
    return { pixels: pixels.outline(), x: -Math.round(width / 2 + 1), y: -14 };
  }, tags, `${number}-${kind}`);
}
