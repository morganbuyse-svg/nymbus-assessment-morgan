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

/** How the category shape follows the finger during a drag. */
export function shapeTransform(dx: number, dy: number): string {
  const scale = Math.min(1.2, Math.max(0.8, 1 + dx / 500 - dy / 700));
  return `rotate(${(dx / 5).toFixed(1)}deg) scale(${scale.toFixed(3)})`;
}
