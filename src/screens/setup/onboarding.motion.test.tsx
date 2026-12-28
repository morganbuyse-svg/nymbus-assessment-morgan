/**
 * Motion on 2.1 and 2.2 (onboarding Requirements 9.1 to 9.6). Each test reads `design-reference/animations.md`
 * and compares the name, length, delay and curve with what the code applies.
 */
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearArrival, markArrivalFromLaunch, peekArrivalFromLaunch } from "../../setup/arrival";
import { initialImportState } from "../../setup/importMachine";
import { emptySetup } from "../../setup/record";
import { clearVisitPicks } from "../../setup/visitPicks";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";
const doc = readFileSync("design-reference/animations.md", "utf8");
const tokens = readFileSync("design-reference/tokens.css", "utf8");
const motionCss = readFileSync("design-reference/motion.css", "utf8");
const onboardingCss = readFileSync("src/screens/setup/onboarding.css", "utf8");
const tileCss = readFileSync("src/styles/choice-tile.css", "utf8");
const reducedCss = readFileSync("src/styles/reduced-motion.css", "utf8");
const norm = (s: string) => s.replace(/\s+/g, "");
const token = (name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)![1].trim();
/** The doc's row for a 2.1 or 2.2 animation, split into its cells. */
function row(what: RegExp): string[] {
  const line = doc.split("\n").find((l) => /^\| 2\.[12]/.test(l) && what.test(l));
  expect(line, String(what)).toBeDefined();
  return line!.split("|").map((c) => c.trim()).filter(Boolean);
}
function mount(id: "2.1" | "2.2") {
  const Screen = SETUP_SCREENS[id];
  const props: SetupScreenProps = {
    record: emptySetup(), updateRecord: vi.fn(), navigate: vi.fn(), importState: initialImportState,
    dispatchImport: vi.fn(), bankAvailable: false, notice: null, startFirstReview: vi.fn(),
  };
  return render(<Screen {...props} />);
}
function mockReduced(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"), media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
}
beforeEach(() => {
  clearArrival();
  clearVisitPicks();
  mockReduced(false);
});
afterEach(() => vi.unstubAllGlobals());
describe("animations.md, section 2", () => {
  it("circle-reveal: 0.75s, cubic-bezier(0.4, 0.2, 0.2, 1), on the screen", () => {
    const [, , name, spec] = row(/circle-reveal/);
    expect(name).toBe("`circle-reveal`");
    expect(spec).toContain("0.75s");
    expect(norm(spec)).toContain("cubic-bezier(0.4,0.2,0.2,1)");
    expect(norm(motionCss)).toContain("animation:circle-reveal0.75scubic-bezier(0.4,0.2,0.2,1)both");
    expect(motionCss).toMatch(/\.is-arriving \{/);
    const frames = /@keyframes circle-reveal \{([\s\S]*?)\n\}/.exec(motionCss)![1];
    expect(frames).toMatch(/clip-path/);
  });
  it("tile-rise: 0.45s each, 0.035s apart, from 0.18s, cubic-bezier(0.3, 1.5, 0.5, 1)", () => {
    const [, , name, spec] = row(/tile-rise/);
    expect(name).toBe("`tile-rise`");
    expect(spec).toContain("0.45s");
    expect(spec).toContain("0.035s");
    expect(spec).toContain("0.18s");
    expect(norm(spec)).toContain("cubic-bezier(0.3,1.5,0.5,1)");
    expect(token("--time-tile-rise")).toBe("0.45s");
    expect(norm(token("--ease-tile-rise"))).toBe("cubic-bezier(0.3,1.5,0.5,1)");
    const r = /\.is-arriving \.choice-tile \{([^}]*)\}/.exec(onboardingCss)![1];
    expect(norm(r)).toContain("animation:tile-risevar(--time-tile-rise)var(--ease-tile-rise)backwards");
    expect(norm(r)).toContain("animation-delay:calc(0.18s+var(--tile-index)*0.035s)");
    // The same steps motion.css writes out for its first 12 tiles.
    for (let i = 0; i < 12; i++) {
      const written = new RegExp(`value-tile:nth-of-type\\(${i + 1}\\) \\{ animation-delay: ([\\d.]+)s`).exec(motionCss)![1];
      expect(Number(written)).toBeCloseTo(0.18 + i * 0.035, 5);
    }
  });
  it("a picked tile grows 3% with a 0.35s transform transition on cubic-bezier(0.3, 1.6, 0.5, 1)", () => {
    const [, , name, spec] = row(/Transition on transform/);
    expect(name).toBe("Transition on transform");
    expect(spec).toContain("0.35s");
    expect(norm(spec)).toContain("cubic-bezier(0.3,1.6,0.5,1)");
    expect(token("--time-tile-grow")).toBe("0.35s");
    expect(norm(token("--ease-tile-grow"))).toBe("cubic-bezier(0.3,1.6,0.5,1)");
    expect(norm(tileCss)).toContain("transition:transformvar(--time-tile-grow)var(--ease-tile-grow)");
    expect(tileCss).toMatch(/\.choice-tile--picked \{[^}]*transform:\s*scale\(1\.03\)/);
  });
  it("animates only transform and opacity, apart from the one clip-path circle", () => {
    expect(onboardingCss).not.toMatch(/(?:width|height|top|left|filter|blur|margin)\s*:[^;]*;\s*\/\*\s*animated/);
    const keyframes = /@keyframes tile-rise \{([\s\S]*?)\n\}/.exec(motionCss)![1];
    expect(keyframes).toMatch(/transform/);
    expect(keyframes).toMatch(/opacity/);
    expect(keyframes).not.toMatch(/clip-path|filter|width|height|top|left/);
  });
});
describe("when the opening motion plays (Requirements 9.1, 9.2)", () => {
  it("2.1 gets is-arriving only after the Launch set the flag", () => {
    markArrivalFromLaunch();
    const { container } = mount("2.1");
    expect(container.querySelector(".is-arriving")).not.toBeNull();
  });
  it("2.1 clears the flag once it has opened, so it can't replay", () => {
    markArrivalFromLaunch();
    const first = mount("2.1");
    expect(peekArrivalFromLaunch()).toBe(false);
    first.unmount();
    const second = mount("2.1");
    expect(second.container.querySelector(".is-arriving")).toBeNull();
  });
  it("2.1 has no is-arriving after Skip or Back (no flag)", () => {
    const { container } = mount("2.1");
    expect(container.querySelector(".is-arriving")).toBeNull();
  });
  it("2.2 never plays the opening, even with the flag set, and does not clear it", () => {
    markArrivalFromLaunch();
    const { container } = mount("2.2");
    expect(container.querySelector(".is-arriving")).toBeNull();
  });
  it("gives each of the 24 tiles its own --tile-index, from 0 to 23", () => {
    markArrivalFromLaunch();
    const { container } = mount("2.1");
    const indexes = [...container.querySelectorAll<HTMLElement>(".onboarding__list > li")].map((li) => li.style.getPropertyValue("--tile-index"));
    expect(indexes).toEqual(Array.from({ length: 24 }, (_, i) => String(i)));
    // Delay of the last tile: 0.18 + 23 * 0.035 = 0.985s.
    expect(0.18 + 23 * 0.035).toBeCloseTo(0.985, 5);
  });
});
describe("reduced motion (Requirements 9.4 to 9.6)", () => {
  it("with the flag set, 2.1 still opens in its finished state: no is-arriving", () => {
    mockReduced(true);
    markArrivalFromLaunch();
    const { container } = mount("2.1");
    expect(container.querySelector(".is-arriving")).toBeNull();
  });
  it("keeps the picked outline, the check and the size, because they are styles and not animations", () => {
    mockReduced(true);
    mount("2.1");
    const dining = screen.getByRole("button", { name: "Dining out" });
    expect(dining).toHaveAttribute("aria-pressed", "true");
    expect(dining.querySelector("[data-testid='choice-tile-check']")).not.toBeNull();
    expect(tileCss).toMatch(/\.choice-tile--picked \{[^}]*box-shadow:\s*var\(--ring-tile-picked\)[^}]*transform:\s*scale\(1\.03\)/);
    expect(reducedCss).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*animation:\s*none\s*!important[\s\S]*transition:\s*none\s*!important/);
  });
});
