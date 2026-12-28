import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { channels, contrast } from "../design-system/checks/contrast";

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
  it("finds the tokens and the six white-text categories named in design-system.md", () => {
    expect(tokens.size).toBeGreaterThan(30);
    expect([...whiteTextTokens].sort()).toEqual([
      "--category-clothes",
      "--category-gas-and-parking",
      "--category-gifts",
      "--category-home-goods",
      "--category-pets",
      "--category-subscriptions",
    ]);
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

  it("every text and background pair the screens use passes", () => {
    const failures: string[] = [];
    for (const [fg, bg, fgHex] of pairs) {
      const bgHex = bg.startsWith("--ink") ? hex("--ink") : hex(bg);
      const ratio = contrast(fgHex, bgHex);
      if (ratio < 4.5) failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });

  it("ink on --category-dining reaches 4.5:1", () => {
    expect(contrast(hex("--ink"), hex("--category-dining"))).toBeGreaterThanOrEqual(4.5);
  });

  it("the review card category tag (white on near-ink) passes", () => {
    expect(contrast("#FFFFFF", hex("--ink"))).toBeGreaterThanOrEqual(4.5);
  });

  it("contrast port matches known values", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBeCloseTo(1, 5);
  });
});
describe("choice tile text and drawings on screens 2.1 and 2.2 (onboarding Requirement 8.4)", () => {
  const tileShapes = [
    ...[...tokens.keys()].filter((k) => k.startsWith("--category-") && k !== "--category-none"),
    "--brand-violet",
    "--brand-sky",
    "--reward-learning",
  ];
  it("the 14px tile label is ink on the white tile, picked or not, at 4.5 to 1", () => {
    for (const bg of ["--canvas", "--surface"]) expect(contrast(hex("--ink"), hex(bg)), bg).toBeGreaterThanOrEqual(4.5);
  });
  it("the unpicked outline is --line-tile on white, at 3 to 1 (a graphic, not text)", () => {
    expect(contrast(hex("--line-tile"), hex("--surface"))).toBeGreaterThanOrEqual(3);
  });
  it("the ink icon on each shape color reaches 3 to 1", () => {
    const failures: string[] = [];
    for (const bg of tileShapes) {
      const ratio = contrast(hex("--ink"), hex(bg));
      if (ratio < 3) failures.push(`--ink icon on ${bg}: ${ratio.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });
});
