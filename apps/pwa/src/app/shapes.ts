/** The shapes of the 3D scene, as plain numbers. */
import letters from './letters.json';
import { add, cross, dot, unit, type Vec } from './space';

/** Half sizes of a ring: outside, hole, height, and the radii of its edges and corners. */
export const RING = { outer: 1.035, hole: 0.655, half: 0.085, bevel: 0.034, round: 0.235, holeRound: 0.105 };
/** Half the size of the glass cube. */
export const CUBE = 0.52;
export const CARD = { width: 0.86, height: 0.72 };
/** Half the thickness of a pane of glass. */
const PANE = 0.012;

/** Corners as x, y, z, normal x, y, z and body, and the triangles between them. */
export class Mesh {
  corners: number[] = [];
  triangles: number[] = [];
  body = 0;
  get next() {
    return this.corners.length / 7;
  }
  corner(p: Vec, n: Vec) {
    this.corners.push(...p, ...n, this.body);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.triangles.push(a, b, c, a, c, d);
  }
}

/** A flat square ring with round corners and polished edges. */
export function ring(mesh: Mesh) {
  const { outer, hole, half, bevel, round, holeRound } = RING;
  const [CORNER, EDGE] = [14, 5];
  const loops = 4 * (CORNER + 1);
  const section = 4 * (EDGE + 1);
  const first = mesh.next;
  for (let i = 0; i < loops; i++) {
    const quarter = Math.floor(i / (CORNER + 1));
    const a = ((quarter + (i % (CORNER + 1)) / CORNER) * Math.PI) / 2;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const [sx, sz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][quarter];
    for (let j = 0; j < section; j++) {
      const b = ((Math.floor(j / (EDGE + 1)) + (j % (EDGE + 1)) / EDGE - 1) * Math.PI) / 2;
      const inner = j >= section / 2;
      const [edge, r] = inner ? [hole, holeRound] : [outer, round];
      const [out, up] = [Math.cos(b), Math.sin(b)];
      // From the middle of the round edge, outwards by its radius.
      const reach = r + (inner ? bevel : -bevel) + bevel * out;
      const y = (b > 0 && b < Math.PI ? 1 : -1) * (half - bevel) + bevel * up;
      mesh.corner([sx * (edge - r) + cx * reach, y, sz * (edge - r) + cz * reach], [cx * out, up, cz * out]);
    }
  }
  for (let i = 0; i < loops; i++) {
    for (let j = 0; j < section; j++) {
      const [a, b, k] = [first + i * section, first + ((i + 1) % loops) * section, (j + 1) % section];
      mesh.quad(a + j, a + k, b + k, b + j);
    }
  }
}

/** The glass cube, with round edges. */
export function cube(mesh: Mesh) {
  const [STEPS, ROUND] = [5, 0.045];
  const angles = Array.from({ length: 2 * STEPS + 2 }, (_, i) => ((i <= STEPS ? i / STEPS - 1 : (i - STEPS - 1) / STEPS) * Math.PI) / 4);
  const size = angles.length;
  for (const axis of [0, 1, 2]) {
    for (const sign of [-1, 1]) {
      const first = mesh.next;
      angles.forEach((u, i) =>
        angles.forEach((v, j) => {
          const side = (x: number, y: number, z: number): Vec => {
            const p: Vec = [0, 0, 0];
            p[axis] = x;
            p[(axis + 1) % 3] = y;
            p[(axis + 2) % 3] = z;
            return p;
          };
          const normal = unit(side(sign, Math.tan(u), Math.tan(v)));
          const flat = CUBE - ROUND;
          mesh.corner(add(side(sign * flat, i <= STEPS ? -flat : flat, j <= STEPS ? -flat : flat), normal, ROUND), normal);
          if (!i || !j) return;
          const d = first + i * size + j;
          if (sign > 0) mesh.quad(d - size - 1, d - 1, d, d - size);
          else mesh.quad(d - size, d, d - 1, d - size - 1);
        })
      );
    }
  }
}

/** The small page: a thin card whose front looks along z. */
export function card(mesh: Mesh) {
  const first = mesh.next;
  const [a, b] = [CARD.width / 2, CARD.height / 2];
  for (const z of [1, -1]) for (const [x, y] of [[-a, -b], [a, -b], [a, b], [-a, b]]) mesh.corner([x, y, z * 0.012], [0, 0, z]);
  mesh.quad(first, first + 1, first + 2, first + 3);
  mesh.quad(first + 7, first + 6, first + 5, first + 4);
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    mesh.quad(first + i, first + i + 4, first + k + 4, first + k);
  }
}

/** A piece of a broken pane: a flat polygon around its own middle. */
export interface Splinter {
  outline: [number, number][];
  middle: Vec;
  /** Across the pane, up, and out of it. */
  frame: [Vec, Vec, Vec];
}

/** The six sides of the cube, each broken from the point where it was hit. The same on every visit. */
export const SPLINTERS: Splinter[] = (() => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const all: Splinter[] = [];
  for (const axis of [0, 1, 2]) {
    for (const sign of [-1, 1]) {
      const out: Vec = [0, 0, 0];
      const across: Vec = [0, 0, 0];
      out[axis] = sign;
      across[(axis + 1) % 3] = 1;
      const up = cross(out, across);
      const hit = [(random() - 0.5) * CUBE, (random() - 0.5) * CUBE];
      // Points on circles around the hit give the long, thin pieces of a real break.
      const points = [[3, 0.18], [5, 0.5], [5, 0.98]].flatMap(([count, radius]) => {
        const start = random() * 7;
        return Array.from({ length: count }, (_, i) => {
          const a = start + ((i + (random() - 0.5) * 0.7) / count) * Math.PI * 2;
          const r = radius * (0.96 + random() * 0.48) * CUBE;
          return [hit[0] + Math.cos(a) * r, hit[1] + Math.sin(a) * r];
        });
      });
      for (const own of points) {
        // What is nearer to this point than to any other.
        let cell: [number, number][] = [[-CUBE, -CUBE], [CUBE, -CUBE], [CUBE, CUBE], [-CUBE, CUBE]];
        for (const other of points) {
          if (other === own) continue;
          const [nx, ny] = [other[0] - own[0], other[1] - own[1]];
          const limit = (other[0] ** 2 + other[1] ** 2 - own[0] ** 2 - own[1] ** 2) / 2;
          const away = (p: [number, number]) => p[0] * nx + p[1] * ny - limit;
          cell = cell.flatMap((a, i) => {
            const b = cell[(i + 1) % cell.length];
            const [da, db] = [away(a), away(b)];
            const k = da / (da - db);
            const kept: [number, number][] = da <= 0 ? [a] : [];
            if (da * db < 0) kept.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
            return kept;
          });
        }
        const [cx, cy] = [0, 1].map((k) => cell.reduce((sum, p) => sum + p[k], 0) / cell.length);
        const outline = cell.map((p): [number, number] => [p[0] - cx, p[1] - cy]);
        if (cell.length < 3 || Math.max(...outline.map((p) => Math.hypot(...p))) < 0.03) continue;
        all.push({ outline, middle: add(add(add([0, 0, 0], out, CUBE - PANE), across, cx), up, cy), frame: [across, up, out] });
      }
    }
  }
  return all;
})();

export function splinter(mesh: Mesh, { outline, frame: [across, up, out] }: Splinter) {
  const at = ([x, y]: [number, number], z: number) => add(add(add([0, 0, 0], across, x * 0.992), up, y * 0.992), out, z);
  for (const face of [1, -1]) {
    const first = mesh.next;
    for (const p of outline) mesh.corner(at(p, face * PANE), add([0, 0, 0], out, face));
    for (let i = 1; i < outline.length - 1; i++) mesh.triangles.push(first, first + (face > 0 ? i : i + 1), first + (face > 0 ? i + 1 : i));
  }
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    // The sides have shorter normals, which tells the shader that they are edges.
    const n = add([0, 0, 0], unit(add(add([0, 0, 0], across, b[1] - a[1]), up, a[0] - b[0])), 0.5);
    const first = mesh.next;
    for (const [p, z] of [[a, PANE], [a, -PANE], [b, -PANE], [b, PANE]] as const) mesh.corner(at(p, z), n);
    mesh.quad(first, first + 1, first + 2, first + 3);
  });
}

/** Outlines and triangles of the headlines' letters, made by scripts/site/letters.py. */
const GLYPHS: Record<string, { c: number[][]; t: number[] }> = letters.glyphs;
const { em: EM } = letters;
/** Where the letters stand below the top of their line, as a share of the font size. */
export const ASCENT: number = letters.ascent;

export const isSolid = (text: string) => Array.from(text).every((letter) => !letter.trim() || letter in GLYPHS);

/** The box around a letter, in shares of the font size, seen from where it starts on the line. */
export function letterBox(char: string) {
  const flat = GLYPHS[char].c.flat();
  const side = (odd: number) => {
    const values = flat.filter((_, i) => i % 2 === odd);
    return [Math.min(...values) / EM, Math.max(...values) / EM];
  };
  const [[left, right], [bottom, top]] = [side(0), side(1)];
  return { x: (left + right) / 2, y: (bottom + top) / 2, width: right - left, height: top - bottom };
}

/** Half the thickness of a letter, as a share of the font size. */
export const THICK = 0.09;
const carved = new Map<string, Mesh>();

/** Cuts a letter of size 1 out of a slab, around its own middle, unless that has been done before. Returns whether it had to. */
export function carve(char: string) {
  if (carved.has(char)) return false;
  const mesh = new Mesh();
  carved.set(char, mesh);
  const { c: rings, t: triangles } = GLYPHS[char];
  const box = letterBox(char);
  const half = THICK;
  const bevel = 0.016;
  const outline = rings.map((flat) => {
    const points = Array.from({ length: flat.length / 2 }, (_, i): Vec => [flat[i * 2] / EM - box.x, flat[i * 2 + 1] / EM - box.y, 0]);
    return points.map((p, i) => {
      const before = unit(add(p, points[(i + points.length - 1) % points.length], -1));
      const after = unit(add(points[(i + 1) % points.length], p, -1));
      const sides: Vec[] = [[before[1], -before[0], 0], [after[1], -after[0], 0]];
      const mean = unit(add(sides[0], sides[1]));
      // The front is a little smaller than the letter, which leaves room for the polished edge.
      const inner = add(p, mean, -bevel / Math.max(0.5, dot(mean, sides[0])));
      // A sharp corner has two sides, a curve has one.
      return { p, inner, normals: dot(sides[0], sides[1]) > 0.8 ? [mean] : sides };
    });
  });
  for (const face of [1, -1]) {
    const first = mesh.next;
    for (const { inner } of outline.flat()) mesh.corner([inner[0], inner[1], face * half], [0, 0, face]);
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]].map((v) => v + first);
      mesh.triangles.push(...(face > 0 ? [a, b, c] : [a, c, b]));
    }
  }
  for (const loop of outline) {
    const first = mesh.next;
    for (const { p, inner, normals } of loop) {
      for (const n of normals) {
        mesh.corner([inner[0], inner[1], half], unit(add([0, 0, 1], n, 0.45)));
        mesh.corner([p[0], p[1], half - bevel], unit(add(n, [0, 0, 1], 0.35)));
        mesh.corner([p[0], p[1], bevel - half], unit(add(n, [0, 0, -1], 0.35)));
        mesh.corner([inner[0], inner[1], -half], unit(add([0, 0, -1], n, 0.45)));
      }
    }
    const last = mesh.next;
    for (let a = first; a < last; a += 4) {
      const b = a + 4 < last ? a + 4 : first;
      for (let k = 0; k < 3; k++) mesh.quad(a + k, a + k + 1, b + k + 1, b + k);
    }
  }
  return true;
}

export function letter(mesh: Mesh, char: string, size: number) {
  carve(char);
  const { corners: c, triangles } = carved.get(char)!;
  const first = mesh.next;
  for (let i = 0; i < c.length; i += 7) mesh.corners.push(c[i] * size, c[i + 1] * size, c[i + 2] * size, c[i + 3], c[i + 4], c[i + 5], mesh.body);
  for (const corner of triangles) mesh.triangles.push(first + corner);
}
