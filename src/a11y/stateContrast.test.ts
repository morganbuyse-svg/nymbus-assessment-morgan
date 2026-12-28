import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { channels, contrast } from "../design-system/checks/contrast";
/**
 * Task 11.1 (Requirements 2.1-2.3, 3.1-3.3): every text and background pair, in each state, from tokens.css.
 * Gradients are checked at every stop. Opacity is blended over the backdrop, as the browser draws it.
 */
const css = readFileSync("design-reference/tokens.css", "utf8");
const raw = new Map<string, string>();
for (const m of css.matchAll(/(--[\w-]+):\s*([^;]+);/g)) raw.set(m[1], m[2]);
const hexStops = (name: string): string[] => {
  const v = raw.get(name);
  if (!v) throw new Error(`token ${name} missing`);
  return [...v.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase());
};
const hex1 = (name: string) => hexStops(name)[0];
const toHex = (c: number[]) => `#${c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
/** `fg` drawn at `alpha` over `bg`. */
const blend = (fg: string, bg: string, alpha: number) => {
  const f = channels(fg);
  const b = channels(bg);
  return toHex(f.map((x, i) => x * alpha + b[i] * (1 - alpha)));
};
/** Token value for rgb(r g b / a%) as [hex, alpha]. */
const rgba = (name: string): [string, number] => {
  const m = raw.get(name)!.match(/rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)/);
  if (!m) throw new Error(`${name} is not rgb()`);
  return [toHex([+m[1], +m[2], +m[3]]), +m[4] / 100];
};
const WHITE = "#FFFFFF";
const INK = hex1("--ink");
const MUTED = hex1("--ink-muted");
const SURFACE = hex1("--surface");

interface Pair { name: string; fg: string; bgs: string[] }
const pairs: Pair[] = [];
const add = (name: string, fg: string, bgs: string[]) => pairs.push({ name, fg, bgs });

// Primary button
add("primary default/focus (white on ink)", SURFACE, [INK]);
add("primary hover", SURFACE, [hex1("--button-primary-hover")]);
add("primary hover (opacity .88 in components.css, over canvas)", blend(SURFACE, SURFACE, 1), [blend(INK, hex1("--canvas"), 0.88)]);
add("primary pressed", SURFACE, [hex1("--button-primary-pressed")]);
add("primary disabled (ink on track)", INK, [hex1("--track")]);
// Secondary, large secondary, tertiary, icon, quiet pill
const [secHover] = rgba("--button-secondary-hover");
const secHoverA = rgba("--button-secondary-hover")[1];
const secPressedA = rgba("--button-secondary-pressed")[1];
const canvas = hex1("--canvas");
add("secondary default", INK, [canvas]);
add("secondary hover", INK, [blend(secHover, canvas, secHoverA), hex1("--fill")]);
add("secondary pressed", INK, [blend(secHover, canvas, secPressedA), hex1("--line")]);
add("secondary disabled (muted)", MUTED, [canvas]);
add("secondary on color default", INK, hexStops("--category-rides"));
add("secondary on color disabled (ink, track outline)", INK, hexStops("--category-rides"));
add("tertiary default", INK, [canvas]);
add("tertiary hover", INK, [hex1("--fill")]);
add("tertiary disabled", MUTED, [canvas]);
add("icon default", INK, [hex1("--fill")]);
add("icon hover", INK, [hex1("--line")]);
add("icon disabled (muted)", MUTED, [canvas, hex1("--fill")]);
add("quiet pill default", INK, [hex1("--fill")]);
add("quiet pill hover", INK, [hex1("--line")]);
add("quiet pill pressed", INK, [hex1("--track")]);
add("quiet pill disabled (muted)", MUTED, [hex1("--fill")]);
// Rating buttons, banner, money cards, rating marks: ink on every gradient stop
add("rating worth it", INK, hexStops("--worth-it-fill"));
add("rating not worth it", INK, hexStops("--not-worth-it-fill"));
add("rating buttons disabled (ink on fill)", INK, [hex1("--fill")]);
add("rating chosen corner (white on ink)", WHITE, [INK]);
add("leave pill default", INK, [hex1("--fill")]);
add("leave pill hover", INK, [hex1("--track")]);
add("leave pill disabled (muted)", MUTED, [hex1("--fill")]);
add("banner", INK, hexStops("--sheen-worth-it"));
add("not worth it small icon", INK, hexStops("--sheen-not-worth-it-soft"));
// Review cards: every category, text color as the tokens file marks it
const whiteText = new Set([...css.matchAll(/(--category-[\w-]+):\s*#[0-9A-Fa-f]{6};\s*\/\*[^*]*white text/g)].map((m) => m[1]));
for (const name of raw.keys()) {
  if (!name.startsWith("--category-")) continue;
  add(`review card ${name}`, whiteText.has(name) ? WHITE : INK, [hex1(name)]);
}
add("review card tag", WHITE, [blend(...([INK, canvas, rgba("--card-tag-fill")[1]] as [string, string, number]))]);
// Choice tile: default, picked, faded
add("choice tile default / picked", INK, [SURFACE]);
add("choice tile faded (ink on fill)", INK, [hex1("--fill")]);
// Cards and panels
add("white card text", INK, [SURFACE]);
add("white card muted text", MUTED, [SURFACE]);
add("purchase row hover/pressed", INK, [blend(secHover, canvas, secHoverA), blend(secHover, canvas, secPressedA)]);
add("purchase row muted on hover", MUTED, [blend(secHover, canvas, secHoverA), blend(secHover, canvas, secPressedA)]);
add("fresh login card", INK, hexStops("--category-rides"));
add("values section", INK, hexStops("--values-purple"));
add("values section piece", INK, [SURFACE]);
add("light purple screens", INK, hexStops("--light-purple"));
add("white badge", INK, [SURFACE]);
add("switch chosen", WHITE, [INK]);
add("switch unchosen", INK, [SURFACE]);
add("ring category picked", WHITE, [INK]);
add("ring muted label", MUTED, [canvas]);
add("all transactions pressed", INK, [blend(secHover, canvas, secPressedA)]);
add("menu button over picture", INK, [blend(...([rgba("--menu-button-tint")[0], hexStops("--light-purple")[0], rgba("--menu-button-tint")[1]] as [string, string, number]))]);
add("menu button on bright color", INK, [blend(WHITE, hexStops("--sheen-worth-it")[0], rgba("--menu-button-tint-bright")[1])]);

describe("text and background pairs, in every state (3.1, 3.2, 3.3)", () => {
  it("reads at least 40 pairs from the tokens file", () => {
    expect(pairs.length).toBeGreaterThan(40);
  });
  it.each(pairs.map((p) => [p.name, p] as const))("%s is at least 4.5 to 1", (_n, p) => {
    for (const bg of p.bgs) {
      expect(contrast(p.fg, bg), `${p.name}: ${p.fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("white text is used only on the six categories the tokens file marks, ink on the rest (3.2)", () => {
    expect([...whiteText].sort()).toEqual([
      "--category-clothes", "--category-gas-and-parking", "--category-gifts",
      "--category-home-goods", "--category-pets", "--category-subscriptions",
    ]);
    const src = readFileSync("src/ui/ReviewCardView.tsx", "utf8");
    const listed = [...src.matchAll(/"([a-z-]+)",/g)].map((m) => `--category-${m[1]}`);
    for (const t of whiteText) expect(listed).toContain(t);
  });
});
