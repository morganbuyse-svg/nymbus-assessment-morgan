import type { Rating } from "./types";

/**
 * What a drag means when the person lets go. Distances are in px.
 * Below the limit, the card springs back (null).
 */
export function classifyDrag(dx: number, dy: number): Rating | null {
  if (dy > 90 && dy > Math.abs(dx)) return "left-out";
  if (dx > 80) return "worth-it";
  if (dx < -80) return "not-worth-it";
  return null;
}

/**
 * How far each rating tile is pulled by a drag, 0 to 1. It reaches 1 at the 80px that records the rating.
 * A drag away from a tile, or mostly downward (Leave out), gives that tile 0.
 */
export function pullToward(dx: number, dy: number): { worthIt: number; notWorthIt: number } {
  if (classifyDrag(0, dy) === "left-out" && dy > Math.abs(dx)) return { worthIt: 0, notWorthIt: 0 };
  const unit = (n: number) => Math.min(1, Math.max(0, n / 80));
  return { worthIt: unit(dx), notWorthIt: unit(-dx) };
}

/** How the category shape follows the finger during a drag. */
export function shapeTransform(dx: number, dy: number): string {
  const scale = Math.min(1.2, Math.max(0.8, 1 + dx / 500 - dy / 700));
  return `rotate(${(dx / 5).toFixed(1)}deg) scale(${scale.toFixed(3)})`;
}
