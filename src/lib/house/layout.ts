import type { VisitorFamily } from "@/lib/checks/catalog";

/*
 * "Chi entra", the house (M9, docs/DESIGN.md "La casa"): where everyone goes and when. Plain
 * numbers, no drawing, so the page can use it without loading the art.
 * World: x runs down-right and y down-left, in floor tiles; z up, in pixels.
 */

/** The drawing's own pixels: shown at exactly twice this size in the report's column. */
export const WIDTH = 368;
export const HEIGHT = 250;
/** In the picture's address, which browsers keep for a year: raise it when the drawing changes. */
export const HOUSE_VERSION = 2;

const TILE_WIDTH = 14;
const TILE_HEIGHT = 7;
export const ORIGIN = { x: WIDTH / 2, y: 62 };
export const TILE = { width: TILE_WIDTH, height: TILE_HEIGHT };

export type Point = readonly [x: number, y: number];
export const project = (x: number, y: number, z = 0): Point => [
  Math.round(ORIGIN.x + (x - y) * TILE_WIDTH),
  Math.round(ORIGIN.y + (x + y) * TILE_HEIGHT - z),
];

export const ROOMS = ["kitchen", "study", "living", "hall"] as const;
export type Room = (typeof ROOMS)[number];

const ROOM_OF: Record<VisitorFamily, Room> = {
  supplier: "kitchen",
  handyman: "study",
  counter: "study",
  entertainer: "living",
  social: "living",
  advertiser: "living",
  doorkeeper: "hall",
  unknown: "hall",
};

/** Free places on each floor, the most visible first. */
const PLACES: Record<Room, readonly Point[]> = {
  kitchen: [[2, 6.2], [3.5, 6.5], [2, 7.9], [3.6, 8.2], [2.2, 9.3], [3.9, 9.4]],
  study: [[2, 2.1], [3.6, 2.3], [1.5, 3.6], [3, 3.8], [4.3, 3.6], [1.4, 4.5]],
  living: [[7.9, 2.2], [9.4, 2.7], [6.2, 2.2], [5.7, 3.4], [7.7, 3.7], [9.5, 4.2], [6.9, 2.8], [8.7, 3.4]],
  hall: [[5.9, 6.6], [7.5, 6.4], [8.7, 7.5], [7.2, 8.1], [8.8, 6], [8.7, 9]],
};

/** On the grass in front of the house, away from the path and the bushes. */
const GARDEN: readonly Point[] = [[9.6, 11.3], [4.5, 11.4], [11.4, 8.6], [11.4, 6.2], [0.4, 11.4]];

/** From the garden through the front door, then the gaps between the rooms. */
const STREET: Point = [7.5, 11.9];
const DOOR: Point = [7.5, 10];
const WAY: Record<Room, readonly Point[]> = {
  hall: [],
  kitchen: [[7.5, 7.5], [5, 7.5]],
  living: [[7.5, 7.5], [7.5, 5]],
  study: [[7.5, 7.5], [5, 7.5], [2.5, 7.5], [2.5, 5]],
};

/** What the house needs to know of a visitor. */
export type Guest = {
  family: VisitorFamily;
  arrival: number | null;
  bytes: number | null;
  /** Not there at the previous scan (M10). */
  isNew?: boolean;
};

/** 0 nothing, 1 suitcase, 2 trunk, 3 trolley: how much the service downloaded. */
export type Luggage = 0 | 1 | 2 | 3;
export const LUGGAGE_FROM = [50_000, 300_000, 1_000_000] as const;
export const luggageOf = (bytes: number | null) => LUGGAGE_FROM.filter((from) => (bytes ?? 0) >= from).length as Luggage;

export type Figure = {
  /** Its place in the list, from 0. */
  index: number;
  family: VisitorFamily;
  room: Room;
  luggage: Luggage;
  isNew: boolean;
  path: readonly Point[];
  /** When it sets off, in milliseconds of the replay. */
  start: number;
};

/** Someone who was there at the previous scan and is not any more, seen from behind in the garden. */
export type Leaver = { family: VisitorFamily; spot: Point };

export type Stay = {
  figures: Figure[];
  leavers: Leaver[];
  /** Length of the replay in milliseconds; 0 when there is none (nobody, or no arrival times). */
  duration: number;
};

export const WALK_MS = 1500;
/** Services often arrive together: at least this far apart, or they would walk one inside the other. */
const GAP_MS = 420;
const REPLAY_SPEED = 0.8;

/** Who stands where. Visitors come in order of arrival; those with no place left are only in the list. */
export function settle(guests: readonly Guest[], left: readonly VisitorFamily[] = []): Stay {
  const taken = new Map<Room, number>();
  let previous = -GAP_MS;
  const figures = guests.flatMap(({ family, arrival, bytes, isNew = false }, index): Figure[] => {
    const room = ROOM_OF[family];
    const place = taken.get(room) ?? 0;
    if (place >= PLACES[room].length) return [];
    taken.set(room, place + 1);
    previous = Math.max(previous + GAP_MS, (arrival ?? 0) * REPLAY_SPEED);
    return [{ index, family, room, luggage: luggageOf(bytes), isNew, path: [STREET, DOOR, ...WAY[room], PLACES[room][place]], start: previous }];
  });
  const timed = figures.length > 0 && guests.every(({ arrival }) => arrival !== null);
  const leavers = left.slice(0, GARDEN.length).map((family, i) => ({ family, spot: GARDEN[i] }));
  return { figures, leavers, duration: timed ? previous + WALK_MS : 0 };
}

/** Where a figure is `progress` (0–1) of the way along its path, and the direction it walks in. */
export function walk(path: readonly Point[], progress: number): { x: number; y: number; dx: number; dy: number } {
  const legs = path.slice(1).map((to, i) => ({ from: path[i], dx: to[0] - path[i][0], dy: to[1] - path[i][1] }));
  let left = Math.min(1, Math.max(0, progress)) * legs.reduce((sum, { dx, dy }) => sum + Math.hypot(dx, dy), 0);
  for (const { from, dx, dy } of legs) {
    const length = Math.hypot(dx, dy);
    if (left <= length) return { x: from[0] + (dx * left) / length, y: from[1] + (dy * left) / length, dx, dy };
    left -= length;
  }
  const [x, y] = path[path.length - 1];
  return { x, y, dx: 0, dy: 1 };
}

export const ZOOM = 2;

/** Top left corner of the part of the drawing shown when zoomed on a room, never past its edges. */
export function zoomOn(room: Room): { x: number; y: number } {
  const center: Record<Room, Point> = { kitchen: [2.4, 7.6], study: [2.6, 2.6], living: [7.6, 2.8], hall: [7.6, 7.4] };
  const [x, y] = project(...center[room], 10);
  const clamp = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)));
  return { x: clamp(x - WIDTH / ZOOM / 2, WIDTH - WIDTH / ZOOM), y: clamp(y - HEIGHT / ZOOM / 2, HEIGHT - HEIGHT / ZOOM) };
}

/** What is under a pixel of the finished drawing: a figure (the front one), a room, or nothing. */
export function under(figures: readonly Figure[], px: number, py: number): { figure?: Figure; room?: Room } {
  const figure = figures
    .map((candidate) => ({ candidate, spot: candidate.path[candidate.path.length - 1] }))
    .sort((a, b) => b.spot[0] + b.spot[1] - a.spot[0] - a.spot[1])
    .find(({ spot }) => {
      const [x, y] = project(...spot);
      // The body and the number above it.
      return Math.abs(px - x) <= 9 && py <= y + 2 && py >= y - 36;
    })?.candidate;
  if (figure) return { figure, room: figure.room };
  const across = (px - ORIGIN.x) / TILE_WIDTH;
  const down = (py - ORIGIN.y) / TILE_HEIGHT;
  const x = (across + down) / 2;
  const y = (down - across) / 2;
  if (x < 0 || y < 0 || x >= 10 || y >= 10) return {};
  return { room: x < 5 ? (y < 5 ? "study" : "kitchen") : y < 5 ? "living" : "hall" };
}
