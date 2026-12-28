/**
 * Layout and spoken position (design-system requirements 4.1 to 4.8, 4.10, 5.3, 5.6).
 *
 * jsdom has no layout engine and does not load CSS, so sizes and spacing are checked from the CSS text,
 * and order and spoken text from rendered screens. Widths of 320 to 430px are also checked by hand in a browser.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { useReducer, type ComponentType, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Purchase } from "../domain/types";
import { AppFrame } from "../screens/AppFrame";
import { LoadState } from "../screens/LoadState";
import { NiceJobScreen } from "../screens/NiceJobScreen";
import { ReviewScreen } from "../screens/ReviewScreen";
import { SETUP_SCREENS } from "../screens/setup/registry";
import { Screen05 } from "../screens/setup/Screen05";
import { Screen06 } from "../screens/setup/Screen06";
import type { SetupScreenId, SetupScreenProps } from "../screens/setup/types";
import { initialImportState } from "../setup/importMachine";
import { emptySetup, type SetupRecord } from "../setup/record";
import { MenuRow } from "../ui/MenuRow";
import { ProgressBar } from "../ui/ProgressBar";

// ---------------------------------------------------------------------------------------------
// CSS helpers
// ---------------------------------------------------------------------------------------------
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
const cssFiles = walk("src").filter((f) => f.endsWith(".css"));
interface Rule { file: string; selector: string; body: string }
function rulesOf(file: string): Rule[] {
  const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ file, selector: m[1].trim(), body: m[2] }));
}
const allRules = cssFiles.flatMap(rulesOf);
const decl = (body: string, prop: string) =>
  body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+)`))?.[1].trim();
const rulesFor = (selector: string) => allRules.filter((r) => r.selector.split(",").map((s) => s.trim()).includes(selector));

// ---------------------------------------------------------------------------------------------
// 4.1, 4.7, 4.8: the frame
// ---------------------------------------------------------------------------------------------
describe("frame width and margins (4.1, 4.7, 4.8)", () => {
  const column = rulesFor(".app-frame__column").map((r) => r.body).join(";");

  it("is a centered column at most 430px wide that fills the width below that", () => {
    expect(decl(column, "max-width")).toBe("430px");
    expect(decl(column, "width")).toBe("100%");
    expect(decl(column, "margin")).toBe("0 auto");
    expect(decl(column, "box-sizing")).toBe("border-box");
  });

  it("gives the column 20px side margins from the token, and no sideways scrolling", () => {
    expect(decl(column, "padding")).toBe("0 var(--space-20)");
    const frame = rulesFor(".app-frame").map((r) => r.body).join(";");
    expect(decl(frame, "overflow-x")).toBe("hidden");
  });

  it("sets no minimum width above 320px anywhere in the frame", () => {
    for (const r of [...rulesFor(".app-frame"), ...rulesFor(".app-frame__column")]) {
      const min = decl(r.body, "min-width");
      if (min) expect(parseInt(min, 10)).toBeLessThanOrEqual(320);
    }
  });

  it("renders the screens inside one main column", () => {
    render(<AppFrame><p>hello</p></AppFrame>);
    const column = screen.getByTestId("app-column");
    expect(column.tagName).toBe("MAIN");
    expect(screen.getByTestId("app-frame")).toContainElement(column);
    expect(column).toContainElement(screen.getByText("hello"));
  });

  it("keeps the 24px gap under a picture and the 40px under the last button in the shared layout (4.4, 4.5)", () => {
    const gap = rulesFor('[data-part^="picture-"] + *');
    expect(gap.length).toBeGreaterThan(0);
    for (const r of gap) {
      expect(r.file.endsWith("app-frame.css"), r.file).toBe(true);
      expect(decl(r.body, "margin-top")).toBe("var(--space-24)");
    }
    const column = rulesFor(".app-frame__column").map((r) => r.body).join(";");
    expect(decl(column, "padding-bottom")).toBe("var(--space-40)");
  });
});

// ---------------------------------------------------------------------------------------------
// 4.3: one heading size
// ---------------------------------------------------------------------------------------------
describe("one screen heading size (4.3)", () => {
  // "Your values" on the dashboard is a section heading (heading-section), not a screen heading.
  const SECTION_HEADINGS = [".values-section__heading"];
  const headingRules = allRules.filter(
    (r) => !r.file.endsWith("tokens.css") && !SECTION_HEADINGS.includes(r.selector) && r.selector.split(",").some((s) => /(^|[\s>])h1\b|__heading\b/.test(s)),
  );

  it("finds the heading rules, so the scan is not empty", () => {
    expect(headingRules.length).toBeGreaterThanOrEqual(6);
  });

  const breaksRule = (rule: Rule) => {
    if (/:focus/.test(rule.selector) && !decl(rule.body, "font")) return false; // focus outline rules
    const spacing = decl(rule.body, "letter-spacing");
    return (
      decl(rule.body, "font") !== "var(--heading-1)" ||
      decl(rule.body, "font-size") !== undefined ||
      (spacing !== undefined && spacing !== "var(--heading-1-spacing)")
    );
  };

  it.each(headingRules.map((r) => [`${r.file}: ${r.selector}`, r] as const))(
    "%s uses heading-1 and sets no size of its own",
    (name, rule) => {
      expect(breaksRule(rule), name).toBe(false);
    },
  );

  it("no heading in a screen sets an inline font size", () => {
    const tsx = walk("src/screens").concat(walk("src/ui")).filter((f) => f.endsWith(".tsx") && !/\.test\./.test(f));
    for (const f of tsx) {
      const text = readFileSync(f, "utf8");
      expect(/<h1[^>]*style=/.test(text), f).toBe(false);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// 4.6: the three picture heights
// ---------------------------------------------------------------------------------------------
describe("picture heights (4.6)", () => {
  // The fresh login card's picture is a small illustration inside a card, not a screen picture.
  const CARD_PICTURES = [".fresh-login-card__picture"];
  const pictureRules = allRules.filter(
    (r) =>
      !r.file.endsWith("tokens.css") &&
      !CARD_PICTURES.includes(r.selector) &&
      r.selector.split(",").some((s) => /^\.[\w-]*picture[\w-]*$/.test(s.trim())) &&
      decl(r.body, "height") !== undefined,
  );
  const ALLOWED = ["var(--picture-full)", "var(--picture-xl)", "var(--picture-standard)"];

  it("finds the picture rules, so the scan is not empty", () => {
    expect(pictureRules.length).toBeGreaterThanOrEqual(3);
  });

  /**
   * Known violations that belong to other specs, so this spec does not fix them. The list can only shrink:
   * each entry must still break the rule, and the test fails as soon as one conforms, until it is deleted.
   * Do not add to it.
   * - .connect__picture: picture-poster (welcome-and-introduction spec, screen 3.1)
   */
  const HEIGHT_PENDING: ReadonlySet<string> = new Set([
    "src/styles/screen-07.css: .connect__picture", // picture-poster
  ]);
  /**
   * Group violations, same rules as HEIGHT_PENDING (shrink only, fails when one conforms).
   * - .nice-job__picture: picture-xl, due picture-full for 4.6 (journey spec)
   */
  const GROUP_PENDING: ReadonlySet<string> = new Set([".nice-job__picture"]);

  it.each(pictureRules.map((r) => [`${r.file}: ${r.selector}`, r] as const))(
    "%s uses one of the three heights",
    (name, rule) => {
      const ok = ALLOWED.includes(decl(rule.body, "height") ?? "");
      if (HEIGHT_PENDING.has(name)) expect(ok, `${name} now conforms: delete it from HEIGHT_PENDING`).toBe(false);
      else expect(ok, name).toBe(true);
    },
  );

  // Screens in a group share one height: 1.1 to 1.3 xl, every problem screen standard, 4.1, 4.2, 4.6, 6.4 to 6.6 full.
  const GROUPS: [string, string, string][] = [
    [".intro__picture", "var(--picture-xl)", "welcome screens 1.1 to 1.3"],
    [".problem__picture", "var(--picture-standard)", "problem screens"],
    [".nice-job__picture", "var(--picture-full)", "nice job, the end of the first review (4.6)"],
  ];
  it.each(GROUPS)("%s is %s (%s)", (selector, token) => {
    const heights = rulesFor(selector).map((r) => decl(r.body, "height")).filter(Boolean);
    expect(heights.length).toBeGreaterThan(0);
    const pending = GROUP_PENDING.has(selector);
    if (pending) expect(heights).not.toEqual([token]);
    else expect(heights).toEqual([token]);
  });

  it("every allowlist entry names a real picture rule", () => {
    const names = new Set(pictureRules.map((r) => `${r.file}: ${r.selector}`));
    for (const n of HEIGHT_PENDING) expect(names.has(n), n).toBe(true);
    for (const sel of GROUP_PENDING) expect(rulesFor(sel).length, sel).toBeGreaterThan(0);
  });

  it("every picture but the full one has radius-36 bottom corners", () => {
    for (const r of pictureRules) {
      if (decl(r.body, "height") === "var(--picture-full)") continue;
      expect(decl(r.body, "border-radius"), `${r.file}: ${r.selector}`).toBe("0 0 var(--radius-36) var(--radius-36)");
    }
  });

  it("the problem picture is rendered with the standard part marker", () => {
    const Problem = SETUP_SCREENS["20"] as ComponentType<SetupScreenProps>;
    const { container } = render(<Problem {...makeProps()} />);
    expect(container.querySelector('[data-part="picture-standard"]')).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------------------------
// 4.10: white pages
// ---------------------------------------------------------------------------------------------
describe("white pages (4.10)", () => {
  const tokens = readFileSync("design-reference/tokens.css", "utf8");
  const WHITE = /^#FFFFFF\b/i;
  const token = (name: string) => tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim() ?? "";

  it("canvas and surface are white", () => {
    expect(token("--canvas")).toMatch(WHITE);
    expect(token("--surface")).toMatch(WHITE);
  });

  it("the page, the frame and its column are white", () => {
    for (const sel of [".app-frame", ".app-frame__column"]) {
      const bg = rulesFor(sel).map((r) => decl(r.body, "background")).find(Boolean);
      expect(bg, sel).toBe("var(--canvas)");
    }
  });

  it("each screen root has no background, or white, or light-purple", () => {
    const roots = new Set<string>();
    for (const [, make] of JOURNEY) {
      const { container, unmount } = render(make());
      const first = container.firstElementChild as HTMLElement | null;
      if (first?.className) roots.add(String(first.className).split(/\s+/)[0]);
      unmount();
    }
    expect(roots.size).toBeGreaterThanOrEqual(4);
    for (const cls of roots) {
      for (const r of rulesFor(`.${cls}`)) {
        for (const prop of ["background", "background-color"]) {
          const v = decl(r.body, prop);
          if (v) expect(["var(--canvas)", "var(--surface)", "var(--light-purple)"], `.${cls} ${prop}`).toContain(v);
        }
      }
    }
  });

  it("no full-page background uses a violet, pink or green color", () => {
    const page = [".app-frame", ".app-frame__column", "body", "html", "#root"];
    for (const sel of page) {
      for (const r of rulesFor(sel)) {
        const v = decl(r.body, "background") ?? decl(r.body, "background-color") ?? "var(--canvas)";
        expect(v, sel).not.toMatch(/violet|pink|sheen|category-|worth-it|#/);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Journey screens, rendered
// ---------------------------------------------------------------------------------------------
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
    notice: null,
    startFirstReview: vi.fn(),
    ...over,
  };
}
beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false,
  }));
});
afterEach(() => vi.unstubAllGlobals());

const mk = (i: number): Purchase => ({
  id: `p${i}`, store: `Store ${i}`, amount: 10 + i, date: "2026-12-20", category: ["dining", "coffee", "shopping"][i % 3],
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = Array.from({ length: 5 }, (_, i) => mk(i));
function ReviewHarness() {
  const ids = purchases.map((p) => p.id);
  const [state, dispatch] = useReducer(createReviewReducer(purchases), { ...initialState(), review: { ids, kind: "first", cursor: 0 } });
  return <ReviewScreen state={state} purchases={purchases} dispatch={dispatch} />;
}
function NiceJobHarness() {
  const ids = purchases.map((p) => p.id);
  const state = {
    ...initialState(),
    ratings: Object.fromEntries(ids.map((id) => [id, "worth-it" as const])),
    review: { ids, kind: "first" as const, cursor: ids.length, rated: ids },
    niceJobPending: true,
  };
  return <NiceJobScreen state={state} dispatch={vi.fn()} purchases={purchases} />;
}
const setupCase = (id: SetupScreenId): [string, () => ReactElement] => {
  const C = SETUP_SCREENS[id] as ComponentType<SetupScreenProps>;
  return [`screen ${id}`, () => <C {...makeProps()} />];
};
const edit06 = { review: initialState(), purchases: [], onSaved: vi.fn(), onClose: vi.fn() };

/** Every journey screen, as the app renders it. */
const JOURNEY: [string, () => ReactElement][] = [
  setupCase("1.1"),
  setupCase("2.2"),
  setupCase("2.1"),
  setupCase("07"),
  setupCase("08"),
  setupCase("09"),
  setupCase("20"),
  setupCase("21"),
  setupCase("22"),
  setupCase("25"),
  setupCase("26"),
  ["screen 05 edit mode", () => <Screen05 {...makeProps()} editMode />],
  ["screen 06 edit mode", () => <Screen06 {...makeProps()} edit={edit06} />],
  ["review screen", () => <ReviewHarness />],
  ["nice job screen", () => <NiceJobHarness />],
  ["load state", () => <LoadState status="loading" onRetry={() => {}} />],
];

/** Sheets rise over a screen. Screen 19 is one, so it has a head with Close instead of a menu row. */
const SHEETS: [string, () => ReactElement][] = [setupCase("19")];

// ---------------------------------------------------------------------------------------------
// 4.2: order
// ---------------------------------------------------------------------------------------------
describe("order: menu row, heading, supporting text (4.2)", () => {
  const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it.each(JOURNEY)("%s: menu row, then the heading, then the first supporting paragraph", (_n, make) => {
    const { container } = render(make());
    const row = container.querySelector('[data-part="menu-row"], .menu-row');
    const h1 = container.querySelector("h1");
    expect(row, "menu row").not.toBeNull();
    expect(h1, "heading").not.toBeNull();
    expect(before(row!, h1!)).toBe(true);
    const support = [...container.querySelectorAll("p")].find((p) => !p.closest('[aria-hidden="true"]') && p.textContent?.trim());
    if (support) expect(before(h1!, support)).toBe(true);
  });

  it.each(SHEETS)("%s (a sheet): the heading comes before the supporting text", (_n, make) => {
    const { container } = render(make());
    const head = container.querySelector("h1, h2, h3");
    const support = container.querySelector("p");
    expect(head).not.toBeNull();
    expect(support).not.toBeNull();
    expect(before(head!, support!)).toBe(true);
  });

  it("the menu row keeps its space when it is empty, at 56px", () => {
    const { container } = render(<MenuRow />);
    const row = container.querySelector('[data-part="menu-row"]');
    expect(row).not.toBeNull();
    expect(row!.querySelectorAll(".menu-row__slot")).toHaveLength(2);
    expect(decl(rulesFor(".menu-row").map((r) => r.body).join(";"), "height")).toBe("56px");
  });

  it("the load state menu row is 56px too", () => {
    expect(decl(rulesFor(".load-state__menu-row").map((r) => r.body).join(";"), "height")).toBe("56px");
  });
});

// ---------------------------------------------------------------------------------------------
// 5.3: no step tag
// ---------------------------------------------------------------------------------------------
/**
 * Screens that have not been moved to the menu-row progress yet, and still render a `Tag`.
 * Each entry must still render a tag. When a screen is moved, the test below fails until the entry is
 * deleted, so this list can only shrink. Do not add to it.
 *
 * - screen 2.2 (old 05): "Step 1 of 3" (Edit_Mode has none)
 * - screen 2.1 (old 06): "Step 2 of 3", and the "N picked" tag in Edit_Mode
 * - screen 07: "Step 3 of 3"
 * - review screen: "1 of 5"
 * - nice job screen: "5 of 5"
 */
const STEP_TAG_ALLOWLIST: ReadonlySet<string> = new Set([
  "screen 2.2",
  "screen 2.1",
  "screen 06 edit mode",
  "screen 07",
  "review screen",
  "nice job screen",
]);
/** A tag pill, or a "Step N of M" label that is not the progress bar's own words. */
function rendersStepTag(container: HTMLElement): boolean {
  if (container.querySelector(".tag")) return true;
  return [...container.querySelectorAll("span, div, p")].some(
    (el) => el.children.length === 0 && /^\s*step\s+\d+\s+of\s+\d+\s*$/i.test(el.textContent ?? "") && !el.closest("[data-part='progress-bar']"),
  );
}

describe("no step tag above a heading (5.3)", () => {
  it.each([...JOURNEY, ...SHEETS])("%s", (name, make) => {
    const { container } = render(make());
    const has = rendersStepTag(container);
    if (STEP_TAG_ALLOWLIST.has(name)) {
      expect(has, `${name} no longer renders a step tag: delete it from STEP_TAG_ALLOWLIST`).toBe(true);
    } else {
      expect(has, `${name} renders a step tag`).toBe(false);
    }
  });

  it("every allowlist entry names a real journey screen", () => {
    const names = new Set([...JOURNEY, ...SHEETS].map(([n]) => n));
    for (const n of STEP_TAG_ALLOWLIST) expect(names.has(n), n).toBe(true);
  });

  it("only allowlisted files import the Tag part", () => {
    const ALLOWED_FILES = new Set([
      "src/screens/ReviewScreen.tsx",
      "src/screens/NiceJobScreen.tsx",
      "src/screens/setup/Screen05.tsx",
      "src/screens/setup/Screen06.tsx",
      "src/screens/setup/Screen07.tsx",
    ]);
    const importers = walk("src")
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .filter((f) => /from\s+["'][./]*(?:ui\/)?Tag["']/.test(readFileSync(f, "utf8")));
    for (const f of importers) expect(ALLOWED_FILES.has(f), `${f} imports Tag`).toBe(true);
    for (const f of ALLOWED_FILES) expect(importers.includes(f), `${f} no longer imports Tag: delete it from this list`).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// 5.6: spoken position
// ---------------------------------------------------------------------------------------------
describe("spoken position (5.6)", () => {
  const POSITION = /\b\d+ of \d+\b|\bstep \d+\b/i;

  it("the welcome screens show no position and add no spoken-only one", async () => {
    const Intro = SETUP_SCREENS["1.1"] as ComponentType<SetupScreenProps>;
    const { container } = render(<Intro {...makeProps({ record: emptySetup() })} />);
    for (let i = 0; i < 3; i++) {
      await act(async () => {});
      expect(container.textContent ?? "").not.toMatch(POSITION);
      expect(container.querySelector('[role="progressbar"]')).toBeNull();
      for (const el of container.querySelectorAll("[aria-label], [aria-valuetext], [role='status']")) {
        const spoken = `${el.getAttribute("aria-label") ?? ""} ${el.getAttribute("aria-valuetext") ?? ""} ${el.textContent ?? ""}`;
        expect(spoken, el.outerHTML.slice(0, 80)).not.toMatch(POSITION);
      }
      fireEvent.click(screen.getByRole("button", { name: /^(Get started|Show me how|Continue)$/ }));
    }
  });

  it("a step bar with words is spoken as 'Step N of M'", () => {
    render(<ProgressBar steps={3} current={2} words="2 of 3" />);
    expect(screen.getByRole("img", { name: "Step 2 of 3" })).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toHaveAttribute("aria-hidden", "true");
  });

  it("a continuous bar speaks its text", () => {
    render(<ProgressBar steps="continuous" current={20} label="3 of 17 reviewed" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "3 of 17 reviewed");
  });

  it.each([...JOURNEY, ...SHEETS])("%s: any position it shows is spoken", (_n, make) => {
    const { container } = render(make());
    const shown = [...container.querySelectorAll("*")].filter(
      (el) => el.children.length === 0 && /\b\d+ of \d+\b/.test(el.textContent ?? ""),
    );
    for (const el of shown) {
      const numbers = (el.textContent ?? "").match(/\d+ of \d+/)![0];
      const hidden = el.closest('[aria-hidden="true"]');
      if (!hidden) continue; // read out as text
      const spokenElsewhere = [...container.querySelectorAll("[aria-label], [aria-valuetext]")].some((o) =>
        `${o.getAttribute("aria-label") ?? ""} ${o.getAttribute("aria-valuetext") ?? ""}`.includes(numbers),
      );
      expect(spokenElsewhere, `"${el.textContent}" is hidden from speech and not spoken elsewhere`).toBe(true);
    }
  });
});
