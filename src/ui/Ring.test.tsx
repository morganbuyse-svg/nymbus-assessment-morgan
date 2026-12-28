import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CategoryTotal } from "../domain/dashboard";
import { Ring } from "./Ring";
import { ringPieces } from "./ringPieces";
import { shapePath } from "./shapes";

const css = readFileSync("src/styles/ring.css", "utf8");
const src = readFileSync("src/ui/Ring.tsx", "utf8");

const t = (category: string, label: string, worthCents: number, notWorthCents: number): CategoryTotal => ({
  category,
  label,
  worthCents,
  notWorthCents,
});
const totals = [
  t("shopping", "Shopping", 24800, 6400),
  t("going-out", "Going out", 9600, 0),
  t("rides", "Rides", 0, 3875),
];
const noop = () => {};
const live = (c: HTMLElement) => c.querySelector("[aria-live='polite']")!;

describe("Ring", () => {
  it("worth it view: each category is a 44px button with a spoken label and aria-pressed", () => {
    render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />);
    expect(screen.getByRole("button", { name: "Shopping: $312.00, 79% worth it" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(css).toMatch(/\.ring__icon \{[^}]*width: 44px[^}]*height: 44px/);
  });

  it("middle: rate by amount, announced politely", () => {
    const { container } = render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />);
    expect(live(container)).toHaveTextContent("77%");
    expect(live(container)).toHaveTextContent("worth-it rate");
    expect(live(container)).toHaveTextContent("Tap a category to learn more");
  });

  it("selected: icon is pressed, the middle shows the category, a second tap clears it", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId="shopping" onSelect={onSelect} />,
    );
    const b = screen.getByRole("button", { name: /^Shopping/ });
    expect(b).toHaveAttribute("aria-pressed", "true");
    expect(b.className).toContain("ring__icon--picked");
    expect(live(container)).toHaveTextContent("79%");
    expect(live(container)).toHaveTextContent("Shopping");
    expect(live(container)).toHaveTextContent("$248.00 of $312.00 worth it");
    fireEvent.click(b);
    expect(onSelect).toHaveBeenCalledWith(null);
    fireEvent.click(screen.getByRole("button", { name: /^Rides/ }));
    expect(onSelect).toHaveBeenLastCalledWith("rides");
  });

  it("categories view: cents in the middle, the Category_Count, and the share when picked", () => {
    const { container, rerender } = render(
      <Ring view="categories" ringTotals={totals} categoryCount={9} selectedId={null} onSelect={noop} />,
    );
    expect(live(container)).toHaveTextContent("$446.75");
    expect(live(container)).toHaveTextContent("rated spending");
    expect(live(container)).toHaveTextContent("9 categories");
    rerender(<Ring view="categories" ringTotals={totals} categoryCount={9} selectedId="shopping" onSelect={noop} />);
    expect(live(container)).toHaveTextContent("$312.00");
    expect(live(container)).toHaveTextContent("70% of rated spending");
    expect(container.innerHTML).toContain("var(--graph-blue)");
    expect(container.innerHTML).not.toContain("var(--worth-it-edge)");
  });

  it("a $546.70 total shows in cents", () => {
    const five = [t("a", "A", 10000, 0), t("b", "B", 20000, 0), t("c", "C", 0, 12000), t("d", "D", 5000, 0), t("e", "E", 0, 7670)];
    const { container } = render(<Ring view="categories" ringTotals={five} categoryCount={5} selectedId={null} onSelect={noop} />);
    expect(live(container)).toHaveTextContent("$546.70");
    expect(live(container)).toHaveTextContent("5 categories");
  });

  it("one category reads in the singular", () => {
    const { container } = render(
      <Ring view="categories" ringTotals={[t("dining", "Dining out", 1250, 0)]} categoryCount={1} selectedId={null} onSelect={noop} />,
    );
    expect(live(container)).toHaveTextContent("1 category");
  });

  it("no ratings yet: gray empty ring, message in the middle, icons are not buttons", () => {
    const { container } = render(
      <Ring
        view="worth-it"
        ringTotals={[]}
        categoryCount={0}
        selectedId={null}
        onSelect={noop}
        waiting={["dining", "shopping", "coffee", "rides", "going-out", "subscriptions"]}
      />,
    );
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(live(container)).toHaveTextContent("No ratings yetRate a purchase to see your worth-it rate");
    expect(container.querySelectorAll("li")).toHaveLength(5);
    expect(container.innerHTML).toContain("var(--empty-ring-edge)");
    expect(container.innerHTML).toContain("var(--empty-ring)");
    expect(container.innerHTML).toContain("var(--left-out-dot)");
  });

  it("a selection that no longer exists shows the middle for no selection", () => {
    const { container } = render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId="dining" onSelect={noop} />);
    expect(live(container)).toHaveTextContent("Tap a category to learn more");
    expect(screen.getAllByRole("button").every((b) => b.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("the Everything else piece is spoken as Everything else", () => {
    const withRest = [...totals, t("everything-else", "Everything else", 1000, 1000)];
    render(<Ring view="worth-it" ringTotals={withRest} categoryCount={12} selectedId={null} onSelect={noop} />);
    expect(screen.getByRole("button", { name: "Everything else: $20.00, 50% worth it" })).toBeTruthy();
  });

  it("data-ending-target is on the middle, once, in every state", () => {
    const states = [
      <Ring key="w" view="worth-it" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />,
      <Ring key="s" view="worth-it" ringTotals={totals} categoryCount={3} selectedId="rides" onSelect={noop} />,
      <Ring key="c" view="categories" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />,
      <Ring key="e" view="worth-it" ringTotals={[]} categoryCount={0} selectedId={null} onSelect={noop} />,
    ];
    for (const s of states) {
      const { container, unmount } = render(s);
      const targets = container.querySelectorAll("[data-ending-target]");
      expect(targets).toHaveLength(1);
      expect(targets[0]).toBe(live(container));
      expect(targets[0].className).toBe("ring__middle");
      unmount();
    }
  });

  it("every badge uses the same 7-point wavy shape", () => {
    const { container } = render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />);
    const shapes = [...container.querySelectorAll(".ring__badge path")].map((p) => p.getAttribute("d"));
    expect(shapes).toHaveLength(3);
    for (const d of shapes) expect(d).toBe(shapePath("other"));
  });

  it("sizes: a 296px ring in a 316px frame, with pieces drawn at 20 and 16 wide (26 and 22 picked)", () => {
    expect(css).toMatch(/\.ring \{[^}]*width: 316px[^}]*height: 316px/);
    expect(css).toMatch(/\.ring__inner \{[^}]*width: 296px[^}]*height: 296px/);
    const { container } = render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId="rides" onSelect={noop} />);
    const widths = [...container.querySelectorAll("svg.ring__svg path")].map((p) => p.getAttribute("stroke-width"));
    expect(widths).toEqual(expect.arrayContaining(["20", "16", "26", "22"]));
  });

  it("tokens only: no hex colors in the styles or the component", () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(src).not.toMatch(/\bred\b/i);
  });

  it("worth it pieces use the worth-it and not-worth-it edge tokens", () => {
    const { container } = render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />);
    expect(container.innerHTML).toContain("var(--worth-it-edge)");
    expect(container.innerHTML).toContain("var(--not-worth-it-edge)");
  });

  it("is flat: no shadow or filter in the ring styles or the markup", () => {
    expect(css).not.toMatch(/box-shadow|drop-shadow|filter|--raise/);
    const { container } = render(<Ring view="worth-it" ringTotals={totals} categoryCount={3} selectedId={null} onSelect={noop} />);
    expect(container.innerHTML).not.toMatch(/filter|shadow/);
  });

  it("ringPieces matches helpers.js", async () => {
    const path = "../../design-reference/helpers.js";
    const helpers = await import(/* @vite-ignore */ path);
    const input = totals.map((c) => ({ id: c.category, worthIt: c.worthCents, notWorthIt: c.notWorthCents }));
    expect(ringPieces(input)).toEqual(helpers.ringPieces(input));
    expect(shapePath("other")).toBe(helpers.categoryShape(...helpers.CATEGORY_SHAPES.other));
  });
});
