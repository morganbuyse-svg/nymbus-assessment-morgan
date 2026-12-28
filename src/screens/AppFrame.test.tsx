import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { AppFrame } from "./AppFrame";

// jsdom does not run layout, so these tests check the CSS rules and the structure.
// Real-width checks at 320, 390, 430 and 1280px need a browser (see the gap note below).
const css = readFileSync("src/styles/app-frame.css", "utf8");

function rule(selector: string): string {
  const escaped = selector.replace(/[.]/g, "\\.");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`No rule for ${selector}`);
  return match[1];
}

describe("AppFrame structure", () => {
  it("renders children inside a centered column inside the frame", () => {
    render(
      <AppFrame>
        <p>Hello</p>
      </AppFrame>,
    );
    const frame = screen.getByTestId("app-frame");
    const column = screen.getByTestId("app-column");
    expect(frame).toContainElement(column);
    expect(column).toContainElement(screen.getByText("Hello"));
    expect(column.tagName).toBe("MAIN");
  });
});

describe("AppFrame CSS rules", () => {
  const column = rule(".app-frame__column");

  it("fills the width up to 430px (covers 320, 390 and 430px)", () => {
    expect(column).toMatch(/width:\s*100%/);
    expect(column).toMatch(/max-width:\s*430px/);
    expect(column).toMatch(/box-sizing:\s*border-box/);
  });

  it("centers a 430px column on wide screens (1280px)", () => {
    expect(column).toMatch(/margin:\s*0 auto/);
  });

  it("uses the 20px token for side margins", () => {
    expect(column).toMatch(/padding:\s*0 var\(--space-20\)/);
    const tokens = readFileSync("design-reference/tokens.css", "utf8");
    expect(tokens).toMatch(/--space-20:\s*20px/);
  });

  it("prevents sideways scroll", () => {
    expect(rule(".app-frame")).toMatch(/overflow-x:\s*hidden/);
    expect(rule("body")).toMatch(/overflow-x:\s*hidden/);
  });

  it("has no media query that would break the fluid width", () => {
    expect(css).not.toMatch(/@media/);
  });
});

// Gap: no real-browser width checks (Playwright is not installed).
describe("the shared screen fade", () => {
  it("fades opacity only, for the screens that just swap, with tokens for the length and curve", () => {
    const frames = css.match(/@keyframes screen-fade-in \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(frames).toMatch(/opacity: 0/);
    expect(frames).not.toMatch(/transform|filter|clip-path|width|height|margin|top|left/);
    const rule = css.match(/\.app-frame__column > :is\([^)]*\),\s*\.app-frame__host > \.dashboard \{[^}]*\}/)?.[0] ?? "";
    expect(rule).toMatch(/animation: screen-fade-in var\(--time-exit\) var\(--ease-settle\) both/);
    expect(rule).toContain(".review");
    expect(rule).toContain(".load-state");
    expect(rule).toContain(".problem");
    expect(rule).toContain(".connect");
  });
  it("leaves out the screens that have their own entrance, and the sheets", () => {
    const rule = css.match(/\.app-frame__column > :is\([^)]*\)/)?.[0] ?? "";
    for (const own of [".intro", ".review-intro", ".review-ending", ".sheet", ".settings"]) expect(rule).not.toContain(own);
  });
  it("holds back no tap: no delay and no transition on the screen", () => {
    const rule = css.match(/\.app-frame__host > \.dashboard \{[^}]*\}/)?.[0] ?? "";
    expect(rule).not.toMatch(/transition|animation-delay|pointer-events/);
  });
});
describe("the dashboard with its values section", () => {
  it("drops the 40px under the column only then, so the purple runs to the bottom", () => {
    expect(css).toMatch(/\.app-frame__column:has\(\.dashboard--values\) \{\s*padding-bottom: 0;\s*\}/);
    expect(css).toMatch(/\.app-frame__column \{\s*padding-bottom: var\(--space-40\);\s*\}/);
  });
});
