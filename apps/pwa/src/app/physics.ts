import { clamp } from './motion';
import type { Turn, Vec } from './space';
import { RING } from './shapes';

const GRAVITY = 7;
/** Pictures a second in a film. */
const RATE = 60;

/** Something that can be thrown: a box, or any shape given by its corners. */
export interface Body {
  at: Vec;
  turn: Turn;
  half: Vec;
  corners?: Vec[];
  speed: Vec;
  spin: Vec;
  /** Seconds until the blast arrives. */
  delay: number;
  /** Rings carry each other. Everything else is too light to move them. */
  ring?: boolean;
}

/** Position and rotation of every body, 60 times a second: seven numbers each. */
export interface Film {
  count: number;
  data: Float32Array;
}

/** Where a body is at any moment, written into `out`. */
export function watch<T extends Float32Array | Float64Array | number[]>(film: Film, body: number, seconds: number, out: T): T {
  const row = film.count * 7;
  const t = clamp(seconds * RATE, 0, film.data.length / row - 1.001);
  const a = Math.floor(t) * row + body * 7;
  const b = a + row;
  const k = t - Math.floor(t);
  const d = film.data;
  for (let i = 0; i < 3; i++) out[i] = d[a + i] + (d[b + i] - d[a + i]) * k;
  const same = d[a + 3] * d[b + 3] + d[a + 4] * d[b + 4] + d[a + 5] * d[b + 5] + d[a + 6] * d[b + 6] < 0 ? -1 : 1;
  let length = 0;
  for (let i = 3; i < 7; i++) length += (out[i] = d[a + i] + (d[b + i] * same - d[a + i]) * k) ** 2;
  length = Math.sqrt(length);
  for (let i = 3; i < 7; i++) out[i] /= length;
  return out;
}

// From here on every line runs some hundred thousand times per film, so there are no temporary arrays. Browsers are slow
// with those until they have seen the code often, and a film is made only once.

/** The nine numbers that turn a direction, row by row. */
function spinner(b: Float64Array, m: Float64Array) {
  const x = b[3];
  const y = b[4];
  const z = b[5];
  const w = b[6];
  m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - w * z); m[2] = 2 * (x * z + w * y);
  m[3] = 2 * (x * y + w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - w * x);
  m[6] = 2 * (x * z - w * y); m[7] = 2 * (y * z + w * x); m[8] = 1 - 2 * (x * x + y * y);
}

/** Pushes a body at a point r from its middle along d, so that its speed there changes by `want`. Returns how hard. */
function push(b: Float64Array, m: Float64Array, heavy: number[], rx: number, ry: number, rz: number, dx: number, dy: number, dz: number, want: number, limit: number) {
  const cx = ry * dz - rz * dy;
  const cy = rz * dx - rx * dz;
  const cz = rx * dy - ry * dx;
  const p = (m[0] * cx + m[3] * cy + m[6] * cz) / heavy[0];
  const q = (m[1] * cx + m[4] * cy + m[7] * cz) / heavy[1];
  const r = (m[2] * cx + m[5] * cy + m[8] * cz) / heavy[2];
  const wx = m[0] * p + m[1] * q + m[2] * r;
  const wy = m[3] * p + m[4] * q + m[5] * r;
  const wz = m[6] * p + m[7] * q + m[8] * r;
  const j = clamp(want / (1 + cx * wx + cy * wy + cz * wz), -limit, limit);
  b[7] += dx * j; b[8] += dy * j; b[9] += dz * j;
  b[10] += wx * j; b[11] += wy * j; b[12] += wz * j;
  return j;
}

/** Lets a body bounce off something at a point r from its middle, away along n. The other side moves with o. */
function bump(b: Float64Array, m: Float64Array, heavy: number[], rx: number, ry: number, rz: number, nx: number, ny: number, nz: number, ox: number, oy: number, oz: number, bounce: number, grip: number) {
  const vx = b[7] + b[11] * rz - b[12] * ry - ox;
  const vy = b[8] + b[12] * rx - b[10] * rz - oy;
  const vz = b[9] + b[10] * ry - b[11] * rx - oz;
  const into = vx * nx + vy * ny + vz * nz;
  if (into >= 0) return;
  const j = push(b, m, heavy, rx, ry, rz, nx, ny, nz, -(1 + (into < -0.7 ? bounce : 0)) * into, 1e9);
  // Friction: at most a share of the push.
  const tx = vx - nx * into;
  const ty = vy - ny * into;
  const tz = vz - nz * into;
  const pace = Math.sqrt(tx * tx + ty * ty + tz * tz);
  if (pace > 1e-4) push(b, m, heavy, rx, ry, rz, -tx / pace, -ty / pace, -tz / pace, pace, grip * j);
}

/**
 * Works out a fall in advance, one picture per step. Shown backwards it ends exactly where it began.
 *
 * @param floor Height of the floor.
 * @param rings The film of the falling rings, which other things bounce off. Without it, the bodies are the rings.
 */
export function* simulate(bodies: Body[], seconds: number, floor: number, rings?: Film): Generator<void, Film> {
  const steps = rings ? 3 : 6;
  const STEP = 1 / RATE / steps;
  const n = bodies.length;
  const frames = Math.ceil(seconds * RATE);
  const film: Film = { count: n, data: new Float32Array((frames + 1) * n * 7) };
  // Position, rotation, speed, spin.
  const state = bodies.map((b) => new Float64Array([...b.at, ...b.turn, ...b.speed, ...b.spin]));
  const turned = bodies.map(() => new Float64Array(9));
  const points = bodies.map(({ corners, half: [x, y, z], ring }) => {
    const all: Vec[] = corners ?? [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k): Vec => [i * x, j * y, k * z])));
    // A ring also rests on the middles of its sides.
    if (ring) for (const j of [-y, y]) all.push([x, j, 0], [-x, j, 0], [0, j, z], [0, j, -z]);
    return new Float64Array(all.flat());
  });
  // How hard each body is to spin around its own axes. Rings are heavier at the rim.
  const inertia = bodies.map(({ half: [x, y, z], ring }) => [y * y + z * z, x * x + z * z, x * x + y * y].map((v) => (v * (ring ? 1.4 : 1)) / 3));
  const reach = points.map((p) => Math.max(...Array.from({ length: p.length / 3 }, (_, i) => Math.sqrt(p[i * 3] ** 2 + p[i * 3 + 1] ** 2 + p[i * 3 + 2] ** 2))));
  const things = rings ? [0, 1, 2].map(() => new Float64Array(13)) : state;
  const thingsTurned = rings ? [0, 1, 2].map(() => new Float64Array(9)) : turned;
  const later = new Float64Array(7);

  for (let frame = 0; frame <= frames; frame++) {
    state.forEach((b, i) => film.data.set(b.subarray(0, 7), (frame * n + i) * 7));
    yield;
    for (let step = 0; step < steps; step++) {
      const now = frame / RATE + step * STEP;
      // Everything comes to rest before the film ends.
      const calm = clamp((now - seconds + 0.8) / 0.8);
      if (rings) {
        for (let k = 0; k < 3; k++) {
          const thing = watch(rings, k, now, things[k]);
          watch(rings, k, now + 1 / RATE, later);
          for (let i = 0; i < 3; i++) thing[7 + i] = (later[i] - thing[i]) * RATE;
          spinner(thing, thingsTurned[k]);
        }
      }
      for (let i = 0; i < n; i++) {
        if (now < bodies[i].delay) continue;
        const b = state[i];
        const m = turned[i];
        b[8] -= GRAVITY * STEP;
        for (let k = 0; k < 3; k++) b[k] += b[7 + k] * STEP;
        const x = b[3];
        const y = b[4];
        const z = b[5];
        const w = b[6];
        const h = STEP / 2;
        b[3] += h * (b[10] * w + b[11] * z - b[12] * y);
        b[4] += h * (b[11] * w + b[12] * x - b[10] * z);
        b[5] += h * (b[12] * w + b[10] * y - b[11] * x);
        b[6] -= h * (b[10] * x + b[11] * y + b[12] * z);
        const l = 1 / Math.sqrt(b[3] ** 2 + b[4] ** 2 + b[5] ** 2 + b[6] ** 2);
        for (let k = 3; k < 7; k++) b[k] *= l;
        spinner(b, m);

        let touching = false;
        let sunk = 0;
        const far = reach[i];
        // One bit for each ring that is close enough to be hit.
        let near = 0;
        for (let k = 0; k < 3; k++) {
          const o = things[k];
          if (o !== b && Math.abs(b[1] - o[1]) < far + 1.1 && Math.abs(b[0] - o[0]) < far + 1.5 && Math.abs(b[2] - o[2]) < far + 1.5) near |= 1 << k;
        }
        if (near || b[1] - far < floor) {
          const p = points[i];
          for (let c = 0; c < p.length; c += 3) {
            const rx = m[0] * p[c] + m[1] * p[c + 1] + m[2] * p[c + 2];
            const ry = m[3] * p[c] + m[4] * p[c + 1] + m[5] * p[c + 2];
            const rz = m[6] * p[c] + m[7] * p[c + 1] + m[8] * p[c + 2];
            const depth = floor - b[1] - ry;
            if (depth > 0) {
              touching = true;
              sunk = Math.max(sunk, depth);
              bump(b, m, inertia[i], rx, ry, rz, 0, 1, 0, 0, 0, 0, rings ? 0.32 : 0.24, 0.42);
            }
            for (let k = 0; k < 3; k++) {
              if (!(near & (1 << k))) continue;
              const o = things[k];
              const f = thingsTurned[k];
              const dx = b[0] + rx - o[0];
              const dy = b[1] + ry - o[1];
              const dz = b[2] + rz - o[2];
              const ly = f[1] * dx + f[4] * dy + f[7] * dz;
              if (Math.abs(ly) >= RING.half) continue;
              const lx = f[0] * dx + f[3] * dy + f[6] * dz;
              const lz = f[2] * dx + f[5] * dy + f[8] * dz;
              const middle = Math.max(Math.abs(lx), Math.abs(lz));
              if (middle >= RING.outer || middle <= RING.hole) continue;
              // Out by the shortest way: up, down, outwards or into the hole.
              const up = RING.half - ly;
              const down = RING.half + ly;
              const outwards = RING.outer - middle;
              const way = Math.min(up, down, outwards, middle - RING.hole);
              const axis = way === up || way === down ? 1 : Math.abs(lx) > Math.abs(lz) ? 0 : 2;
              const out = way === up ? 1 : way === down ? -1 : (way === outwards ? 1 : -1) * Math.sign(axis ? lz : lx);
              const nx = f[axis] * out;
              const ny = f[axis + 3] * out;
              const nz = f[axis + 6] * out;
              touching = true;
              bump(b, m, inertia[i], rx, ry, rz, nx, ny, nz, o[7] + o[11] * dz - o[12] * dy, o[8] + o[12] * dx - o[10] * dz, o[9] + o[10] * dy - o[11] * dx, 0.22, 0.4);
              const lift = way * 0.3;
              b[0] += nx * lift; b[1] += ny * lift; b[2] += nz * lift;
            }
          }
        }
        b[1] += sunk * 0.5;
        const drag = 1 / (1 + STEP * ((touching ? 1.6 : 0.1) + 16 * calm * calm));
        for (let k = 7; k < 13; k++) b[k] *= drag;
      }
    }
  }
  return film;
}

let longest = 5;
/** While somebody waits for a film, each turn may take as long as the wait before it. */
export const hurry = (on: boolean) => void (longest = on ? 40 : 5);

/** Develops a film a few milliseconds at a time, so that the page stays fluid. */
export async function develop(work: Generator<void, Film>): Promise<Film> {
  let end = performance.now() + 5;
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    const now = performance.now();
    if (now > end) {
      await new Promise((next) => setTimeout(next));
      const waited = performance.now() - now;
      end = now + waited + clamp(waited, 5, longest);
    }
  }
}
