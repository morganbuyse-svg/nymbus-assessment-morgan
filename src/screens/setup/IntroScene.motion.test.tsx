import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptySetup } from "../../setup/record";
import type { IntroScreenId } from "../../setup/introReducer";
import { IntroScene } from "./IntroScene";
import type { SetupScreenProps } from "./types";

/**
 * Requirement 3.9: one test per Intro_Screen. Each reads `design-reference/animations.md`, renders the
 * screen, and compares every animation the doc lists for it (name, length, delay, curve) with what the
 * screen applies. Looping animations take their length from the element and their curve from motion.css.
 */

const doc = readFileSync("design-reference/animations.md", "utf8");
const tokens = readFileSync("design-reference/tokens.css", "utf8");
const motionCss = readFileSync("design-reference/motion.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const TOKEN_TIME = new Map([...tokens.matchAll(/--(time-[\w-]+):\s*([\d.]+)s/g)].map((m) => [m[1], Number(m[2])]));
const TOKEN_EASE = new Map([...tokens.matchAll(/--(ease-[\w-]+):\s*(cubic-bezier\([^)]*\))/g)].map((m) => [m[1], m[2]]));
const norm = (s: string) => s.replace(/\s+/g, "");

interface Spec {
  name: string;
  what: string;
  duration: number;
  durationMax?: number;
  delay: number[];
  curve: string;
  loops: boolean;
  gap?: number;
  count?: number;
}

function parseSpec(name: string, what: string, text: string): Spec {
  const t = text.replace(/`/g, "");
  const bezier = t.match(/cubic-bezier\([^)]*\)/)?.[0];
  const token = t.match(/\bease-(carry|gather|launch|settle|exit|shred)\b/)?.[0];
  const keyword = t.match(/\b(ease-in-out|ease-out|ease-in|linear)\b/)?.[0];
  const curve = bezier ?? (token ? TOKEN_EASE.get(token)! : /\bSettle\b/.test(t) ? TOKEN_EASE.get("ease-settle")! : keyword!);
  const timeToken = t.match(/^(time-[\w-]+)/)?.[1];
  const range = t.match(/([\d.]+)(?: to ([\d.]+))?s\b/);
  const duration = timeToken ? TOKEN_TIME.get(timeToken)! : Number(range![1]);
  const durationMax = !timeToken && range![2] ? Number(range![2]) : undefined;
  const after = t.match(/(?:after|from) ([\d.]+s(?:(?:, | and )[\d.]+s)*)/)?.[1];
  const delay = after ? [...after.matchAll(/([\d.]+)s/g)].map((m) => Number(m[1])) : [0];
  const gap = t.match(/([\d.]+)s apart/)?.[1];
  const words: Record<string, number> = { eight: 8 };
  const count = what.match(/^(\d+) cards/)?.[1] ?? words[what.split(" ")[0].toLowerCase()];
  return {
    name, what, duration, durationMax, delay, curve,
    loops: /loops/.test(t),
    gap: gap ? Number(gap) : undefined,
    count: count ? Number(count) : undefined,
  };
}

/** The rows of the Welcome table in animations.md, split by screen. */
function docRows(screen: string): Spec[] {
  const section = doc.split(/^## 1\. Welcome$/m)[1].split(/^## 2\./m)[0];
  return section.split("\n").flatMap((line) => {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 6 || !/^\d\.\d/.test(cells[1])) return [];
    const screens = cells[1].replace(/\s/g, "").split(",");
    const name = cells[3].replace(/`/g, "");
    return screens.includes(screen) ? [parseSpec(name, cells[2], cells[4])] : [];
  });
}

/** The Launch paragraph under the table. */
function docLaunch(): Spec[] {
  const para = doc.match(/\*\*Leaving 1\.3 for 2\.1:\*\*[^\n]*/)![0];
  const [, grow, burst] = para.split(/\(`launch-(?:grow|burst)`, /);
  return [parseSpec("launch-grow", "", grow), parseSpec("launch-burst", "", burst)];
}

interface Applied { duration: number; delay: number; curve: string }

/** Split on spaces outside brackets. */
const words = (s: string) => s.match(/(?:[^\s(]|\([^)]*\))+/g) ?? [];
const seconds = (w: string) => (w.startsWith("var(--time") ? TOKEN_TIME.get(w.slice(6, -1))! : Number(w.slice(0, -1)));
const isTime = (w: string) => /^[\d.]+s$/.test(w) || w.startsWith("var(--time");
const KEYWORDS = new Set(["linear", "ease", "ease-in", "ease-out", "ease-in-out"]);
function parseAnimation(value: string): { name: string } & Applied {
  const w = words(value);
  const times = w.filter(isTime);
  const curve = w.find((x) => x.startsWith("cubic-bezier") || KEYWORDS.has(x));
  return {
    name: w[0] as string, duration: seconds(times[0]), delay: times[1] ? seconds(times[1]) : 0,
    curve: curve as string,
  };
}

/** Every inline `animation:` on the screen, by keyframe name. */
function appliedByName(root: HTMLElement): Map<string, Applied[]> {
  const out = new Map<string, Applied[]>();
  for (const el of root.querySelectorAll<HTMLElement>("[style]")) {
    const m = (el.getAttribute("style") ?? "").match(/(?:^|;)\s*animation:\s*([^;]+)/);
    if (!m) continue;
    const a = parseAnimation(m[1]);
    out.set(a.name, [...(out.get(a.name) ?? []), { duration: a.duration, delay: a.delay, curve: a.curve }]);
  }
  return out;
}

/** A transition on an element, in the form `transform 1.6s curve, opacity 1.6s curve`. */
function transitionOf(el: Element | null): Applied {
  const m = (el?.getAttribute("style") ?? "").match(/transition:\s*((?:[^;,(]|\([^)]*\))+)/);
  expect(m, "transition is set").not.toBeNull();
  const w = words(m![1]);
  return { duration: seconds(w.find(isTime)!), delay: 0, curve: w.find((x) => x.startsWith("cubic-bezier") || KEYWORDS.has(x))! };
}

/** The `animation` value motion.css gives a class, for its curve and `infinite`. */
function cssLoop(cls: string): { curve: string; infinite: boolean; alternate: boolean } {
  const rule = motionCss.match(new RegExp(`(?:^|\\n)\\.${cls}\\s*\\{[^}]*?animation:\\s*([^;]+);`));
  expect(rule, `motion.css has .${cls}`).not.toBeNull();
  const value = rule![1];
  const curve = value.match(/cubic-bezier\([^)]*\)|\b(?:ease-in-out|ease-out|ease-in|linear)\b/)![0];
  return { curve, infinite: /\binfinite\b/.test(value), alternate: /\balternate\b/.test(value) };
}

const stagger = (list: Applied[]) => {
  const d = list.map((a) => a.delay).sort((a, b) => a - b);
  return { first: d[0], gap: d.length > 1 ? d[1] - d[0] : undefined, count: d.length };
};

function expectApplied(spec: Spec, list: Applied[] | undefined) {
  const label = spec.name;
  expect(list, `${label} is applied`).toBeDefined();
  const a = list![0];
  expect(a.duration, `${label} length`).toBeCloseTo(spec.duration, 6);
  expect(norm(a.curve), `${label} curve`).toBe(norm(spec.curve));
  if (spec.gap === undefined && spec.delay.length === 1) expect(a.delay, `${label} delay`).toBeCloseTo(spec.delay[0], 6);
  if (spec.delay.length > 1) {
    expect(list!.map((x) => x.delay), `${label} delays`).toEqual(spec.delay.map((d) => expect.closeTo(d, 6)));
  }
  if (spec.gap !== undefined) {
    const s = stagger(list!);
    expect(s.first, `${label} first delay`).toBeCloseTo(spec.delay[0], 6);
    expect(s.gap, `${label} gap`).toBeCloseTo(spec.gap, 6);
    // card-deal's count is checked in its own test, because the screen deals 20 cards, not 35.
    if (spec.count && spec.name !== "card-deal") expect(s.count, `${label} count`).toBe(spec.count);
  }
}

const LOOPS = ["ring-turn", "counter-turn", "card-float", "bloom-turn", "badge-turn"];

function renderScreen(id: IntroScreenId) {
  const props = { record: emptySetup(), updateRecord: () => {}, navigate: () => {}, initialScreen: id } as unknown as SetupScreenProps & { initialScreen: IntroScreenId };
  return render(<IntroScene {...props} />);
}

/** Looping animations: the element must be there, and the length, curve and `infinite` must match. */
function expectLoop(spec: Spec, root: HTMLElement, screenId: IntroScreenId) {
  const css = cssLoop(spec.name);
  expect(css.infinite, `${spec.name} loops`).toBe(true);
  expect(norm(css.curve), `${spec.name} curve`).toBe(norm(spec.curve));
  if (spec.name === "card-float") {
    expect(css.alternate, "card-float goes back and forth").toBe(true);
    const times = [...root.querySelectorAll<HTMLElement>(".card-float")].map((e) => parseFloat(e.style.getPropertyValue("--float-time")));
    expect(times.length).toBeGreaterThan(0);
    expect(Math.min(...times)).toBeCloseTo(spec.duration, 6);
    expect(Math.max(...times)).toBeCloseTo(spec.durationMax!, 6);
    return;
  }
  const el = root.querySelector<HTMLElement>(`.${spec.name}`);
  expect(el, `${spec.name} element`).not.toBeNull();
  if (spec.name === "ring-turn") {
    const turn = parseFloat(el!.style.getPropertyValue("--ring-time"));
    // The ring turns at exactly the length the doc lists for each screen: 90s, 60s and 27s.
    expect(turn, `ring-turn length on ${screenId}`).toBeCloseTo(spec.duration, 6);
    return;
  }
  expect(parseFloat(el!.style.animationDuration), `${spec.name} length`).toBeCloseTo(spec.duration, 6);
}

/** Everything the doc lists for the screen, checked against the DOM. */
function checkScreen(id: IntroScreenId) {
  const { container } = renderScreen(id);
  const applied = appliedByName(container);
  const rows = docRows(id);
  expect(rows.length).toBeGreaterThan(0);
  for (const spec of rows) {
    if (LOOPS.includes(spec.name)) expectLoop(spec, container, id);
    else if (spec.name.startsWith("ring-speed-up")) expectApplied(spec, [transitionOf(container.querySelector(".intro__ring-wrap"))]);
    else expectApplied(spec, applied.get(spec.name));
  }
  return { rows, container, applied };
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("animations.md against the Intro screens", () => {
  it("reads the doc: one row per animation, with the numbers the doc gives", () => {
    const names = (s: string) => docRows(s).map((r) => r.name);
    expect(names("1.1")).toEqual(["spiral-open", "card-deal", "ring-turn", "card-float"]);
    expect(names("1.2")).toEqual([
      "ring-turn", "card-float", "background-fade", "ring-speed-up-intro", "card-land", "counter-turn", "shape-pop-in",
    ]);
    expect(names("1.3")).toEqual([
      "ring-turn", "card-float", "background-fade", "ring-speed-up-transform", "gather-into-deck", "bloom-fan-out",
      "bloom-turn", "badge-spin-in", "heart-beat", "badge-glint", "badge-sparkle", "badge-turn",
    ]);
    const spiral = docRows("1.1")[0];
    expect([spiral.duration, spiral.curve]).toEqual([2.7, "cubic-bezier(0.2, 0.7, 0.2, 1)"]);
  });

  it("1.1 applies spiral-open, card-deal, ring-turn and card-float as listed", () => {
    const { applied } = checkScreen("1.1");
    expect(applied.has("spiral-open")).toBe(true);
  });

  it("1.1 deals the 35 cards the doc lists", () => {
    const { rows, applied } = checkScreen("1.1");
    expect(applied.get("card-deal")).toHaveLength(rows.find((r) => r.name === "card-deal")!.count!);
  });

  it("1.2 applies the ring speed-up, background fade, card-land, counter-turn and shape-pop-in as listed", () => {
    const { applied } = checkScreen("1.2");
    // The scene starts 1.2 with no spiral, and the 1.1-only animations are not played again.
    expect(applied.has("spiral-open")).toBe(false);
    expect(applied.has("card-deal")).toBe(false);
  });

  it("1.3 applies the gather, bloom, badge, heart, glint and sparkle animations as listed", () => {
    const { container, applied } = checkScreen("1.3");
    expect(applied.get("bloom-fan-out")).toHaveLength(8);
    expect(applied.get("badge-sparkle")).toHaveLength(3);
    expect(container.querySelectorAll(".intro__bloom-card")).toHaveLength(8);
  });

  it("the Launch applies launch-grow and launch-burst as the doc says", () => {
    const { container } = renderScreen("1.3");
    fireEvent.click(screen.getByRole("button", { name: "Let’s go" }));
    const applied = appliedByName(container);
    for (const spec of docLaunch()) {
      expect(spec.duration, "time-launch").toBe(TOKEN_TIME.get("time-launch"));
      expectApplied(spec, applied.get(spec.name));
    }
  });
});
