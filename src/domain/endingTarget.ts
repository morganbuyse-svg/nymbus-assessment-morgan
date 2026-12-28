/**
 * Where an ending lands on the dashboard. The Dashboard marks the middle of its graph with
 * `data-ending-target`, and the ending measures it when it starts to leave, so a card above the graph
 * (such as 3.7) moves the landing point with it.
 */

/** Share of the screen height used when the graph is not found. */
const FALLBACK_SHARE = 0.34;

export interface TargetRect {
  top: number;
  height: number;
}

/** The middle of the ring: the rectangle's middle, or 34% of the viewport height with no rectangle. */
export function ringMiddleY(rect: TargetRect | null, viewportHeight: number): number {
  return rect ? rect.top + rect.height / 2 : viewportHeight * FALLBACK_SHARE;
}

/** The value for `--by`: how far the badge moves to reach the ring's middle. Negative is up. */
export function badgeOffset(ringMiddle: number, badgeMiddleY: number): number {
  return ringMiddle - badgeMiddleY;
}

/** The rectangle of the element marked `data-ending-target`, or null when there is none. */
export function measureRingMiddle(root: ParentNode = document): TargetRect | null {
  const el = root.querySelector("[data-ending-target]");
  if (!el) return null;
  const { top, height } = el.getBoundingClientRect();
  return { top, height };
}
