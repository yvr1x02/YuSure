import { HEIGHT, project, WIDTH } from "./layout";
import { dither, Pixels, scatter, type Color, type Paint, type Sprite } from "./pixels";

/*
 * The house at night (docs/DESIGN.md, "La casa"): the ground with floors and back walls, drawn
 * once, and the furniture, each piece a sprite with its depth so visitors can pass behind it.
 */

/** From dark to lit. */
type Ramp = readonly Color[];

const PLANKS: Ramp = [0x2b1c2b, 0x44293a, 0x653c42, 0x8b5548, 0xb5774f];
const PLANKS_ALT: Ramp = [0x251826, 0x3b2434, 0x59343c, 0x7b4a42, 0xa16748];
const TILES: Ramp = [0x232b45, 0x33425f, 0x4b667d, 0x78999d, 0xb3cdb9];
const TILES_ALT: Ramp = [0x1c2239, 0x283450, 0x3b526c, 0x5b7c89, 0x8bada5];
const HALL: Ramp = [0x2a2233, 0x3d3146, 0x584556, 0x7c6266, 0xa68678];
const HALL_ALT: Ramp = [0x241d2d, 0x352a3e, 0x4d3c4d, 0x6d555b, 0x92756b];
const RUG: Ramp = [0x2a1f50, 0x40307a, 0x5f49a8, 0x8069cf, 0xad9ff2];
const RUG_EDGE: Ramp = [0x3b2547, 0x5f3560, 0x924d77, 0xc46f86, 0xeba293];
const STUDY_WALL: Ramp = [0x1d2a33, 0x274043, 0x365b55, 0x4f7d68, 0x7aa681];
const LIVING_WALL: Ramp = [0x281f44, 0x3a2b5c, 0x523d7a, 0x745796, 0xa07fae];
const BRICKS: Ramp = [0x2b2438, 0x493344, 0x744a4c, 0xa56e57, 0xd6a06c];
const PANELS: Ramp = [0x2f1d2b, 0x4d2f36, 0x70443d, 0x966047, 0xc08656];
const GRASS: Ramp = [0x12222e, 0x17323a, 0x1f4a45, 0x2f6a4c, 0x5b964f];
const STONES: Ramp = [0x2c2a3b, 0x413d4e, 0x5e5763, 0x857a78, 0xb5a68f];
const FLOWERS: Ramp = [0xe8d27a, 0xe08aa0, 0xb8adf7];

const LAMPS = [
  { x: 2.4, y: 7.4, reach: 4.4, power: 1 },
  { x: 3.2, y: 1.6, reach: 4, power: 1 },
  { x: 9.2, y: 1.2, reach: 4.6, power: 1.1 },
  { x: 7.5, y: 7.6, reach: 3.6, power: 0.85 },
  { x: 7.5, y: 10.6, reach: 2.4, power: 0.8 },
  { x: 10.9, y: 11.3, reach: 2.6, power: 1 },
];

const light = (x: number, y: number) =>
  LAMPS.reduce((sum, lamp) => sum + lamp.power * Math.max(0, 1 - Math.hypot(x - lamp.x, y - lamp.y) / lamp.reach), 0);

const lit = (ramp: Ramp, level: number, px: number, py: number) =>
  ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(level * 3.1 + dither(px, py) * 0.95 + 0.45)))];

const between = (value: number, from: number, to: number) => value > from && value < to;
/** Position inside a pattern that repeats every 1. */
const part = (value: number) => value - Math.floor(value);

const SKY: Ramp = [0x14122a, 0x1a1636, 0x211b42];
const STARS: Ramp = [0x6f66a8, 0xa9a0dc, 0x4b4480];
const MOON = 0xf4ecd0;

/** A night sky of any size, with the moon at `moon`. */
export function sky(width: number, height: number, moon: { x: number; y: number }): Pixels {
  const pixels = new Pixels(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) pixels.set(x, y, SKY[Math.min(2, Math.floor((y / height) * 2.6 + dither(x, y) * 0.9))]);
  }
  for (let i = 0; i < (width * height) / 1300; i++) {
    const [x, y] = [scatter(i, 1) * width, scatter(i, 2) * height];
    if (i % 17 > 0) pixels.set(x, y, STARS[i % STARS.length]);
    else {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pixels.set(x + dx, y + dy, STARS[2]);
      pixels.set(x, y, MOON);
    }
  }
  for (let y = -11; y <= 11; y++) {
    for (let x = -11; x <= 11; x++) {
      if (x * x + y * y <= 118) pixels.set(moon.x + x, moon.y + y, (x + 4) ** 2 + (y - 3) ** 2 > 95 ? 0xd9cfa6 : MOON);
    }
  }
  for (const [x, y] of [[-4, -4], [-3, -4], [-4, -3], [3, 4], [4, 4], [4, 5], [-6, 4], [1, -6]]) pixels.set(moon.x + x, moon.y + y, 0xc9bd92);
  return pixels;
}

const GARDEN = 12;
const WALL_HEIGHT = 48;

const garden: Paint = (x, y, px, py) => {
  const level = light(x, y) * 0.8;
  if (between(x, 6.6, 8.4) && y > 10) {
    const row = Math.floor(y * 1.6);
    const joint = part(y * 1.6) < 0.14 || part(x + row * 0.5) < 0.1;
    return joint ? STONES[0] : lit(STONES, level + 0.15, px, py);
  }
  const speck = scatter(px, py);
  if (speck > 0.9965) return FLOWERS[(px + py) % FLOWERS.length];
  return lit(GRASS, level + (speck > 0.93 ? 0.35 : 0.05), px, py);
};

const soil =
  (deep: Color): Paint =>
  (_, z, px, py) => {
    if (z > -2) return GRASS[3];
    if (z > -3) return scatter(px) > 0.5 ? GRASS[2] : 0x452d33;
    if (scatter(px >> 1, py >> 1) > 0.86) return 0x6b4a45;
    return z < -6 ? 0x1e1622 : deep;
  };

const floors: Paint = (x, y, px, py) => {
  const level = light(x, y);
  const checked = (size: number) => (Math.floor(x * size) + Math.floor(y * size)) % 2 === 1;
  if (x < 5 && y >= 5) return lit(checked(2) ? TILES : TILES_ALT, level, px, py);
  if (x >= 5 && y >= 5) {
    if (between(x, 6.7, 8.3) && between(y, 8.8, 9.7)) {
      return between(x, 6.85, 8.15) && between(y, 8.95, 9.55) ? lit(RUG_EDGE, 0.4, px, py) : PLANKS[4];
    }
    return lit(checked(1) ? HALL : HALL_ALT, level, px, py);
  }
  if (between(x, 5.9, 9.3) && between(y, 1.7, 4.5)) {
    const edge = Math.min(x - 5.9, 9.3 - x, y - 1.7, 4.5 - y);
    const diamond = Math.abs(x - 7.6) / 1.7 + Math.abs(y - 3.1) / 1.4;
    if (edge < 0.14 || between(edge, 0.28, 0.4)) return lit(RUG_EDGE, level + 0.2, px, py);
    return lit(between(diamond, 0.45, 0.62) ? RUG_EDGE : RUG, level, px, py);
  }
  const row = Math.floor(y * 2.4);
  if (part(y * 2.4) < 0.12 || (x + row * 1.7) % 2.6 < 0.08) return PLANKS[0];
  return lit(row % 2 ? PLANKS : PLANKS_ALT, level, px, py);
};

/** Skirting, wooden panels, then the wallpaper with its pattern. */
function wall(ramp: Ramp, along: number, z: number, level: number, pattern: boolean, px: number, py: number): Color {
  if (z < 2) return PANELS[0];
  if (z < 13) return part(along * 2) < 0.12 ? PANELS[0] : lit(PANELS, level * 0.8, px, py);
  if (z < 14) return PANELS[3];
  if (z > WALL_HEIGHT - 3) return PANELS[2];
  return lit(ramp, level * 0.85 + (pattern ? 0.35 : 0), px, py);
}

const pane = (u: number, z: number, from: number, to: number, px: number, py: number): Color => {
  if (!between(z, 19, 36) || !between(u, from + 0.12, to - 0.12)) return 0xd9a066;
  if (Math.abs(u - (from + to) / 2) < 0.05 || Math.abs(z - 28) < 0.8) return 0xa56e57;
  if (scatter(px, py) > 0.965) return 0xe9e2ff;
  if (Math.floor(u * 14 + z) % 17 < 3) return 0x4a4b8c;
  return z > 27 ? 0x23245a : 0x2d2f6c;
};

function drawGround(): Sprite {
  const g = new Pixels(WIDTH, HEIGHT);
  const height = [0, WALL_HEIGHT] as const;
  g.floor(0, [-0.5, GARDEN], [-0.5, GARDEN], garden);
  g.wallY(GARDEN, [-0.5, GARDEN], [-9, 0], soil(0x2f202b));
  g.wallX(GARDEN, [-0.5, GARDEN], [-9, 0], soil(0x1e1622));
  g.floor(0, [0, 10], [0, 10], floors);

  // Back walls: bricks in the kitchen, stripes in the study, diamonds in the living room.
  g.wallX(0, [0, 10], height, (y, z, px, py) => {
    const level = light(0.3, y) * (1 - z / 110);
    if (y < 5) return wall(STUDY_WALL, y, z, level, part(y * 3) < 0.2, px, py);
    const joint = Math.floor(z) % 6 === 0 || part(y * 2 + (Math.floor(z / 6) % 2) * 0.5) < 0.1;
    return wall(BRICKS, y, z, level, joint, px, py);
  });
  g.wallY(0, [0, 10], height, (x, z, px, py) => {
    const level = light(x, 0.3) * (1 - z / 110) - 0.08;
    if (x < 5) return wall(STUDY_WALL, x, z, level, part(x * 3) < 0.2, px, py);
    const diamond = Math.abs(part(x * 2.5) - 0.5) * 4 + Math.abs((z % 7) - 3) < 2.2;
    return wall(LIVING_WALL, x, z, level, diamond && (Math.floor(x * 2.5) + Math.floor(z / 7)) % 2 === 0, px, py);
  });
  g.wallX(0, [4.93, 5.07], height, () => PANELS[1]);
  g.wallY(0, [4.93, 5.07], height, () => PANELS[1]);
  // Their thickness.
  g.floor(WALL_HEIGHT, [-0.45, 0], [-0.45, 10], () => 0x8f7f94);
  g.floor(WALL_HEIGHT, [0, 10], [-0.45, 0], () => 0x8f7f94);
  g.wallY(10, [-0.45, 0], height, (_, z) => (z > WALL_HEIGHT - 2 ? 0x6b5c72 : 0x4a3e55));
  g.wallX(10, [-0.45, 0], height, (_, z) => (z > WALL_HEIGHT - 2 ? 0x5a4c62 : 0x392f45));

  // Windows, curtains, pictures and a shelf.
  g.wallX(0, [6.3, 8.3], [17, 38], (y, z, px, py) => pane(y, z, 6.3, 8.3, px, py));
  g.wallY(0, [6.3, 8.7], [17, 38], (x, z, px, py) =>
    between(x, 6.65, 8.35) ? pane(x, z, 6.5, 8.5, px, py) : Math.floor(x * 9) % 2 ? RUG_EDGE[2] : RUG_EDGE[3],
  );
  g.wallY(0, [3.6, 4.5], [24, 36], (x, z) => {
    if (!between(x, 3.7, 4.4) || !between(z, 26, 34)) return 0xe8b86a;
    if (z < 29) return GRASS[3];
    return z < 31 && x > 4 ? MOON : TILES[3];
  });
  g.wallY(0, [9.1, 9.75], [25, 36], (x, z) => {
    if (!between(x, 9.2, 9.65) || !between(z, 27, 34)) return PANELS[4];
    return Math.floor(z + x * 8) % 3 ? RUG_EDGE[3] : MOON;
  });
  g.wallX(0, [8.7, 9.8], [34, 36], () => PANELS[4]);
  return g.trim();
}

export type Piece = { depth: number; sprite: Sprite };

type Tones = { top: Color; left: Color; right: Color; edge: Color };
/** Details of a face, measured from its own corner; undefined keeps the plain tone. */
type Faces = Partial<Record<"top" | "left" | "right", Paint>>;

const WOOD: Tones = { top: 0x966047, left: 0x70443d, right: 0x4d2f36, edge: 0xc08656 };
const COUNTER: Tones = { top: 0xd6a06c, left: 0xa56e57, right: 0x744a4c, edge: 0xf0c58c };
const PALE: Tones = { top: 0xd8d2c4, left: 0xa8a0a4, right: 0x7a7488, edge: 0xf4ecd0 };
const SOFA: Tones = { top: 0x8069cf, left: 0x5f49a8, right: 0x40307a, edge: 0xad9ff2 };
const CUSHION: Tones = { top: 0xeba293, left: 0xc46f86, right: 0x924d77, edge: 0xffd0b5 };
const DARK: Tones = { top: 0x3d3a55, left: 0x2b2840, right: 0x201c33, edge: 0x5a5678 };
const LOW_WALL: Tones = { top: 0x8f7f94, left: 0x5a4c62, right: 0x3f3449, edge: 0xa99aad };
const POT: Tones = { top: 0xc46f56, left: 0x9a4d49, right: 0x6f3540, edge: 0xe0906a };
const AWNING: Tones = { top: 0xe08a6a, left: 0xc46f56, right: 0x9a4d49, edge: 0xf4b08a };

type Vector = readonly [number, number, number];

function box(g: Pixels, [x, y, z]: Vector, [width, depth, height]: Vector, tones: Tones, faces: Faces = {}) {
  g.wallY(y + depth, [x, x + width], [z, z + height], (u, v, px, py) => {
    return faces.left?.(u - x, v - z, px, py) ?? (v > z + height - 1 ? tones.edge : tones.left);
  });
  g.wallX(x + width, [y, y + depth], [z, z + height], (u, v, px, py) => {
    return faces.right?.(u - y, v - z, px, py) ?? (v > z + height - 1 ? tones.top : tones.right);
  });
  g.floor(z + height, [x, x + width], [y, y + depth], (u, v, px, py) => {
    return faces.top?.(u - x, v - y, px, py) ?? (u > x + width - 0.08 || v > y + depth - 0.08 ? tones.edge : tones.top);
  });
}

function leaves(g: Pixels, [x, y, z]: Vector, count: number, seed: number) {
  const [cx, cy] = project(x, y, z);
  for (let i = 0; i < count; i++) {
    const angle = scatter(i, seed) * Math.PI * 2;
    const radius = Math.sqrt(scatter(i, seed + 1)) * Math.sqrt(count) * 0.55;
    const [px, py] = [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * 0.9];
    const color = py < cy - 1 ? 0x7bb060 : px > cx + 1 ? GRASS[2] : 0x3f7d4f;
    g.set(px, py, color);
    g.set(px + 1, py, color);
    g.set(px, py + 1, py < cy - 2 ? GRASS[4] : GRASS[3]);
  }
}

const CAT = {
  rows: [
    "..o......o....",
    "..oo....oo....",
    "..oooooooo....",
    "..oEooooEoooo.",
    "..oowwwwooooOo",
    "...owwwoooooOo",
    "...ooooooooOOo",
    "..wwoowwOOOOo.",
  ],
  palette: { o: 0xe8a75c, O: 0xc07a48, w: 0xfff3c4, E: 0x4d2f36 },
};

function drawFurniture(): Piece[] {
  const pieces: Piece[] = [];
  const put = (depth: number, draw: (g: Pixels) => void, outlined = true) => {
    const g = new Pixels(WIDTH, HEIGHT);
    draw(g);
    pieces.push({ depth, sprite: (outlined ? g.outline() : g).trim() });
  };

  // Low walls between the rooms, with a gap to pass, and along the front, open at the door.
  for (let i = 0; i < 10; i++) {
    if (i !== 7 && i !== 2) {
      put(i + 5.5, (g) => box(g, [i, 4.9, 0], [1.01, 0.2, 8], LOW_WALL), false);
      put(i + 5.5, (g) => box(g, [4.9, i, 0], [0.2, 1.01, 8], LOW_WALL), false);
    }
    put(i + 10.7, (g) => box(g, [10, i, 0], [0.35, 1.01, 6], LOW_WALL), false);
    if (i !== 7) put(i + 10.7, (g) => box(g, [i, 10, 0], [1.01, 0.35, 6], LOW_WALL), false);
  }
  put(20.4, (g) => box(g, [10, 10, 0], [0.35, 0.35, 6], LOW_WALL), false);

  // Kitchen: counter with sink, stove and pan; fridge.
  put(6.4, (g) => {
    box(g, [0.05, 5.4, 0], [1.05, 3.1, 13], COUNTER, {
      right: (u, z) => {
        if (z > 11) return COUNTER.edge;
        if (part(u * 1.3) < 0.08 || z < 1.5) return BRICKS[1];
        return between(z, 9, 10.5) && Math.abs(part(u * 1.3) - 0.5) < 0.12 ? MOON : undefined;
      },
      top: (x, y) => {
        if (between(y, 0.5, 1.2) && between(x, 0.25, 0.85)) return x < 0.35 || y < 0.6 ? 0x475672 : 0x8fa3b5;
        if (between(y, 2, 2.9) && between(x, 0.2, 0.9)) return (Math.floor(y * 2.5) + Math.floor(x * 3)) % 2 ? DARK.left : 0xe0705a;
        return undefined;
      },
    });
    const [x, y] = project(0.6, 7.2, 13);
    g.rect(x - 4, y - 5, 8, 4, 0x64768f);
    g.rect(x - 4, y - 5, 8, 1, 0xb9cbd3);
    g.rect(x + 4, y - 4, 4, 1, DARK.right);
    // Steam.
    for (const [dx, dy] of [[-1, -8], [0, -10], [2, -9]]) g.set(x + dx, y + dy, LOW_WALL.top);
  });
  put(9.3, (g) => {
    box(g, [0.05, 8.7, 0], [1.05, 1.05, 31], PALE, {
      right: (u, z) => {
        if (Math.abs(z - 19) < 0.7) return DARK.edge;
        return between(u, 0.12, 0.25) && (between(z, 21, 27) || between(z, 10, 17)) ? 0x475672 : undefined;
      },
    });
    const [x, y] = project(1.1, 9.1, 26);
    g.rect(x, y, 2, 2, 0xe0705a);
    g.rect(x - 4, y + 4, 2, 2, 0x7bb060);
  });

  // Study: bookcase, desk with a screen and a lamp.
  put(1.6, (g) =>
    box(g, [0.05, 0.4, 0], [0.65, 2.4, 36], WOOD, {
      right: (u, z) => {
        const shelf = z % 11;
        if (!between(u, 0.1, 2.3) || shelf < 1.5) return PANELS[4];
        const book = scatter(u * 6.2, z / 11);
        return shelf > 4 + book * 6 ? PANELS[0] : [0xc46f86, 0x5b7c89, 0xe8b86a, 0x5f49a8, 0x7aa681, 0xd8d2c4][Math.floor(book * 6)];
      },
    }),
  );
  put(3.6, (g) => {
    box(g, [2, 0.15, 0], [2.2, 1, 11], WOOD, {
      left: (u, z) => {
        if (z < 9.5 && between(u, 0.25, 1.35)) return PANELS[0];
        return u > 1.4 && Math.floor(z) === 4 ? 0xe8b86a : undefined;
      },
    });
    box(g, [2.5, 0.3, 11], [1, 0.12, 11], DARK, {
      left: (u, z, px) => {
        if (!between(u, 0.08, 0.92) || !between(z, 2, 10)) return undefined;
        return Math.floor(z) % 3 === 0 ? 0xbfe3d0 : px % 5 ? 0x4f9aa0 : 0x2d5f78;
      },
    });
    const [x, y] = project(3.95, 0.7, 11);
    g.rect(x, y - 7, 1, 7, 0xe8b86a);
    g.rect(x - 3, y - 10, 6, 1, 0xfff3c4);
    g.rect(x - 4, y - 9, 8, 2, 0xffd77a);
  });

  // Living room: sofa, lamp, plant and the cat.
  put(7.8, (g) => {
    box(g, [6, 0.1, 0], [3, 0.45, 16], SOFA);
    box(g, [6, 0.5, 0], [3, 0.95, 8], SOFA, { top: (u) => (Math.abs(u - 1) < 0.05 || Math.abs(u - 2) < 0.05 ? SOFA.right : undefined) });
    box(g, [5.75, 0.2, 0], [0.35, 1.3, 12], SOFA);
    box(g, [8.9, 0.2, 0], [0.35, 1.3, 12], SOFA);
    box(g, [6.3, 0.55, 8], [0.55, 0.3, 7], CUSHION);
  });
  put(10.35, (g) => {
    const [x, y] = project(9.65, 0.6);
    g.rect(x - 3, y - 1, 7, 2, PANELS[1]);
    g.rect(x, y - 32, 1, 31, PANELS[4]);
    for (let i = 0; i < 8; i++) {
      const half = 3 + (i >> 1);
      g.rect(x - half, y - 40 + i, half * 2 + 1, 1, i < 1 ? 0xfff3c4 : i < 5 ? 0xffd77a : 0xe8a75c);
    }
  });
  put(6, (g) => {
    box(g, [5.3, 0.25, 0], [0.55, 0.55, 7], POT);
    leaves(g, [5.55, 0.5, 17], 52, 3);
  });
  put(12.55, (g) => {
    const [x, y] = project(8.55, 4);
    g.art(x - 7, y - 7, CAT.rows, CAT.palette);
  });

  // Hall: bench with a book, plant.
  put(15.2, (g) => {
    box(g, [9.2, 5.5, 0], [0.6, 1.5, 8], WOOD);
    const [x, y] = project(9.4, 6.3, 8);
    g.rect(x - 3, y - 3, 5, 3, 0xe0705a);
    g.rect(x - 3, y - 3, 5, 1, 0xf0a080);
  });
  put(17.2, (g) => {
    box(g, [9.25, 7.6, 0], [0.55, 0.55, 7], POT);
    leaves(g, [9.5, 7.9, 15], 40, 9);
  });

  // The front door: two posts, the awning and the doorbell.
  put(17.1, (g) => box(g, [6.75, 9.98, 0], [0.25, 0.4, 36], WOOD), false);
  put(18.6, (g) => {
    box(g, [8, 9.98, 0], [0.25, 0.4, 36], WOOD);
    box(g, [6.6, 9.9, 36], [1.85, 0.55, 5], AWNING, { left: (u) => (Math.floor(u * 4) % 2 ? MOON : undefined) });
    const [x, y] = project(...DOORBELL);
    g.rect(x - 2, y - 4, 4, 6, PALE.top);
    g.rect(x - 1, y - 3, 2, 2, DARK.right);
    g.rect(x - 1, y, 2, 1, 0x9d8ff0);
  });

  // Garden: letterbox, bushes, street lamp.
  put(17.3, (g) => {
    const [x, y] = project(5.7, 11.4);
    g.rect(x, y - 10, 2, 10, WOOD.left);
    g.rect(x - 4, y - 17, 10, 7, 0xc46f56);
    g.rect(x - 4, y - 17, 10, 1, 0xf0a080);
    g.rect(x - 2, y - 14, 6, 1, POT.right);
    g.rect(x + 6, y - 18, 1, 4, 0xe8b86a);
  });
  put(13, (g) => leaves(g, [1.6, 11.2, 3], 60, 24));
  put(14.5, (g) => leaves(g, [3, 11.2, 4], 90, 21));
  put(13.4, (g) => leaves(g, [11.2, 2.2, 4], 90, 33));
  put(15.3, (g) => leaves(g, [11.2, 4, 3], 70, 31));
  put(22.4, (g) => {
    const [x, y] = project(11, 11.2);
    g.rect(x - 2, y - 1, 5, 2, DARK.right);
    g.rect(x, y - 34, 1, 33, 0x475672);
    g.rect(x - 3, y - 41, 7, 7, 0xffd77a);
    g.rect(x - 1, y - 40, 3, 5, 0xfff3c4);
    g.rect(x - 4, y - 43, 9, 2, DARK.left);
    g.rect(x - 3, y - 34, 7, 1, DARK.left);
  });
  return pieces;
}

export const DOORBELL: Vector = [8.2, 10.38, 17];

let house: { ground: Sprite; furniture: Piece[] } | undefined;
/** Drawn at the first use, then kept: it is the same for every report. */
export const scene = () => (house ??= { ground: drawGround(), furniture: drawFurniture() });
