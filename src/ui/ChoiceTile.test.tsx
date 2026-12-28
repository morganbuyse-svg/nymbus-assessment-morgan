import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChoiceTile } from "./ChoiceTile";

const css = readFileSync("src/styles/choice-tile.css", "utf8");

describe("ChoiceTile", () => {
  it("unpicked: a button with aria-pressed false and no check", () => {
    render(<ChoiceTile label="Dining out" category="dining" picked={false} onToggle={() => {}} />);
    const b = screen.getByRole("button", { name: "Dining out" });
    expect(b).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("choice-tile-check")).toBeNull();
  });

  it("picked: aria-pressed true and an ink check on the corner", () => {
    render(<ChoiceTile label="Dining out" category="dining" picked onToggle={() => {}} />);
    expect(screen.getByRole("button", { name: "Dining out" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("choice-tile-check")).toBeInTheDocument();
  });

  it("calls onToggle when pressed", () => {
    const onToggle = vi.fn();
    render(<ChoiceTile label="Coffee" category="coffee" picked={false} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole("button", { name: "Coffee" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("draws a Reward from its own look, and a category from the category", () => {
    const look = { shape: "coffee" as const, color: "var(--reward-learning)", icon: "M1 1" };
    const { container, rerender } = render(<ChoiceTile label="Learning" look={look} picked={false} onToggle={() => {}} />);
    expect(container.querySelector("path[d=\"M1 1\"]")).not.toBeNull();
    expect(container.querySelector("path")?.getAttribute("style")).toContain("--reward-learning");
    rerender(<ChoiceTile label="Books" category="books" picked={false} onToggle={() => {}} />);
    expect(container.querySelector("path[d=\"M1 1\"]")).toBeNull();
    expect(container.querySelector("path")?.getAttribute("style")).toContain("--category-books");
  });
  it("draws the shape as the pages do: 40px, gloss stops .6 and 0, icon at translate(23 23) scale(2.25)", () => {
    const { container } = render(<ChoiceTile label="Coffee" category="coffee" picked={false} onToggle={() => {}} />);
    const svg = container.querySelector("svg")!;
    expect(svg.style.width).toBe("40px");
    expect(svg.style.height).toBe("40px");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    const stops = [...container.querySelectorAll("stop")].map((s) => s.getAttribute("stop-opacity"));
    expect(stops).toEqual([".6", "0"]);
    expect(container.querySelector("g")).toHaveAttribute("transform", "translate(23 23) scale(2.25)");
  });
  it("grows with the tile-grow tokens", () => {
    expect(css).toMatch(/\.choice-tile \{[^}]*transition: transform var\(--time-tile-grow\) var\(--ease-tile-grow\), opacity var\(--time-press\) var\(--ease-settle\)/);
  });
  it("styles: 66px, radius-22, line-tile edge, 2.5px ink edge when picked, check top right", () => {
    expect(css).toMatch(/\.choice-tile \{[^}]*height: 66px/);
    expect(css).toMatch(/\.choice-tile \{[^}]*border-radius: var\(--radius-22\)/);
    expect(css).toMatch(/\.choice-tile \{[^}]*box-shadow: var\(--ring-tile\)/);
    expect(css).toMatch(/\.choice-tile--picked \{[^}]*box-shadow: var\(--ring-tile-picked\)/);
    expect(css).toMatch(/\.choice-tile__check \{[^}]*top:[^}]*right:[^}]*background: var\(--ink\)/);
    const tokens = readFileSync("design-reference/tokens.css", "utf8");
    expect(tokens).toMatch(/--ring-tile:\s*inset 0 0 0 1\.5px var\(--line-tile\)/);
    expect(tokens).toMatch(/--ring-tile-picked:\s*inset 0 0 0 2\.5px var\(--ink\)/);
    expect(tokens).toMatch(/--radius-22:\s*22px/);
  });
});
