/** What falls when the page breaks, and how. */
import { clamp, smooth } from './motion';
import { develop, simulate, type Body, type Film } from './physics';
import { GAP, SEAT } from './scene';
import { ASCENT, CARD, RING, SPLINTERS, THICK, letterBox } from './shapes';
import { FLOOR, add, around, both, dot, floorSpot, spot, unit, type Camera, type Turn, type Vec } from './space';

/** Length of the films in seconds. */
export const FILM = 2.8;

/** Numbers that look random and are the same on every visit. */
const dice = (seed: number) => {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return { random, around: () => random() - 0.5 };
};

/** Seconds until something thrown up at `rise` from height `y` reaches the floor. */
const airtime = (rise: number, y: number) => (rise + Math.sqrt(rise * rise + 14 * Math.max(0.1, y - FLOOR - 0.1))) / 7;

/** Lets flat things land with their front towards the viewer. Where one would show its back, it makes one more half turn in the air. */
function faceUp(film: Film, bodies: Body[], viewer: Vec) {
  const row = film.count * 7;
  const frames = film.data.length / row;
  bodies.forEach(({ delay, speed, at }, i) => {
    const turnAt = (frame: number) => film.data.subarray(frame * row + i * 7 + 3, frame * row + i * 7 + 7);
    const [x, y, z, w] = turnAt(frames - 1);
    if (dot([x * z + w * y, y * z - w * x, 0.5 - x * x - y * y], viewer) > 0) return;
    const lands = delay + airtime(speed[1], at[1]) * 0.9;
    for (let frame = 0; frame < frames; frame++) {
      const now = turnAt(frame);
      now.set(both(now as unknown as Turn, around([1, 0, 0], Math.PI * smooth(delay + 0.05, lands, frame / 60))));
    }
  });
  return film;
}

/**
 * The rings, and the small page with the splinters. Chosen so that every ring comes to rest lying down.
 * Without the scene, only the rings are needed: nobody sees them, but words bounce off them.
 */
export async function filmRoom(seen = true, seed = 66): Promise<{ rings: Film; loose: Film }> {
  const { random, around: spread } = dice(seed);
  const rings = await develop(
    simulate(
      [0, 1, 2].map((i): Body => ({
        at: [0, (1 - i) * GAP, 0],
        turn: [0, 0, 0, 1],
        half: [RING.outer, RING.half, RING.outer],
        ring: true,
        delay: 0.02 + (2 - i) * 0.05,
        speed: [spread() * 0.5, [2.1, 1.1, 0.4][i], spread() * 0.5],
        spin: [spread() * 1.6, spread() * 1.6, spread() * 1.6]
      })),
      FILM,
      FLOOR
    )
  );
  if (!seen) return { rings, loose: { count: 0, data: new Float32Array(0) } };
  // Thrown out to the left, so that it does not end under the rings.
  const page: Body = { at: [0, SEAT, 0], turn: around([0, 1, 0], Math.PI / 4), half: [CARD.width / 2, CARD.height / 2, 0.012], delay: 0.03, speed: [-1, 2, 1.5], spin: [-1, 0.5, 1] };
  const splinters = SPLINTERS.map(({ middle, outline, frame }, i): Body => {
    const reach = Math.max(...outline.map(([x, y]) => Math.sqrt(x * x + y * y)));
    const out = unit([middle[0], middle[1] * 0.8 + 0.12, middle[2]]);
    const force = 1.6 + random() * 2.6;
    let speed: Vec = [out[0] * force + spread() * 0.8, out[1] * force + 1.2 + random() * 1.6, out[2] * force + spread() * 0.8];
    // Some fly past the viewer.
    if (i % 9 === 0) speed = add([spread() * 2, spread() * 2, spread() * 2], [0.61, 0.5, 0.61], 4 + random() * 3);
    return {
      at: add(middle, [0, SEAT, 0]),
      turn: [0, 0, 0, 1],
      half: [reach, reach, 0.012],
      corners: outline.map(([x, y]) => add(add([0, 0, 0], frame[0], x), frame[1], y)),
      delay: 0,
      speed,
      spin: [spread() * 14, spread() * 14, spread() * 14]
    };
  });
  const bodies = [page, ...splinters];
  return { rings, loose: faceUp(await develop(simulate(bodies, FILM, FLOOR, rings)), [page], [0, 1, 0]) };
}

/** Something on the page that falls: a letter, a word, a button or the menu. */
export interface Thing {
  left: number;
  top: number;
  width: number;
  height: number;
  /** For a letter that becomes solid: its font size. */
  size?: number;
}

/**
 * Films the page falling into the room.
 *
 * @param from  The camera while everything is whole. Things begin on a plane parallel to the window.
 * @param to    The camera at the end.
 * @param zone  Where things should come to rest: left, right, top and bottom as shares of the window.
 * @param near  How far the plane is in front of the stack. HTML is always drawn on top, so it has to fall in front.
 */
export async function filmPage(things: Thing[], from: Camera, to: Camera, zone: [number, number, number, number], near: number, rings: Film): Promise<{ film: Film; perUnit: number }> {
  const { random, around: spread } = dice(7);
  const middle: Vec = [0, 0.1, 0];
  const distance = dot(add(from.eye, middle, -1), from.back) - near;
  const perUnit = from.focal / distance;
  // Facing the camera, like the page.
  const yaw = Math.atan2(from.back[0], from.back[2]);
  const facing: Turn = both(around([0, 1, 0], yaw), around([1, 0, 0], -Math.asin(from.back[1])));
  const order = things.map((_, i) => i).sort((a, b) => things[a].left - things[b].left);
  const bodies = things.map((thing, i): Body => {
    const at = spot(from, thing.left + thing.width / 2, thing.top + thing.height / 2, distance);
    const half: Vec = [thing.width / perUnit / 2, thing.height / perUnit / 2, thing.size ? (thing.size / perUnit) * THICK : 0.03];
    // Thrown so that it lands in its part of the floor. What stood on the left stays on the left.
    const rank = things.length > 1 ? order.indexOf(i) / (things.length - 1) : 0.5;
    const goal = floorSpot(to, to.width * (zone[0] + (zone[1] - zone[0]) * clamp(rank + spread() * 0.16)), to.height * (zone[2] + (zone[3] - zone[2]) * random()));
    const rise = 0.7 + random() * 1.7;
    const air = airtime(rise, at[1]);
    // Large things turn slowly.
    const lively = 11 / (1 + 6 * Math.max(0, half[0] - 0.15));
    const from0 = add(at, [0, SEAT, 0], -1);
    return { at, turn: facing, half, delay: Math.sqrt(dot(from0, from0)) / 16, speed: [((goal[0] - at[0]) / air) * 0.86, rise, ((goal[2] - at[2]) / air) * 0.86], spin: [spread() * lively, spread() * lively, spread() * lively] };
  });
  return { film: faceUp(await develop(simulate(bodies, FILM, FLOOR, rings)), bodies, to.back), perUnit };
}

/** A letter of a headline that becomes solid, from the box of its character in the window. */
export function solidLetter(char: string, line: DOMRect, size: number) {
  const box = letterBox(char);
  const [width, height] = [box.width * size, box.height * size];
  return { char, size, width, height, left: line.left + box.x * size - width / 2, top: line.top + (ASCENT - box.y) * size - height / 2 };
}
