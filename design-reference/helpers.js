// The maths behind the design, as plain functions with no dependencies.
// Use these as they are or port them to TypeScript. Colors are "#RRGGBB".

/** Category shape: a circle whose edge waves `n` times. For viewBox="0 0 100 100". */
export function categoryShape(n, a) {
  let path = "";
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * Math.PI * 2;
    const r = 47 - 47 * a + 47 * a * Math.cos(n * t);
    path += (i ? "L" : "M") + (50 + r * Math.sin(t)).toFixed(1) + " " + (50 - r * Math.cos(t)).toFixed(1);
  }
  return path + "Z";
}

/** [waves, depth] for each category. Any other or custom category uses `other`. */
export const CATEGORY_SHAPES = {
  dining: [8, 0.06],
  shopping: [4, 0.09],
  goingOut: [5, 0.12],
  rides: [3, 0.1],
  coffee: [6, 0.09],
  subscriptions: [10, 0.05],
  other: [7, 0.07],
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Mix a color with white. amount 0 keeps it, 1 is white. Bar tints use 0.78. */
export function tint(hex, amount) {
  return "#" + channels(hex).map((c) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, "0")).join("");
}

/** WCAG relative luminance. */
export function luminance(hex) {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Lighten a category color until ink text reaches 5 to 1. Used on the spending cards in setup. The caller passes the ink color (the --ink token value). */
export function readableUnderInk(hex, ink) {
  let amount = 0;
  while (contrast(tint(hex, amount), ink) < 5 && amount < 1) amount += 0.03;
  return tint(hex, amount);
}

/** The soft, blurred sheen on cards and bars. Peak is its strongest white, such as 0.26. */
export function softSheen(peak) {
  const stops = [0, 0.12, 0.4, 0.75, 1, 0.75, 0.4, 0.12, 0];
  return `linear-gradient(112deg, ${stops.map((s, i) => `color-mix(in srgb, var(--surface) ${(s * peak * 100).toFixed(1)}%, transparent) ${i * 11}%`).join(", ")})`;
}

/**
 * What a drag means when the person lets go. Distances are in px. Below the limit, the card springs back.
 * Each result also has a button and an arrow key: right, left and down.
 */
export function ratingFromDrag(dx, dy) {
  if (dy > 90 && dy > Math.abs(dx)) return "left-out";
  if (dx > 80) return "worth-it";
  if (dx < -80) return "not-worth-it";
  return null;
}

/** How the category shape follows the finger during a drag. */
export function shapeTransform(dx, dy) {
  const scale = Math.min(1.2, Math.max(0.8, 1 + dx / 500 - dy / 700));
  return `rotate(${(dx / 5).toFixed(1)}deg) scale(${scale.toFixed(3)})`;
}

/**
 * One rounded piece of the worth-it gauge, for viewBox="0 0 300 172" with the center at 150,150.
 * start and end are percentages of the half circle, from left to right.
 * Draw it with fill and stroke in the same paint, stroke-width = strokeWidth, stroke-linejoin = round.
 */
export function gaugePiece(start, end, selected = false) {
  const [outer, inner] = selected ? [142, 96] : [137, 101];
  const length = end - start;
  const gap = Math.min(1.6, length * 0.3);
  const from = start + gap / 2;
  const to = end - gap / 2;
  const arc = ((to - from) / 100) * Math.PI * inner;
  const corner = Math.max(0.4, Math.min(10, arc / 2 - 0.3));
  const ro = outer - corner;
  const ri = inner + corner;
  const point = (r, percent, inset) => {
    const t = Math.PI * (1 - percent / 100) - inset / r;
    return `${(150 + r * Math.cos(t)).toFixed(2)} ${(150 - r * Math.sin(t)).toFixed(2)}`;
  };
  return {
    d: `M${point(ro, from, corner)}A${ro} ${ro} 0 0 1 ${point(ro, to, -corner)}L${point(ri, to, -corner)}A${ri} ${ri} 0 0 0 ${point(ri, from, corner)}Z`,
    strokeWidth: corner * 2,
  };
}

/**
 * The pieces of the dashboard ring, for viewBox="0 0 296 296" with the center at 148,148 and a radius of 130.
 * categories: [{ id, worthIt, notWorthIt }], in dollars, only ones with a rating.
 * Draw each arc twice with round ends: 20 wide in the edge color, then 16 wide in the fill.
 * Between two arcs of one category, draw `divider` 27 wide in white before the second arc.
 * The icon badge is 44 x 44, centered on `icon`.
 */
export function ringPieces(categories) {
  const point = (f) => {
    const t = f * 2 * Math.PI;
    return [+(148 + 130 * Math.sin(t)).toFixed(1), +(148 - 130 * Math.cos(t)).toFixed(1)];
  };
  const arc = (a, b) => `M${point(a).join(" ")}A130 130 0 ${b - a > 0.5 ? 1 : 0} 1 ${point(b).join(" ")}`;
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
    const piece = { id: c.id, icon: { x, y }, share, whole: arc(from, to), worthIt: null, divider: null, notWorthIt: null };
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
