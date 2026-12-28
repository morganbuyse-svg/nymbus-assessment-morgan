import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Purchase } from "../domain/types";
import { tint } from "./color";
import { DetailRows } from "./DetailRows";
import { EmptyList } from "./EmptyList";
import { PurchaseDetailsTop } from "./PurchaseDetailsTop";
import { PurchaseRow, RecentRatings } from "./PurchaseRow";
const mk = (over: Partial<Purchase> = {}): Purchase => ({
  id: "a", store: "Corner Espresso", amount: 7.25, date: "2026-12-21", category: "coffee",
  isRefund: false, needsCategory: false, pending: false, account: "••42", ...over,
});
const css = readFileSync("src/styles/purchase-list.css", "utf8");
const tokens = readFileSync("design-reference/tokens.css", "utf8");
describe("PurchaseRow", () => {
  it("is one button with store, date, category, amount and a labelled rating", async () => {
    const onOpen = vi.fn();
    render(<PurchaseRow purchase={mk()} rating="not-worth-it" onOpen={onOpen} />);
    const row = screen.getByRole("button", { name: /Corner Espresso.*Dec 21 · Coffee.*\$7\.25.*Not worth it/ });
    expect(within(row).getByRole("img", { name: "Not worth it" })).toBeInTheDocument();
    await userEvent.click(row);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  it("shows a refund with a plus sign and a pending purchase as pending", () => {
    render(<PurchaseRow purchase={mk({ amount: -12, isRefund: true, pending: true })} />);
    expect(screen.getByText("+$12.00")).toBeInTheDocument();
    expect(screen.getByText(/Pending/)).toBeInTheDocument();
  });
  it("says when a purchase needs a category and shows no rating when unrated", () => {
    render(<PurchaseRow purchase={mk({ category: "", needsCategory: true })} />);
    expect(screen.getByText(/Needs a category/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
  it("is at least 68px tall and uses tokens", () => {
    expect(css).toMatch(/\.purchase-row \{[^}]*min-height: 68px/);
    expect(css).toContain("var(--sheen-not-worth-it-soft)");
    expect(css).toContain("var(--streak-banner)");
  });
});
describe("RecentRatings", () => {
  it("lists rows in a white card and opens the chosen purchase", async () => {
    const onOpen = vi.fn();
    const list = [mk({ id: "a" }), mk({ id: "b", store: "Night Owl Ramen", category: "dining" })];
    render(<RecentRatings purchases={list} ratings={{ a: "worth-it" }} onOpen={onOpen} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: /Night Owl Ramen/ }));
    expect(onOpen).toHaveBeenCalledWith(list[1]);
    expect(css).toMatch(/\.recent-ratings \{[^}]*box-shadow: var\(--raise-panel\)/);
    expect(css).toMatch(/\.recent-ratings \{[^}]*border-radius: var\(--radius-24\)/);
  });
});
describe("DetailRows", () => {
  it("pairs each label with its value", () => {
    render(<DetailRows rows={[{ label: "Date", value: "Sat, Dec 19" }, { label: "Card", value: "••17" }]} />);
    const terms = document.querySelectorAll("dt");
    const defs = document.querySelectorAll("dd");
    expect([...terms].map((t) => t.textContent)).toEqual(["Date", "Card"]);
    expect([...defs].map((d) => d.textContent)).toEqual(["Sat, Dec 19", "••17"]);
  });
  it("puts a line token between rows and rounds with radius-22", () => {
    expect(css).toMatch(/\.detail-rows__row \+ \.detail-rows__row \{[^}]*border-top: 1px solid var\(--line\)/);
    expect(css).toMatch(/\.detail-rows \{[^}]*border-radius: var\(--radius-22\)/);
  });
});
describe("EmptyList", () => {
  it("shows one short line and hides the decorative icons", () => {
    render(<EmptyList>Your ratings will show up here</EmptyList>);
    expect(screen.getByText("Your ratings will show up here")).toBeInTheDocument();
    expect(document.querySelector(".empty-list__marks")).toHaveAttribute("aria-hidden", "true");
  });
});
describe("PurchaseDetailsTop", () => {
  const dining = /--category-dining:\s*(#[0-9A-Fa-f]{6})/.exec(tokens)![1];
  it("tints the category color with tint() and puts the sheen streak on top", () => {
    document.documentElement.style.setProperty("--category-dining", dining);
    const { container } = render(<PurchaseDetailsTop purchase={mk({ category: "dining", store: "Night Owl Ramen", amount: 64.2 })} />);
    document.documentElement.style.removeProperty("--category-dining");
    const top = container.querySelector(".details-top") as HTMLElement;
    expect(top.style.getPropertyValue("--details-tint")).toBe(tint(dining, 0.8));
    expect(css).toMatch(/\.details-top \{[^}]*background: var\(--streak-tint\), var\(--details-tint\)/);
    expect(css).toMatch(/\.details-top \{[^}]*border-radius: 0 0 var\(--radius-36\) var\(--radius-36\)/);
  });
  it("shows store as the heading, amount, category and a named Back button", async () => {
    const onBack = vi.fn();
    render(<PurchaseDetailsTop purchase={mk({ category: "dining", store: "Night Owl Ramen", amount: 64.2 })} onBack={onBack} />);
    expect(screen.getByRole("heading", { level: 1, name: "Night Owl Ramen" })).toBeInTheDocument();
    expect(screen.getByText("$64.20")).toBeInTheDocument();
    expect(screen.getByText("Dining out")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to dashboard" }));
    expect(onBack).toHaveBeenCalled();
  });
});
