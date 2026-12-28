import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { channels } from "../design-system/checks/contrast";
/** Task 11.1 (Requirements 2.1-2.3): no rating token is red, judged by hue, gradients at every stop. */
function hue(hex: string): { h: number; s: number } {
  const [r, g, b] = channels(hex).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h, s };
}
const css = readFileSync("design-reference/tokens.css", "utf8");
const raw = new Map<string, string>();
for (const m of css.matchAll(/(--[\w-]+):\s*([^;]+);/g)) raw.set(m[1], m[2]);
const stops = (name: string) => [...raw.get(name)!.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0]);
const isRed = (hex: string) => {
  const { h, s } = hue(hex);
  return (h <= 20 || h >= 340) && s > 0.4;
};
const RATING_TOKENS = [
  "--worth-it", "--worth-it-data", "--worth-it-fill", "--worth-it-edge",
  "--not-worth-it", "--not-worth-it-data", "--not-worth-it-fill", "--not-worth-it-edge",
  "--sheen-worth-it", "--sheen-not-worth-it", "--sheen-not-worth-it-soft", "--needs-you",
];
describe("rating colors are never red (2.1, 2.3)", () => {
  it.each(RATING_TOKENS)("%s has no red stop", (name) => {
    const found = stops(name);
    expect(found.length).toBeGreaterThan(0);
    for (const c of found) expect(isRed(c), `${name} ${c}`).toBe(false);
  });
  it("the red detector flags red and passes lavender and lime (the test can fail)", () => {
    expect(isRed("#E2483D")).toBe(true);
    expect(isRed("#D5CCFF")).toBe(false);
    expect(isRed("#D7F25C")).toBe(false);
  });
  it("not worth it is lavender: hue 230 to 290 at every stop (2.2)", () => {
    for (const name of ["--not-worth-it", "--not-worth-it-fill", "--not-worth-it-edge", "--sheen-not-worth-it-soft"]) {
      for (const c of stops(name)) {
        const { h } = hue(c);
        expect(h, `${name} ${c}`).toBeGreaterThan(230);
        expect(h, `${name} ${c}`).toBeLessThan(290);
      }
    }
  });
  it("no rating or status rule in src/styles uses red or the fast-food and transit category reds (2.1)", () => {
    const files = ["rating-buttons.css", "purchase-list.css", "dashboard-parts.css", "ring.css", "fresh-login-card.css"];
    for (const f of files) {
      const text = readFileSync(`src/styles/${f}`, "utf8");
      expect(text, f).not.toMatch(/\bred\b|--category-fast-food|--category-transit/);
    }
  });
});
