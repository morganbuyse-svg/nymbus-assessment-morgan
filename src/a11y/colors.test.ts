import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Ported from design-reference/helpers.js. */
const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function hsl(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = channels(hex).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: h * 60, s, l };
}

const css = readFileSync("design-reference/tokens.css", "utf8");
const tokens = new Map<string, string>();
for (const m of css.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\b([^;]*);/g)) tokens.set(m[1], m[2]);
const whiteTextTokens = new Set(
  [...css.matchAll(/(--[\w-]+):\s*#[0-9A-Fa-f]{6};\s*\/\*[^*]*white text/g)].map((m) => m[1]),
);
const hex = (name: string): string => {
  const v = tokens.get(name);
  if (!v) throw new Error(`token ${name} not found in tokens.css`);
  return v;
};

describe("tokens.css parsing", () => {
  it("finds the tokens and the two white-text categories", () => {
    expect(tokens.size).toBeGreaterThan(30);
    expect([...whiteTextTokens].sort()).toEqual(["--category-subscriptions", "--category-utilities"]);
  });
});

describe("rating colors are never red (14.1)", () => {
  it.each(["--worth-it", "--worth-it-data", "--not-worth-it", "--not-worth-it-data"])("%s is not red", (name) => {
    const { h, s } = hsl(hex(name));
    const nearRed = (h <= 20 || h >= 340) && s > 0.4;
    expect(nearRed, `${name} ${hex(name)} hue ${h.toFixed(0)} sat ${s.toFixed(2)}`).toBe(false);
  });

  it("not worth it is lavender (violet hue)", () => {
    const { h } = hsl(hex("--not-worth-it"));
    expect(h).toBeGreaterThan(230);
    expect(h).toBeLessThan(290);
  });
});

describe("text contrast is at least 4.5 to 1 (14.4)", () => {
  const categories = [...tokens.keys()].filter((k) => k.startsWith("--category-"));
  const pairs: Array<[string, string, string]> = [];
  for (const bg of ["--worth-it", "--not-worth-it", "--needs-you", "--canvas", "--surface", "--fill"]) {
    pairs.push(["--ink", bg, hex("--ink")]);
  }
  for (const bg of ["--canvas", "--surface"]) pairs.push(["--ink-muted", bg, hex("--ink-muted")]);
  pairs.push(["white", "--ink (primary button)", "#FFFFFF"]);
  for (const bg of categories) {
    const white = whiteTextTokens.has(bg);
    pairs.push([white ? "white" : "--ink", bg, white ? "#FFFFFF" : hex("--ink")]);
  }

  /**
   * Known design-token shortfalls, reported rather than fixed because a fix changes how the design looks.
   * Remove an entry once the token is adjusted. The test below fails if an entry starts passing.
   */
  const KNOWN_SHORTFALLS = new Set(["--ink on --category-dining"]);

  it("every text and background pair the screens use passes", () => {
    const failures: string[] = [];
    for (const [fg, bg, fgHex] of pairs) {
      const bgHex = bg.startsWith("--ink") ? hex("--ink") : hex(bg);
      const ratio = contrast(fgHex, bgHex);
      if (ratio < 4.5 && !KNOWN_SHORTFALLS.has(`${fg} on ${bg}`)) failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });

  it("known shortfalls are still short (so the list stays honest)", () => {
    expect(contrast(hex("--ink"), hex("--category-dining"))).toBeLessThan(4.5);
  });

  it("the review card category tag (white on near-ink) passes", () => {
    expect(contrast("#FFFFFF", hex("--ink"))).toBeGreaterThanOrEqual(4.5);
  });

  it("contrast port matches known values", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBeCloseTo(1, 5);
  });
});
