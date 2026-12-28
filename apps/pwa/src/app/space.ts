/** Directions, rotations and the camera of the 3D scene, and how HTML finds its place in it. */
import { lerp, smooth } from './motion';

export type Vec = [number, number, number];
/** A rotation as a quaternion: x, y, z, w. */
export type Turn = [number, number, number, number];

export const FLOOR = -1.3;
/** Height of the camera above the page when the flight ends. */
export const LANDING = 1.15;

export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => {
  const length = Math.sqrt(dot(a, a)) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
export const around = (axis: Vec, angle: number): Turn => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
/** First b, then a. */
export const both = (a: Turn, b: Turn): Turn => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];

/** From a body's own coordinates to the room's, column by column as WebGL wants it. `body` holds x, y, z and the rotation. */
export function matrix(body: ArrayLike<number>, back = false): number[] {
  const [px, py, pz, x, y, z, w] = [0, 1, 2, 3, 4, 5, 6].map((i) => body[i]);
  const r = [
    1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y),
    2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x),
    2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)
  ];
  if (!back) return [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, px, py, pz, 1];
  return [
    r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0,
    -(r[0] * px + r[1] * py + r[2] * pz), -(r[3] * px + r[4] * py + r[5] * pz), -(r[6] * px + r[7] * py + r[8] * pz), 1
  ];
}

const times = (a: number[], b: number[]) => {
  const out = new Array<number>(16);
  for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) out[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
  return out;
};

/** Where the stack stands in the window, and how the camera looks at it. */
export interface Shot {
  /** Where the middle of the stack appears, as a share of the window. */
  x: number;
  y: number;
  /** Pixels per unit. A ring is two units wide. */
  scale: number;
  /** Degrees. */
  yaw: number;
  pitch: number;
  /** 0 to 1: the flight down through the rings, ending on `target`. */
  dive: number;
}

/** Where the page has to land, in pixels of the window. */
export interface Target {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Which part of the picture shows when its sides are cropped: 0 left, 1 right. */
  crop: number;
}

export interface Camera {
  width: number;
  height: number;
  eye: Vec;
  right: Vec;
  up: Vec;
  back: Vec;
  /** Distance from the camera at which one unit is one pixel. */
  focal: number;
  /** From the room to the screen. */
  view: number[];
}

export function camera(shot: Shot, target: Target | null, width: number, height: number): Camera {
  const { dive } = shot;
  const down = smooth(0, 0.45, dive);
  const fall = smooth(0.12, 1, dive);
  const lens = (lerp(16, 45, smooth(0.1, 0.8, dive)) * Math.PI) / 360;
  const focal = height / 2 / Math.tan(lens);
  const yaw = (lerp(shot.yaw, 0, down) * Math.PI) / 180;
  const pitch = (lerp(shot.pitch, 89.99, down) * Math.PI) / 180;
  const look = lerp(0.1, FLOOR + 0.02, fall);
  const far = Math.exp(lerp(Math.log(focal / shot.scale), Math.log(LANDING), fall));
  const back: Vec = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const right: Vec = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = cross(back, right);
  const eye = add([0, look, 0], back, far);
  const x = lerp(shot.x, target ? (target.x + target.width / 2) / width : 0.5, fall);
  const y = lerp(shot.y, target ? (target.y + target.height / 2) / height : 0.5, fall);
  const [near, end] = [0.05, 60];
  const lensMatrix = [(2 * focal) / width, 0, 0, 0, 0, (2 * focal) / height, 0, 0, 1 - 2 * x, 2 * y - 1, (end + near) / (near - end), -1, 0, 0, (2 * end * near) / (near - end), 0];
  const place = [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1];
  return { width, height, eye, right, up, back, focal, view: times(lensMatrix, place) };
}

/** The direction from the camera to a point of the window. Its share along the camera's axis is 1. */
function ray({ view, width, height, focal, right, up, back }: Camera, px: number, py: number): Vec {
  // The lens is shifted, so that the stack can stand beside the text. Find where its axis meets the window.
  const axis = add([0, 0, 0], back, -1);
  const w = axis[0] * view[3] + axis[1] * view[7] + axis[2] * view[11];
  const ax = ((axis[0] * view[0] + axis[1] * view[4] + axis[2] * view[8]) / w + 1) * (width / 2);
  const ay = (1 - (axis[0] * view[1] + axis[1] * view[5] + axis[2] * view[9]) / w) * (height / 2);
  return add(add(axis, right, (px - ax) / focal), up, -(py - ay) / focal);
}

/** The spot behind a point of the window, on the plane that is parallel to the window and `distance` away from the camera. */
export const spot = (from: Camera, px: number, py: number, distance: number): Vec => add(from.eye, ray(from, px, py), distance);

/** The spot on the floor behind a point of the window. */
export function floorSpot(from: Camera, px: number, py: number): Vec {
  const way = ray(from, px, py);
  return add(from.eye, way, (FLOOR - from.eye[1]) / way[1]);
}

/** The CSS transform that shows an element, laid out at `box`, where its body is now. The element's transform-origin has to be 0 0. */
export function inRoom(from: Camera, box: { left: number; top: number; width: number; height: number }, perUnit: number, body: ArrayLike<number>): string {
  const m = times(from.view, matrix(body));
  // To the pixels of the window, seen from the element's own corner.
  const column = (x: number, y: number, one: number) => {
    const [cx, cy, cw] = [0, 1, 3].map((r) => m[r] * x + m[r + 4] * y + m[r + 12] * one);
    return [((cx + cw) / 2) * from.width - box.left * cw, ((cw - cy) / 2) * from.height - box.top * cw, cw];
  };
  const a = column(1 / perUnit, 0, 0);
  const b = column(0, -1 / perUnit, 0);
  const c = column(-box.width / 2 / perUnit, box.height / 2 / perUnit, 1);
  const f = (v: number) => (v / c[2]).toFixed(7);
  return `matrix3d(${f(a[0])},${f(a[1])},0,${f(a[2])},${f(b[0])},${f(b[1])},0,${f(b[2])},0,0,1,0,${f(c[0])},${f(c[1])},0,1)`;
}
