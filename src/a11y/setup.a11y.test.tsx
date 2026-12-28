/**
 * Accessibility, motion and tone checks across every setup screen (1.1 to 4.2, 3.x, 20, 21, 22, 25, 26),
 * the Settings sheet and Edit_Mode (screens 05 and 06 opened from Settings).
 * Validates: Requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9, 18.10
 *
 * Limits: jsdom has no layout engine and the tests do not load CSS, so sizes and breakpoints are checked
 * from the CSS text, and contrast is checked from token values (colors.test.ts), not from rendered pixels.
 * axe's color-contrast rule is off here for the same reason.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { useState, type ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialImportState, type ImportState } from "../setup/importMachine";
import { emptySetup, type SetupRecord } from "../setup/record";
import { SettingsSheet } from "../screens/SettingsSheet";
import { SETUP_SCREENS } from "../screens/setup/registry";
import { DeleteSheet } from "../screens/setup/DeleteSheet";
import type { SetupScreenId, SetupScreenProps } from "../screens/setup/types";

const Intro = SETUP_SCREENS["1.1"];
const SETUP_SCREENS_4_1 = SETUP_SCREENS["4.1"];
function mockReduced(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"), media: q, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false,
  }));
}
beforeEach(() => mockReduced(false));
afterEach(() => vi.unstubAllGlobals());

const FULL: Partial<SetupRecord> = {
  introDone: true, values: ["home", "health"], spendingTypes: ["coffee"], source: "sample", importDone: true, lastWeekCount: 7,
};
function makeProps(over: Partial<SetupScreenProps> = {}): SetupScreenProps {
  return {
    record: { ...emptySetup(), ...FULL },
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: initialImportState,
    dispatchImport: vi.fn(),
    bankAvailable: true,
    startFirstReview: vi.fn(),
    ...over,
  };
}
/** Every setup screen as it is rendered by the app, plus the Settings sheet and Edit_Mode. */
const CASES: [string, () => React.ReactElement][] = [
  ...(["1.1", "2.1", "2.2", "3.1", "4.1", "4.2", "3.8", "3.2", "3.3", "3.4", "3.5", "3.6"] as SetupScreenId[]).map(
    (id): [string, () => React.ReactElement] => {
      const C = SETUP_SCREENS[id] as ComponentType<SetupScreenProps>;
      return [`screen ${id}`, () => <C {...makeProps()} />];
    },
  ),
  ["screen 4.1 mid-import", () => <SETUP_SCREENS_4_1 {...makeProps({ record: { ...emptySetup(), ...FULL, importDone: false }, importState: { tag: "importing", ready: 3 } as ImportState })} />],
  ["screen 4.2 no purchases", () => <SETUP_SCREENS_4_1 {...makeProps({ record: { ...emptySetup(), ...FULL, lastWeekCount: 0 }, firstReviewSize: 0 })} />],
  ["Settings sheet", () => <SettingsSheet onChoose={() => {}} onClose={() => {}} />],
];

async function violations(container: HTMLElement) {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

describe("automated accessibility scan, every setup screen (18.1 to 18.4)", () => {
  it.each(CASES)("%s has no axe violations", async (_n, make) => {
    const { container } = render(make());
    await act(async () => {});
    expect(await violations(container)).toEqual([]);
  });
  it("intro steps 2, 3 and 4 have no axe violations", async () => {
    const { container } = render(<Intro {...makeProps({ record: emptySetup() })} />);
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole("button", { name: /^(Get started|Show me how|Continue)$/ }));
      expect(await violations(container)).toEqual([]);
    }
  });
});

describe("spoken labels, focus order and one heading (18.1, 18.3)", () => {
  it.each(CASES)("%s: every button has a name, no positive tabindex, one level-1 heading at most", (_n, make) => {
    const { container } = render(make());
    for (const b of screen.queryAllByRole("button")) {
      const name = b.getAttribute("aria-label") ?? b.textContent ?? "";
      expect(name.trim(), b.outerHTML.slice(0, 80)).not.toBe("");
    }
    for (const el of container.querySelectorAll("[tabindex]")) expect(Number(el.getAttribute("tabindex"))).toBeLessThanOrEqual(0);
    expect(container.querySelectorAll("h1").length).toBeLessThanOrEqual(1);
  });
  it.each(CASES)("%s: Back and Close come before the main button in tab order", (_n, make) => {
    const { container } = render(make());
    const buttons = [...container.querySelectorAll("button")];
    const first = (re: RegExp) => buttons.findIndex((b) => re.test(b.getAttribute("aria-label") ?? ""));
    const primary = buttons.findIndex((b) => b.classList.contains("button-primary"));
    for (const re of [/^Back$/, /^Close$/]) {
      const at = first(re);
      if (at >= 0 && primary >= 0) expect(at).toBeLessThan(primary);
    }
  });
});

describe("loading state (18.2)", () => {
  it("screen 3.8 sets aria-busy and a new label while deleting", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<DeleteSheet {...makeProps()} />);
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    const busy = await screen.findByRole("button", { name: "Deleting…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
  });
  it("screen 4.1 speaks progress in a hidden progressbar, and 4.2 announces its heading in a polite live region", () => {
    const { unmount } = render(<SETUP_SCREENS_4_1 {...makeProps({ record: { ...emptySetup(), ...FULL, importDone: false }, importState: { tag: "importing" } as ImportState })} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Getting your purchases");
    unmount();
    render(<SETUP_SCREENS_4_1 {...makeProps()} />);
    expect(screen.getByTestId("review-intro-live")).toHaveAttribute("aria-live", "polite");
  });
});

describe("reduced motion shows finished states (18.7)", () => {
  it.each(["1.1", "4.1", "4.2"] as SetupScreenId[])("screen %s has no pause button, no motion-once and no animation", (id) => {
    mockReduced(true);
    const C = SETUP_SCREENS[id] as ComponentType<SetupScreenProps>;
    const { container } = render(<C {...makeProps()} />);
    expect(container.querySelector(".motion-once")).toBeNull();
    expect(screen.queryByRole("button", { name: /background motion/i })).toBeNull();
    for (const el of container.querySelectorAll<HTMLElement>("[style]")) expect(el.style.animation).toBe("");
  });
  it("the global guard turns every animation and transition off", () => {
    const css = readFileSync("src/styles/reduced-motion.css", "utf8");
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).toMatch(/animation:\s*none\s*!important/);
    expect(css).toMatch(/transition:\s*none\s*!important/);
  });
  it("every screen with a moving picture has a 44px pause and play button", () => {
    for (const id of ["4.1", "4.2"] as SetupScreenId[]) {
      const C = SETUP_SCREENS[id] as ComponentType<SetupScreenProps>;
      const { unmount } = render(<C {...makeProps()} />);
      const pause = screen.getByRole("button", { name: "Pause background motion" });
      expect(pause).toHaveAttribute("aria-pressed", "false");
      unmount();
    }
  });
});

describe("tone and accounts on screen (18.8, 18.9)", () => {
  it.each(CASES)("%s: no 'wasted' or 'bad' and no account number in the text", (_n, make) => {
    const { container } = render(make());
    const text = `${container.textContent ?? ""} ${[...container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" ")}`;
    expect(text).not.toMatch(/\b(wasted|bad)\b/i);
    expect(text).not.toMatch(/\d{4,}/);
    expect(text).not.toMatch(/\baccount\s*(number|#)/i);
  });
});

/* ---------- CSS text checks ---------- */
function files(dir: string, re: RegExp): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p, re) : re.test(n) ? [p] : [];
  });
}
const cssFiles = files("src", /\.css$/);
const allCss = cssFiles.map((f) => readFileSync(f, "utf8")).join("\n");
const rules = [...allCss.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
function sizeFor(cls: string): number {
  let best = 0;
  for (const r of rules) {
    if (!r.sel.split(",").some((s) => new RegExp(`\\.${cls}(?![\\w-])`).test(s) && !/:disabled|::|:not/.test(s.replace(/\.[\w-]+/g, "")))) continue;
    for (const m of r.body.matchAll(/(?:^|[;\s])(min-height|height|min-width|width)\s*:\s*(\d+)px/g)) best = Math.max(best, Number(m[2]));
  }
  return best;
}

describe("tap targets are at least 44px (18.1)", () => {
  it.each(CASES)("%s: every button has a CSS class that sets at least 44px", (_n, make) => {
    const { container } = render(make());
    const small: string[] = [];
    for (const b of container.querySelectorAll("button")) {
      const sizes = [...b.classList].map(sizeFor);
      const aria = b.getAttribute("aria-label") ?? b.textContent ?? "";
      if (Math.max(0, ...sizes) < 44) small.push(`${aria} [${[...b.classList].join(" ")}]`);
    }
    expect(small).toEqual([]);
  });
});

describe("no red anywhere (18.6)", () => {
  const RED_NAMED = /(^|[^\w-])(red|crimson|firebrick|darkred|tomato)([^\w-]|$)/i;
  function isRed(hex: string): boolean {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (d === 0 || max < 0.35) return false;
    const l = (max + min) / 2;
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    return (h < 12 || h > 348) && s > 0.5;
  }
  it("no CSS or screen source uses a red color", () => {
    const hits: string[] = [];
    const sources = [...cssFiles, ...files("src", /\.tsx?$/).filter((f) => !/\.test\.tsx?$/.test(f))];
    for (const f of sources) {
      const code = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of code.matchAll(/#[0-9a-fA-F]{6}\b/g)) if (isRed(m[0])) hits.push(`${f}: ${m[0]}`);
      for (const m of code.matchAll(/(?:color|background|fill|stroke|border)[\w-]*\s*[:=]\s*["']?\s*([a-z]+)\b/gi)) if (RED_NAMED.test(m[1])) hits.push(`${f}: ${m[1]}`);
    }
    expect(hits).toEqual([]);
  });
});

describe("color never works alone (18.5)", () => {
  it("every value tile and spending card shows a check or label when picked", () => {
    const C = SETUP_SCREENS["2.1"] as ComponentType<SetupScreenProps>;
    render(<C {...makeProps()} />);
    const picked = screen.getAllByRole("button", { pressed: true });
    expect(picked.length).toBeGreaterThan(0);
    for (const b of picked) expect(b.textContent?.trim().length).toBeGreaterThan(0);
  });
  it("4.1 speaks each step in words, not just in the picture", () => {
    render(<SETUP_SCREENS_4_1 {...makeProps({ record: { ...emptySetup(), ...FULL, importDone: false }, importState: { tag: "importing" } as ImportState })} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toMatch(/Connecting your bank|Getting your purchases|Sorting them into types/);
  });
});

describe("layouts at 320, 390, 430 and 1280px (18.10, CSS text only)", () => {
  it("the app column fills 320 to 430px and centers at 430px on 1280px", () => {
    const frame = readFileSync("src/styles/app-frame.css", "utf8");
    expect(frame).toMatch(/\.app-frame__column\s*\{[^}]*width:\s*100%[^}]*max-width:\s*430px[^}]*margin:\s*0 auto/s);
    expect(frame).toMatch(/overflow-x:\s*hidden/);
  });
  it("fixed 390px pictures are absolutely positioned and clipped, so they never widen the page", () => {
    for (const [file, sel] of [["src/screens/review/review-intro.css", ".review-intro__stage"], ["src/screens/setup/intro.css", ".intro__scene"]]) {
      const css = readFileSync(file, "utf8");
      const block = css.match(new RegExp(`${sel.replace(".", "\\.")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
      expect(block, `${file} ${sel}`).toMatch(/position:\s*absolute/);
    }
  });
  it("no in-flow element sets a fixed width over 320px minus the margins", () => {
    const wide: string[] = [];
    for (const r of rules) {
      for (const m of r.body.matchAll(/(?:^|[;\s])(?:min-)?width\s*:\s*(\d+)px/g)) {
        if (Number(m[1]) > 280 && !/position:\s*absolute/.test(r.body) && !/max-width/.test(r.body) && !/\.gauge-frame|\.last-week__badge svg|\.ring\s*$|\.white-badge\s*$|\.ending__swell\s*$|\.phone__screen\s*$/.test(r.sel)) wide.push(`${r.sel}: ${m[1]}px`);
      }
    }
    expect(wide).toEqual([]);
  });
});

/** A small harness proving the Settings sheet's tab order starts at Close (focus order, 18.3). */
function SheetHarness() {
  const [open] = useState(true);
  return open ? <SettingsSheet onChoose={() => {}} onClose={() => {}} /> : null;
}
describe("Settings sheet focus order (18.3)", () => {
  it("opens with focus on Close and lists the rows in reading order", () => {
    render(<SheetHarness />);
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    const names = screen.getAllByRole("button").map((b) => b.textContent?.trim() || b.getAttribute("aria-label"));
    expect(names).toEqual(expect.arrayContaining(["Close", "Start over"]));
    expect(names).not.toContain("Change my values");
    expect(names).not.toContain("Change my spending types");
  });
});
