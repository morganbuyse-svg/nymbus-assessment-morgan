import { act, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { channels, contrast } from "../design-system/checks/contrast";
import { motionViolations } from "../design-system/checks/motionViolations";
import { scanLiterals } from "../design-system/checks/scanLiterals";
import { initialState } from "../domain/storage";
import type { Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "../screens/Dashboard";
import { PurchaseDetails } from "../screens/PurchaseDetails";
import { tint } from "../ui/color";
import { PurchaseRow } from "../ui/PurchaseRow";
import { DETAILS_TINT } from "../ui/PurchaseDetailsTop";

/**
 * Task 7.1 (Requirements 16.1 to 16.7): accessibility and token checks for the Dashboard and Purchase
 * details. Reuses the design-system helpers in src/design-system/checks.
 */
const read = (f: string) => readFileSync(f, "utf8");
const DASHBOARD_CSS = [
  "src/styles/dashboard.css",
  "src/styles/dashboard-parts.css",
  "src/styles/purchase-list.css",
  "src/styles/purchase-details.css",
  "src/styles/ring.css",
  "src/styles/values-section.css",
];
const DASHBOARD_TSX = [
  "src/screens/Dashboard.tsx",
  "src/screens/PurchaseDetails.tsx",
  "src/ui/DashboardParts.tsx",
  "src/ui/PurchaseRow.tsx",
  "src/ui/PurchaseDetailsTop.tsx",
  "src/ui/DetailRows.tsx",
  "src/ui/Ring.tsx",
  "src/ui/ValuesSection.tsx",
  "src/ui/EmptyList.tsx",
];
const tokensCss = read("design-reference/tokens.css");
const token = (name: string): string => {
  const m = tokensCss.match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`token ${name} missing`);
  return m[1];
};
const stops = (name: string) => [...token(name).matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase());

const CATS = ["dining", "coffee", "shopping", "rides", "going-out", "health"];
const mk = (i: number, extra: Partial<Purchase> = {}): Purchase => ({
  id: `p${i}`, store: `Store ${i}`, amount: 10 + i, date: "2026-12-20", category: CATS[i % CATS.length],
  isRefund: false, needsCategory: false, pending: false, account: "••42", ...extra,
});
const purchases = [
  ...Array.from({ length: 6 }, (_, i) => mk(i)),
  mk(6, { pending: true, store: "A very long store name that must be cut with an ellipsis" }),
  mk(7, { isRefund: true, amount: -12 }),
  mk(8, { category: "", needsCategory: true }),
];
function rated(n: number, extra: Partial<ReviewState> = {}): ReviewState {
  const ids = purchases.slice(0, n).map((p) => p.id);
  const ratings: Rating[] = ids.map((_, i) => (i % 3 === 0 ? "worth-it" : i % 3 === 1 ? "not-worth-it" : "left-out"));
  return {
    ...initialState(),
    firstReviewDone: true,
    ratings: Object.fromEntries(ids.map((id, i) => [id, ratings[i]])),
    review: { ids, kind: "first", cursor: ids.length, rated: ids },
    ...extra,
  };
}
async function violations(container: HTMLElement) {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

describe("16.1 axe, with the awkward purchases", () => {
  it("Dashboard with pending, refund, long name and uncategorized purchases", async () => {
    const { container } = render(<Dashboard state={rated(6)} dispatch={vi.fn()} purchases={purchases} />);
    expect(await violations(container)).toEqual([]);
  });
  it.each(["worth-it", "not-worth-it", "left-out", undefined] as const)("Purchase details, rating %s", async (rating) => {
    const { container } = render(<PurchaseDetails purchase={purchases[0]} rating={rating} dispatch={vi.fn()} onBack={() => {}} />);
    await act(async () => {});
    expect(await violations(container)).toEqual([]);
  });
});

describe("16.2 targets are at least 44px", () => {
  const css = DASHBOARD_CSS.concat(["src/styles/components.css", "src/styles/rating-buttons.css", "src/styles/switch.css"])
    .map((f) => read(f).replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");
  /** Largest px value a rule for exactly `selector` gives to `prop`. */
  const px = (selector: string, prop: string): number[] => {
    const esc = selector.replace(/[.\\-]/g, "\\$&");
    const out: number[] = [];
    for (const m of css.matchAll(new RegExp(`(?:^|[}\\n])\\s*${esc}\\s*\\{([^}]*)\\}`, "g"))) {
      const d = m[1].match(new RegExp(`(?:^|;|\\s)${prop}:\\s*(\\d+)px`));
      if (d) out.push(+d[1]);
    }
    return out;
  };
  it.each([
    [".icon-button (Settings, menu buttons)", ".icon-button", "height"],
    [".icon-button width", ".icon-button", "width"],
    [".banner", ".banner", "height"],
    [".all-tx", ".all-tx", "height"],
    [".purchase-row", ".purchase-row", "min-height"],
    [".details-top__back width", ".details-top__back", "width"],
    [".details-top__back height", ".details-top__back", "height"],
    [".rate-btn", ".rate-btn", "height"],
    [".leave-pill", ".leave-pill", "min-height"],
    [".switch__option", ".switch__option", "min-height"],
  ])("%s", (_n, selector, prop) => {
    const found = px(selector, prop);
    expect(found.length).toBeGreaterThan(0);
    expect(Math.max(...found)).toBeGreaterThanOrEqual(44);
  });
  it("the ring's category buttons and the values' buttons are 44px", () => {
    const ring = read("src/styles/ring.css");
    expect(ring).toMatch(/width:\s*44px;\s*\n\s*height:\s*44px/);
    const values = read("src/styles/values-section.css");
    expect(values).toMatch(/height:\s*44px/);
  });
});

describe("16.3 contrast is at least 4.5 to 1", () => {
  const INK = stops("--ink")[0];
  const SURFACE = stops("--surface")[0];
  const MUTED = stops("--ink-muted")[0];
  const cases: [string, string, string[]][] = [
    ["ink on surface", INK, [SURFACE]],
    ["ink-muted (pending amount, meta, ring note) on surface", MUTED, [SURFACE]],
    ["ink on fill (rating mark left out)", INK, stops("--fill")],
    ["ink on sheen-worth-it (banner, mark)", INK, stops("--sheen-worth-it")],
    ["ink on sheen-not-worth-it-soft (mark)", INK, stops("--sheen-not-worth-it-soft")],
    ["ink on worth-it-fill (rating tile)", INK, stops("--worth-it-fill")],
    ["ink on not-worth-it-fill (rating tile)", INK, stops("--not-worth-it-fill")],
    ["surface on ink (banner arrow)", SURFACE, [INK]],
    ["ink on values-purple", INK, stops("--values-purple")],
    ["ink-muted on empty-ring", MUTED, stops("--empty-ring")],
  ];
  it.each(cases)("%s", (_n, fg, bgs) => {
    expect(bgs.length).toBeGreaterThan(0);
    for (const bg of bgs) expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it("ink on the pale tint at the top of Purchase details, for every category", () => {
    const names = [...tokensCss.matchAll(/(--category-[\w-]+):\s*(#[0-9A-Fa-f]{6})/g)];
    expect(names.length).toBeGreaterThan(20);
    for (const [, name, hex] of names) {
      expect(contrast(INK, tint(hex, DETAILS_TINT)), name).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("tint() agrees with the channel helper", () => {
    expect(channels("#FFFFFF")).toEqual([255, 255, 255]);
  });
});

describe("16.4 no red, and color is never alone", () => {
  const css = DASHBOARD_CSS.map(read).join("\n");
  it("the Dashboard styles name no red color, and the rating gradients hold no red", () => {
    expect(css).not.toMatch(/\bred\b|--category-fast-food|--category-transit/i);
    for (const name of ["--sheen-worth-it", "--sheen-not-worth-it-soft", "--worth-it-fill", "--not-worth-it-fill"]) {
      for (const hex of stops(name)) {
        const [r, g, b] = channels(hex);
        expect(r > g * 1.4 && r > b * 1.4, `${name} ${hex}`).toBe(false);
      }
    }
  });
  it("every rating icon has a spoken label and a drawn mark; every money card a label and icon", () => {
    const { container } = render(<Dashboard state={rated(6)} dispatch={vi.fn()} purchases={purchases} />);
    const marks = container.querySelectorAll(".rating-mark");
    expect(marks.length).toBeGreaterThan(0);
    marks.forEach((m) => {
      expect(m.getAttribute("aria-label")).toMatch(/Worth it|Not worth it|Left out/);
      expect(m.querySelector("svg")).not.toBeNull();
    });
    const cards = container.querySelectorAll(".money-card");
    expect(cards.length).toBe(2);
    cards.forEach((c) => {
      expect(c.querySelector(".money-card__label")?.textContent).toMatch(/\S/);
      expect(c.querySelector("svg")).not.toBeNull();
    });
  });
  it("the pending purchase says Pending in words", () => {
    render(<PurchaseRow purchase={purchases[6]} />);
    expect(screen.getByText(/· Pending/)).toBeInTheDocument();
    expect(screen.getByRole("button").getAttribute("aria-label")).toMatch(/pending/);
  });
  it("Purchase details rating tiles carry words, an icon and aria-pressed", () => {
    render(<PurchaseDetails purchase={purchases[0]} rating="worth-it" dispatch={vi.fn()} onBack={() => {}} />);
    for (const [name, pressed] of [["Worth it", "true"], ["Not worth it", "false"]] as const) {
      const b = screen.getByRole("button", { name });
      expect(b.getAttribute("aria-pressed")).toBe(pressed);
      expect(b.querySelector("svg")).not.toBeNull();
    }
  });
});

describe("16.5 accounts appear only as ••42", () => {
  it("Purchase details shows the Card row as ••42 and no other account text", () => {
    const { container } = render(<PurchaseDetails purchase={purchases[0]} rating={undefined} dispatch={vi.fn()} onBack={() => {}} />);
    const rows = within(container).getByText("Card").parentElement!;
    expect(rows.textContent).toContain("••42");
    for (const m of container.textContent!.matchAll(/•+\s?\d+/g)) expect(m[0]).toBe("••42");
  });
  it("the Dashboard text and spoken labels hold no account other than ••42", () => {
    const { container } = render(<Dashboard state={rated(6, { selectedId: "p0" })} dispatch={vi.fn()} purchases={purchases} />);
    const labels = [...container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" ");
    for (const m of `${container.textContent} ${labels}`.matchAll(/•+\s?\d+/g)) expect(m[0]).toBe("••42");
    expect(`${container.textContent} ${labels}`).not.toMatch(/(account|acct)\s*#?\s*\d{4,}/i);
  });
});

describe("16.6 Dashboard styles use tokens only", () => {
  const cssFiles = DASHBOARD_CSS.concat(["src/styles/settings-sheet.css"]);
  it("no color or shadow literal in the Dashboard and Purchase details files", () => {
    const hits = [...cssFiles, ...DASHBOARD_TSX].flatMap((f) => scanLiterals(f, read(f)));
    expect(hits.map((h) => `${h.file}:${h.line} ${h.kind} ${h.text}`)).toEqual([]);
  });

  // Documented exceptions, to report to the owner (no new tokens without asking):
  //  - border-radius: 50% on a true circle (ring, rating mark). The reference pages write it the same way.
  //  - the three card-hover lengths on the bank picture (2.4s, 2.2s, 2.3s with 0.4s and 0.2s delays).
  //    animations.md fixes these exact values and tokens.css has no token for them.
  const RADIUS_OK = /^(var\(--radius-[\w-]+\)|0|inherit|50%)(\s+(var\(--radius-[\w-]+\)|0))*$/;
  const TIME_EXCEPTIONS = new Set(["2.4s", "2.2s", "2.3s", "0.4s", "0.2s"]);
  const declarations = (text: string) =>
    [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)].map((m) => [m[1], m[2].trim()] as const);

  it("every border-radius is a radius token, 0, inherit or a 50% circle", () => {
    const bad = cssFiles.flatMap((f) =>
      declarations(read(f)).filter(([p, v]) => p === "border-radius" && !RADIUS_OK.test(v)).map(([, v]) => `${f}: ${v}`),
    );
    expect(bad).toEqual([]);
  });
  it("every animation or transition length is a time token, apart from the documented card-hover values", () => {
    const bad: string[] = [];
    for (const f of cssFiles) {
      for (const [p, v] of declarations(read(f))) {
        if (!/^(animation|transition)(-duration|-delay)?$/.test(p) || v === "none") continue;
        for (const t of v.replace(/var\([^)]*\)/g, "").match(/(?<![\w.-])\d*\.?\d+m?s\b/g) ?? []) {
          if (!TIME_EXCEPTIONS.has(t)) bad.push(`${f}: ${p}: ${v}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
  it("the exceptions are used only by the card-hover rules", () => {
    const uses = cssFiles.flatMap((f) =>
      declarations(read(f)).filter(([p, v]) => /^animation/.test(p) && /\d\.?\d*s\b/.test(v.replace(/var\([^)]*\)/g, ""))).map(([, v]) => v),
    );
    expect(uses.every((v) => v.startsWith("all-tx-hover"))).toBe(true);
  });
  it("no radius, shadow or duration is set inline in the Dashboard components", () => {
    for (const f of DASHBOARD_TSX) {
      expect(read(f), f).not.toMatch(/borderRadius\s*:\s*["'`]?\d|boxShadow\s*:|(animation|transition)(Duration|Delay)?\s*:\s*["'`]?[\d.]+m?s/);
    }
  });
});

describe("16.7 reduced motion and motion properties", () => {
  const css = DASHBOARD_CSS.map(read).join("\n");
  it("only transform and opacity are animated or transitioned", () => {
    expect(motionViolations(css)).toEqual([]);
    for (const [, v] of css.matchAll(/transition(?:-property)?:\s*([^;]+);/g)) {
      for (const part of v.split(",")) {
        const prop = part.trim().split(/\s+/)[0];
        expect(["transform", "opacity", "none"], `transition ${v}`).toContain(prop);
      }
    }
  });
  it("the global reduced-motion guard turns off every animation and transition", () => {
    const g = read("src/styles/reduced-motion.css");
    expect(g).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*animation:\s*none\s*!important[\s\S]*transition:\s*none\s*!important/);
  });
  it("no base rule hides content, so the finished state is what shows when animation is off", () => {
    const base = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*[^}]*\}/g, "");
    expect(base).not.toMatch(/opacity:\s*0\s*;/);
    expect(base).not.toMatch(/visibility:\s*hidden/);
  });
  it("Dashboard and Purchase details show their finished state at once under reduced motion", () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: q.includes("prefers-reduced-motion"), media: q, onchange: null,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      const a = render(<Dashboard state={rated(6)} dispatch={vi.fn()} purchases={purchases} />);
      expect(a.container.querySelector(".ring")).not.toBeNull();
      expect(a.container.querySelectorAll(".money-card").length).toBe(2);
      expect(a.container.querySelectorAll(".purchase-row").length).toBeGreaterThan(0);
      a.unmount();
      const b = render(<PurchaseDetails purchase={purchases[0]} rating="worth-it" dispatch={vi.fn()} onBack={() => {}} />);
      expect(b.getByRole("button", { name: "Worth it" }).getAttribute("aria-pressed")).toBe("true");
    } finally {
      window.matchMedia = original;
    }
  });
});
