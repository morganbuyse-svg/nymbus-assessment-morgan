/**
 * Layout and drawings of screens 2.1 and 2.2 (onboarding Requirements 7.1 to 7.5, 7.7, 8.1, 8.2, 12.2, 12.3).
 * CSS text and DOM only: jsdom has no layout. The pixel match is `npm run visual`.
 */
import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { categoryIconPath } from "../../ui/icons";
import { categoryToken } from "../../domain/categories";
import { initialImportState } from "../../setup/importMachine";
import { REWARDS, SPENDING_TYPES, type OnboardingScreenId } from "../../setup/onboardingPicks";
import { emptySetup } from "../../setup/record";
import { REWARD_LOOKS } from "./rewardLook";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";
const css = readFileSync("src/screens/setup/onboarding.css", "utf8");
const tileCss = readFileSync("src/styles/choice-tile.css", "utf8");
const frameCss = readFileSync("src/styles/app-frame.css", "utf8");
const rule = (text: string, selector: string) => {
  const m = new RegExp(`(?:^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m").exec(text);
  expect(m, selector).not.toBeNull();
  return m![1];
};
function screenFor(id: OnboardingScreenId) {
  const Screen = SETUP_SCREENS[id];
  const props: SetupScreenProps = {
    record: emptySetup(), updateRecord: vi.fn(), navigate: vi.fn(), importState: initialImportState,
    dispatchImport: vi.fn(), bankAvailable: false, notice: null, startFirstReview: vi.fn(),
  };
  return render(<Screen {...props} />);
}
afterEach(() => vi.unstubAllGlobals());
describe("layout (Requirement 7)", () => {
  it("the list is a two-column scroller with the 28px fade and room for the check", () => {
    const list = rule(css, ".onboarding__list");
    expect(list).toMatch(/flex:\s*1/);
    expect(list).toMatch(/min-height:\s*0/);
    expect(list).toMatch(/overflow-y:\s*auto/);
    expect(list).toMatch(/grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(list).toMatch(/gap:\s*10px var\(--space-8\)/);
    expect(list).toMatch(/padding:\s*var\(--space-12\) 10px 28px/);
    expect(list).toMatch(/margin:\s*calc\(var\(--space-4\) \* -1\) -10px calc\(var\(--space-12\) \* -1\)/);
    expect(list).toMatch(/mask-image:\s*linear-gradient\(#000000 calc\(100% - 28px\), transparent\)/);
  });
  it("the screen fills the height above the 40px the page keeps under the last button", () => {
    expect(rule(css, ".onboarding")).toMatch(/height:\s*calc\(100dvh - var\(--space-40\)\)/);
    expect(frameCss).toMatch(/\.app-frame__column \{\s*padding-bottom:\s*var\(--space-40\)/);
    expect(rule(css, ".onboarding")).toMatch(/gap:\s*var\(--space-12\)/);
  });
  it("tiles are 66px tall with a 14px, 600 label", () => {
    const tile = rule(tileCss, ".choice-tile");
    expect(tile).toMatch(/height:\s*66px/);
    expect(tile).toMatch(/font-size:\s*14px/);
    expect(tile).toMatch(/font-weight:\s*600/);
  });
  it("the heading uses heading-1 and the text is muted", () => {
    expect(rule(css, ".onboarding__heading")).toMatch(/font:\s*var\(--heading-1\)/);
    expect(rule(css, ".onboarding__text")).toMatch(/color:\s*var\(--ink-muted\)/);
  });
  it("2.1 has 24 tiles in the list and 2.2 has 12, each in its own list item", () => {
    expect(screenFor("2.1").container.querySelectorAll(".onboarding__list > li > .choice-tile")).toHaveLength(24);
  });
  it("2.2 has 12 tiles", () => {
    expect(screenFor("2.2").container.querySelectorAll(".onboarding__list > li > .choice-tile")).toHaveLength(12);
  });
});
describe("drawings (Requirements 8.1, 12.2, 12.3)", () => {
  const tokens = readFileSync("design-reference/tokens.css", "utf8");
  it("each of the 36 tiles has a name, a shape, an icon and a color from a defined token", () => {
    const drawn: { name: string; d: string; icon: string; color: string }[] = [];
    for (const [id, items] of [["2.1", SPENDING_TYPES], ["2.2", REWARDS]] as const) {
      const { container, unmount } = screenFor(id);
      const buttons = [...container.querySelectorAll<HTMLButtonElement>(".choice-tile")];
      expect(buttons).toHaveLength(items.length);
      buttons.forEach((b, i) => {
        const paths = b.querySelectorAll(".choice-tile__shape svg path");
        // shape, gloss, icon
        expect(paths, items[i].label).toHaveLength(3);
        drawn.push({
          name: b.textContent ?? "",
          d: paths[0].getAttribute("d") ?? "",
          icon: paths[2].getAttribute("d") ?? "",
          color: paths[0].getAttribute("style") ?? "",
        });
      });
      unmount();
    }
    expect(drawn).toHaveLength(36);
    for (const t of drawn) {
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.d).toMatch(/^M[\d.]+ [\d.]+L/);
      expect(t.icon).toMatch(/^[Mm]/);
      const token = /var\((--[a-z-]+)\)/.exec(t.color)?.[1];
      expect(token, t.name).toBeDefined();
      expect(tokens, t.name).toMatch(new RegExp(`${token}:\\s*#`));
    }
  });
  it("every spending type draws its own icon and its own category color, never the 'needs a category' look", () => {
    const none = categoryIconPath("none");
    for (const t of SPENDING_TYPES) {
      expect(categoryIconPath(t.id), t.id).not.toBe(none);
      expect(categoryToken(t.id), t.id).not.toBe("--category-none");
    }
  });
  it("every reward has a look", () => {
    for (const r of REWARDS) expect(REWARD_LOOKS[r.id], r.id).toBeDefined();
  });
  it("uses --category-housing for Housing, not the page's raw #826BE9", () => {
    const { container } = screenFor("2.1");
    const housing = [...container.querySelectorAll(".choice-tile")].find((b) => b.textContent === "Housing")!;
    expect(housing.querySelector("path")!.getAttribute("style")).toContain("--category-housing");
    expect(tokens).toMatch(/--category-housing:\s*#826BE9/);
  });
});
