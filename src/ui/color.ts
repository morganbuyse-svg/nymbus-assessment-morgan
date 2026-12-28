/** Colour helpers ported from design-reference/helpers.js. Colors are "#RRGGBB". */
const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Mix a color with white. amount 0 keeps it, 1 is white. Bar tints use 0.78. */
export function tint(hex: string, amount: number): string {
  return (
    "#" +
    channels(hex)
      .map((c) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** The soft, blurred sheen on cards and bars. Peak is its strongest white, such as 0.26. */
export function softSheen(peak: number): string {
  const stops = [0, 0.12, 0.4, 0.75, 1, 0.75, 0.4, 0.12, 0];
  const parts = stops.map((s, i) => `color-mix(in srgb, var(--surface) ${(s * peak * 100).toFixed(1)}%, transparent) ${i * 11}%`);
  return `linear-gradient(112deg, ${parts.join(", ")})`;
}

/**
 * Same mix as `tint`, for a color held in a CSS variable such as "--category-dining".
 * Tokens hold the hex values, so this keeps them in one place.
 */
export function tintVar(colorVar: string, amount: number): string {
  return `color-mix(in srgb, var(${colorVar}) ${Math.round((1 - amount) * 100)}%, white)`;
}
