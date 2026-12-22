import { HEIGHT, project, walk, WALK_MS, WIDTH, type Stay } from "./layout";
import { FEET, luggage, person, STANDING, tag, type Pose } from "./people";
import { dither, INK, Pixels } from "./pixels";
import { DOORBELL, scene, sky } from "./scene";

const MOON = { x: 54, y: 34 };
let night: Pixels | undefined;

export type Moment = {
  /** Milliseconds of the replay; left out, everybody is already in. */
  time?: number;
  /** Index of the visitor whose number is highlighted. */
  selected?: number;
  /** Reduced motion: people appear at their place without walking. */
  still?: boolean;
};

type Guests = Pick<Stay, "figures" | "leavers">;

/** The whole picture of "Chi entra": the night, the house and who is in it. */
export function renderHouse(stay: Guests, moment: Moment = {}): Pixels {
  night ??= sky(WIDTH, HEIGHT, MOON);
  const frame = new Pixels(WIDTH, HEIGHT);
  frame.data.set(night.data);
  drawHouse(frame, stay, moment);
  return frame;
}

/** The house alone, on any background, its top left corner at (left, top). */
export function drawHouse(frame: Pixels, { figures, leavers }: Guests, { time = Infinity, selected, still = false }: Moment = {}, left = 0, top = 0) {
  const { ground, furniture } = scene();
  frame.draw(ground, left, top);

  const present = figures
    .filter(({ start }) => time >= start)
    .map((figure) => {
      const progress = Math.min(1, (time - figure.start) / WALK_MS);
      const walking = progress < 1 && !still;
      const { x, y, dx, dy } = walk(figure.path, walking ? progress : 1);
      const pose: Pose = walking ? { step: Math.floor(progress * 14) % 2 ? 2 : 1, back: dx + dy < 0 } : STANDING;
      const bounce = walking && Math.floor(progress * 28) % 2 ? 1 : 0;
      const [px, py] = project(x, y);
      return { figure, progress, pose, bounce, depth: x + y, x: px + left, y: py + top };
    });

  const layers = [
    ...furniture.map(({ depth, sprite }) => ({ depth, draw: () => frame.draw(sprite, left, top) })),
    ...leavers.map(({ family, spot }) => ({
      depth: spot[0] + spot[1],
      draw: () => {
        const [x, y] = [project(...spot)[0] + left, project(...spot)[1] + top];
        shadow(frame, x, y);
        frame.draw(person(family, { step: 0, back: true }), x - FEET.x, y - FEET.y);
      },
    })),
    ...present.map(({ figure, pose, bounce, depth, x, y }) => ({
      depth,
      draw: () => {
        shadow(frame, x, y);
        const bag = luggage(figure.luggage);
        if (bag) frame.draw(bag, x, y);
        frame.draw(person(figure.family, pose), x - FEET.x, y - FEET.y - bounce);
      },
    })),
  ];
  for (const layer of layers.sort((a, b) => a.depth - b.depth)) layer.draw();

  if (present.some(({ progress }) => progress < 0.3)) ring(frame, left, top);

  // The numbers above everything, the highlighted one last.
  const order = (index: number) => (index === selected ? 1 : 0);
  for (const { figure, x, y } of present.sort((a, b) => order(a.figure.index) - order(b.figure.index))) {
    const kind = figure.index === selected ? "selected" : figure.isNew ? "new" : "plain";
    frame.draw(tag(figure.index + 1, kind), x, y - FEET.y - 5);
  }
}

function shadow(frame: Pixels, x: number, y: number) {
  for (let dy = -2; dy <= 2; dy++) {
    const half = dy === 0 ? 6 : 5 - Math.abs(dy);
    for (let dx = -half; dx <= half; dx++) if (dither(x + dx, y + dy) < 0.6) frame.set(x + dx, y + dy, INK);
  }
}

/** The doorbell lights up while someone is at the door. */
function ring(frame: Pixels, left: number, top: number) {
  const [x, y] = project(...DOORBELL);
  frame.rect(x + left - 1, y + top, 2, 1, 0xfff3c4);
  for (const [dx, dy] of [[-6, -7], [-8, -3], [5, -7], [7, -3]]) frame.rect(x + left + dx, y + top + dy, 2, 1, 0xfff3c4);
}
