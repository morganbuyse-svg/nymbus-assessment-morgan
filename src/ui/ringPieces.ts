/**
 * The pieces of the dashboard ring, for viewBox="0 0 296 296" with the center at 148,148 and a radius of 130.
 * Ported from `ringPieces` in design-reference/helpers.js with the same numbers (ringPieces.test.ts checks they match).
 * Draw each arc twice with round ends: 20 wide in the edge color, then 16 wide in the fill.
 * Between two arcs of one category, draw `divider` 27 wide in white before the second arc.
 */
export interface RingInput {
  /** Category id such as "dining". */
  id: string;
  /** Dollars rated worth it. */
  worthIt: number;
  /** Dollars rated not worth it. */
  notWorthIt: number;
}
export interface RingPiece {
  id: string;
  /** Center of the 44px icon badge. */
  icon: { x: number; y: number };
  /** Worth-it share of the category's rated money, 0 to 1. */
  share: number;
  whole: string;
  worthIt: string | null;
  divider: string | null;
  notWorthIt: string | null;
}
export function ringPieces(categories: readonly RingInput[]): RingPiece[] {
  const point = (f: number): [number, number] => {
    const t = f * 2 * Math.PI;
    return [+(148 + 130 * Math.sin(t)).toFixed(1), +(148 - 130 * Math.cos(t)).toFixed(1)];
  };
  const arc = (a: number, b: number) => `M${point(a).join(" ")}A130 130 0 ${b - a > 0.5 ? 1 : 0} 1 ${point(b).join(" ")}`;
  const sorted = categories
    .map((c) => ({ ...c, total: c.worthIt + c.notWorthIt }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
  const all = sorted.reduce((n, c) => n + c.total, 0);
  const sizes = sorted.map((c) => Math.max(8, (c.total / all) * 100));
  const sum = sizes.reduce((n, s) => n + s, 0);
  let at = 0;
  return sorted.map((c, i) => {
    const length = sizes[i] / sum;
    const from = at + 0.0165;
    const to = at + length - 0.0165;
    at += length;
    const [x, y] = point(from + 0.0147);
    const share = c.worthIt / c.total;
    const piece: RingPiece = { id: c.id, icon: { x, y }, share, whole: arc(from, to), worthIt: null, divider: null, notWorthIt: null };
    if (share === 1) piece.worthIt = piece.whole;
    else if (share === 0) piece.notWorthIt = piece.whole;
    else {
      const split = Math.min(to - 0.012, Math.max(from + 0.066, from + 0.0416 + share * (to - from - 0.0416)));
      piece.worthIt = arc(from, split);
      piece.divider = piece.notWorthIt = arc(split, to);
    }
    return piece;
  });
}
