import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
/** B7 exploration: no allow-list. Fails on current code (4.48:1). */
const lum = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const tokenHex = (css: string, name: string): string => {
  const m = css.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
  if (!m) throw new Error(`${name} not found`);
  return m[1];
};
describe("B7: dining card text contrast", () => {
  it("--ink on --category-dining is at least 4.5:1, with no allow-list", () => {
    const css = readFileSync("design-reference/tokens.css", "utf8");
    const ratio = contrast(tokenHex(css, "--ink"), tokenHex(css, "--category-dining"));
    expect(ratio, `ink on dining is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });
});
