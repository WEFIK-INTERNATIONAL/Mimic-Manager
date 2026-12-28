export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 0 before `from`, 1 after `to`, with a soft start and end. */
export const smooth = (from: number, to: number, value: number) => {
  const k = clamp((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};

/** Rises between a and b, stays, and falls between c and d. */
export const swell = (a: number, b: number, c: number, d: number, value: number) => smooth(a, b, value) * (1 - smooth(c, d, value));

export interface Spring {
  at: number;
  speed: number;
}

/** Moves a spring towards its goal. Its speed never jumps, and it never swings past. `time` is how far it lags behind, in seconds. */
export function follow(spring: Spring, goal: number, time: number, seconds: number) {
  const w = 2 / time;
  const off = spring.at - goal;
  const push = (spring.speed + w * off) * seconds;
  const fade = Math.exp(-w * seconds);
  spring.at = goal + (off + push) * fade;
  spring.speed = (spring.speed - w * push) * fade;
  return spring.at;
}

export const prefersStillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
