export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 0 before `from`, 1 after `to`, with a soft start and end. */
export const smooth = (from: number, to: number, value: number) => {
  const k = clamp((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};

/** Rises between a and b, stays, and falls between c and d. */
export const swell = (a: number, b: number, c: number, d: number, value: number) => smooth(a, b, value) * (1 - smooth(c, d, value));

export const prefersStillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
