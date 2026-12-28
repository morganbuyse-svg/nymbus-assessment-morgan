import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { LeaveOutPill, RatingButton, RatingButtons } from "./RatingButtons";

describe("RatingButton", () => {
  it("default state has a name, no aria-pressed, and a check or cross corner", () => {
    render(
      <RatingButtons>
        <RatingButton rating="not-worth-it" />
        <RatingButton rating="worth-it" />
      </RatingButtons>,
    );
    const no = screen.getByRole("button", { name: "Not worth it" });
    const yes = screen.getByRole("button", { name: "Worth it" });
    expect(no).not.toHaveAttribute("aria-pressed");
    expect(no.className).toContain("rate-btn--not-worth-it");
    expect(yes.className).toContain("rate-btn--worth-it");
    expect(no.querySelector("svg:not(.rate-btn__shape) path")?.getAttribute("d")).toMatch(/18 6/);
    expect(yes.querySelector("svg:not(.rate-btn__shape) path")?.getAttribute("d")).toMatch(/9 17/);
  });

  it("reports chosen and unchosen through aria-pressed", () => {
    render(
      <>
        <RatingButton rating="not-worth-it" chosen={false} />
        <RatingButton rating="worth-it" chosen />
      </>,
    );
    expect(screen.getByRole("button", { name: "Not worth it" })).toHaveAttribute("aria-pressed", "false");
    const chosen = screen.getByRole("button", { name: "Worth it" });
    expect(chosen).toHaveAttribute("aria-pressed", "true");
    expect(chosen.className).toContain("rate-btn--chosen");
  });

  it("sets --pull from the pull prop (clamped), and calls onClick", async () => {
    const onClick = vi.fn();
    render(<RatingButton rating="worth-it" pull={0.5} onClick={onClick} />);
    const b = screen.getByRole("button", { name: "Worth it" });
    expect(b.style.getPropertyValue("--pull")).toBe("0.5");
    await userEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("RatingButton pull", () => {
  it("sets no variable at rest and clamps a pull above 1", () => {
    render(
      <>
        <RatingButton rating="not-worth-it" />
        <RatingButton rating="worth-it" pull={3} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Not worth it" }).style.getPropertyValue("--pull")).toBe("");
    expect(screen.getByRole("button", { name: "Worth it" }).style.getPropertyValue("--pull")).toBe("1");
  });
});
describe("LeaveOutPill", () => {
  it("is a named button that can be clicked", async () => {
    const onClick = vi.fn();
    render(<LeaveOutPill onClick={onClick} />);
    await userEvent.click(screen.getByRole("button", { name: "Leave out" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("rating button styles", () => {
  const css = readFileSync("src/styles/rating-buttons.css", "utf8");
  it("uses the specified sizes and tokens", () => {
    expect(css).toMatch(/\.rate-btn \{[^}]*height: 92px/);
    expect(css).toMatch(/\.rate-btn \{[^}]*border-radius: var\(--radius-24\)/);
    expect(css).toMatch(/\.rate-btns \{[^}]*gap: var\(--space-12\)/);
    expect(css).toContain("var(--worth-it-fill)");
    expect(css).toContain("var(--not-worth-it-fill)");
    expect(css).toMatch(/\.rate-btn--chosen \{[^}]*outline: 3px solid var\(--ink\)/);
    expect(css).not.toContain("rate-btn--dragged");
    expect(css).toContain("scale(calc(1 + 0.06 * var(--pull, 0)))");
    expect(css).toContain("rotate(calc(24deg * var(--pull, 0))) scale(calc(1 + 0.14 * var(--pull, 0)))");
    expect(css).toMatch(/\.leave-pill \{[^}]*min-height: 44px/);
  });
});
