import type { CategoryShapeKey } from "../domain/categories";

/** Category shape: a circle whose edge waves `n` times, with wave depth `a`. For viewBox="0 0 100 100". */
export function categoryShape(n: number, a: number): string {
  let path = "";
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * Math.PI * 2;
    const r = 47 - 47 * a + 47 * a * Math.cos(n * t);
    path += (i ? "L" : "M") + (50 + r * Math.sin(t)).toFixed(1) + " " + (50 - r * Math.cos(t)).toFixed(1);
  }
  return path + "Z";
}

/** [waves, depth] for each shape key. Any other category uses `other`. */
export const CATEGORY_SHAPES: Record<CategoryShapeKey, readonly [number, number]> = {
  dining: [8, 0.06],
  shopping: [4, 0.09],
  goingOut: [5, 0.12],
  rides: [3, 0.1],
  coffee: [6, 0.09],
  subscriptions: [10, 0.05],
  other: [7, 0.07],
};

const cache = new Map<CategoryShapeKey, string>();

/** The path for a shape key, built once. */
export function shapePath(key: CategoryShapeKey): string {
  let d = cache.get(key);
  if (d === undefined) {
    const [n, a] = CATEGORY_SHAPES[key];
    d = categoryShape(n, a);
    cache.set(key, d);
  }
  return d;
}
