import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
/**
 * Preservation (3.10): every text and background pair except ink on dining passes 4.5:1.
 * Passes on current code and keeps passing after the dining token is lightened.
 * **Validates: Requirements 3.10**
 */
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
const css = readFileSync("design-reference/tokens.css", "utf8");
const tokens = new Map<string, string>();
for (const m of css.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) tokens.set(m[1], m[2]);
const whiteText = new Set(
  [...css.matchAll(/(--[\w-]+):\s*#[0-9A-Fa-f]{6};\s*\/\*[^*]*white text/g)].map((m) => m[1]),
);
const hex = (name: string): string => {
  const v = tokens.get(name);
  if (!v) throw new Error(`token ${name} not found`);
  return v;
};
const pairs: Array<[string, string, string, string]> = [];
for (const bg of ["--worth-it", "--not-worth-it", "--needs-you", "--canvas", "--surface", "--fill"]) {
  pairs.push(["--ink", bg, hex("--ink"), hex(bg)]);
}
for (const bg of ["--canvas", "--surface"]) pairs.push(["--ink-muted", bg, hex("--ink-muted"), hex(bg)]);
pairs.push(["white", "--ink", "#FFFFFF", hex("--ink")]);
for (const bg of [...tokens.keys()].filter((k) => k.startsWith("--category-") && k !== "--category-dining")) {
  const white = whiteText.has(bg);
  pairs.push([white ? "white" : "--ink", bg, white ? "#FFFFFF" : hex("--ink"), hex(bg)]);
}
describe("contrast preservation: every pair except dining", () => {
  it("covers every other category color in tokens.css", () => {
    const categories = [...tokens.keys()].filter((k) => k.startsWith("--category-"));
    expect(categories.length).toBeGreaterThan(1);
    expect(pairs.filter(([, bg]) => bg.startsWith("--category-"))).toHaveLength(categories.length - 1);
    expect(pairs.some(([, bg]) => bg === "--category-dining")).toBe(false);
  });
  it.each(pairs)("%s on %s is at least 4.5:1", (_fg, _bg, fgHex, bgHex) => {
    expect(contrast(fgHex, bgHex)).toBeGreaterThanOrEqual(4.5);
  });
  it("the dining color still reads as the system blue", () => {
    expect(hex("--category-dining")).toMatch(/^#[0-9A-F]{6}$/i);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex("--category-dining").slice(i, i + 2), 16));
    expect(b).toBeGreaterThan(r + 60);
    expect(b).toBeGreaterThan(g);
  });
});
