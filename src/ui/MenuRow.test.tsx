import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MenuRow } from "./MenuRow";
import { ProgressBar } from "./ProgressBar";

const css = ["src/styles/ui.css", "src/styles/menu-row-variants.css"].map((f) => readFileSync(f, "utf8")).join("\n");
const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/[.]/g, "\\.")}\\s*{([^}]*)}`))?.[1] ?? "";
const back = <button type="button" aria-label="Back to last week" className="icon-button" />;

describe("menu row variants (5.1, 5.2, 5.4, 10.1, 10.20)", () => {
  it("with steps: Back left, one bar per step, words shown, spoken position, 56px tall", () => {
    const { container } = render(
      <MenuRow left={back}>
        <ProgressBar steps={5} current={1} words="1 of 5" ariaLabel="Purchase 1 of 5" />
      </MenuRow>,
    );
    const slots = container.querySelectorAll(".menu-row__slot");
    expect(slots[0]).toContainElement(screen.getByLabelText("Back to last week"));
    expect(container.querySelectorAll(".progress-bar__step")).toHaveLength(5);
    expect(screen.getByLabelText("Purchase 1 of 5")).toBeInTheDocument();
    expect(screen.getByText("1 of 5")).toHaveAttribute("aria-hidden", "true");
    expect(rule(".menu-row")).toContain("height: 56px");
    expect(rule(".progress-bar--steps")).toContain("gap: 6px");
    expect(rule(".progress-bar__step")).toContain("height: 8px");
    expect(rule(".progress-bar__step")).toContain("var(--track)");
    expect(rule(".progress-bar__step--done")).toContain("var(--ink)");
  });

  it("continuous: one progressbar with value attributes and spoken text, Done on the right", () => {
    const { container } = render(
      <MenuRow left={back} right={<button type="button" className="quiet-pill">Done</button>}>
        <ProgressBar steps="continuous" current={3} label="0 of 17 reviewed" />
      </MenuRow>,
    );
    expect(container.querySelectorAll(".progress-bar__step")).toHaveLength(0);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuetext", "0 of 17 reviewed");
    expect(container.querySelectorAll(".menu-row__slot")[1]).toContainElement(screen.getByText("Done"));
    expect(rule(".progress-bar__track")).toContain("height: 8px");
    expect(rule(".progress-bar__fill")).toContain("var(--ink)");
  });

  it("over a picture: tints come from tokens, bright tone only when asked", () => {
    const { container, rerender } = render(<MenuRow overPicture right={<button type="button">Skip</button>} />);
    const row = container.querySelector("[data-part=menu-row]")!;
    expect(row).toHaveClass("menu-row--over-picture");
    expect(row).not.toHaveClass("menu-row--bright");
    expect(rule(".menu-row--over-picture .icon-button")).toContain("var(--menu-button-tint)");
    rerender(<MenuRow overPicture tone="bright" />);
    expect(container.querySelector("[data-part=menu-row]")).toHaveClass("menu-row--bright");
    expect(rule(".menu-row--bright .icon-button")).toContain("var(--menu-button-tint-bright)");
  });

  it("keeps its space when both slots are empty", () => {
    const { container } = render(<MenuRow />);
    expect(container.querySelectorAll(".menu-row__slot")).toHaveLength(2);
  });

  it("uses no raw colors or shadows in its CSS", () => {
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|box-shadow:\s*[^v;]*\d/i);
  });
});
