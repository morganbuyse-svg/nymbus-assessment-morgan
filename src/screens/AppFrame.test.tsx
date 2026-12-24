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
