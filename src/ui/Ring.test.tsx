import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Ring } from "./Ring";
import { ringPieces } from "./ringPieces";
import { shapePath } from "./shapes";
const css = readFileSync("src/styles/ring.css", "utf8");
const categories = [
  { id: "shopping", worthIt: 248, notWorthIt: 64 },
  { id: "going-out", worthIt: 96, notWorthIt: 0 },
  { id: "rides", worthIt: 0, notWorthIt: 38.75 },
];
describe("Ring", () => {
  it("worth it view: each category is a 44px button with a spoken label and aria-pressed", () => {
    render(<Ring view="worth-it" categories={categories} selectedId={null} onSelect={() => {}} />);
    const b = screen.getByRole("button", { name: "Shopping: $312.00, 79% worth it" });
    expect(b).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(css).toMatch(/\.ring__icon \{[^}]*width: 44px[^}]*height: 44px/);
  });
  it("middle: rate by amount, announced politely", () => {
    const { container } = render(<Ring view="worth-it" categories={categories} selectedId={null} onSelect={() => {}} />);
    const live = container.querySelector("[aria-live='polite']")!;
    expect(live).toHaveTextContent("77%");
    expect(live).toHaveTextContent("worth-it rate");
    expect(live).toHaveTextContent("Tap a category to learn more");
  });
  it("selected: icon is ink and pressed, the middle shows the category, a second tap clears it", () => {
    const onSelect = vi.fn();
    const { container } = render(<Ring view="worth-it" categories={categories} selectedId="shopping" onSelect={onSelect} />);
    const b = screen.getByRole("button", { name: /^Shopping/ });
    expect(b).toHaveAttribute("aria-pressed", "true");
    const live = container.querySelector("[aria-live='polite']")!;
    expect(live).toHaveTextContent("79%");
    expect(live).toHaveTextContent("Shopping");
    expect(live).toHaveTextContent("$248.00 of $312.00 worth it");
    fireEvent.click(b);
    expect(onSelect).toHaveBeenCalledWith(null);
    fireEvent.click(screen.getByRole("button", { name: /^Rides/ }));
    expect(onSelect).toHaveBeenLastCalledWith("rides");
  });
  it("categories view: money in the middle and the share of rated spending when picked", () => {
    const { container, rerender } = render(<Ring view="categories" categories={categories} selectedId={null} onSelect={() => {}} />);
    const live = container.querySelector("[aria-live='polite']")!;
    expect(live).toHaveTextContent("$446.75");
    expect(live).toHaveTextContent("rated spending");
    expect(live).toHaveTextContent("3 categories");
    rerender(<Ring view="categories" categories={categories} selectedId="shopping" onSelect={() => {}} />);
    expect(live).toHaveTextContent("70% of rated spending");
    expect(container.innerHTML).toContain("var(--graph-blue)");
    expect(container.innerHTML).not.toContain("--worth-it-edge\" stroke-width");
  });
  it("no ratings yet: gray empty ring, message in the middle, icons are not buttons", () => {
    const { container } = render(
      <Ring view="worth-it" categories={[]} selectedId={null} onSelect={() => {}} waiting={["dining", "shopping", "coffee", "rides", "going-out", "subscriptions"]} />,
    );
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelector("[aria-live='polite']")).toHaveTextContent("No ratings yetRate a purchase to see your worth-it rate");
    expect(container.querySelectorAll("li")).toHaveLength(5);
    expect(container.innerHTML).toContain("var(--empty-ring-edge)");
    expect(container.innerHTML).toContain("var(--left-out-dot)");
  });
  it("every badge uses the same 7-point wavy shape", () => {
    const { container } = render(<Ring view="worth-it" categories={categories} selectedId={null} onSelect={() => {}} />);
    const shapes = [...container.querySelectorAll(".ring__badge path")].map((p) => p.getAttribute("d"));
    expect(shapes).toHaveLength(3);
    for (const d of shapes) expect(d).toBe(shapePath("other"));
  });
  it("is flat: no shadow or filter in the ring styles", () => {
    expect(css).not.toMatch(/box-shadow|drop-shadow|filter|--raise/);
  });
  it("ringPieces matches helpers.js", async () => {
    const path = "../../design-reference/helpers.js";
    const helpers = await import(/* @vite-ignore */ path);
    expect(ringPieces(categories)).toEqual(helpers.ringPieces(categories));
    expect(shapePath("other")).toBe(helpers.categoryShape(...helpers.CATEGORY_SHAPES.other));
  });
});
