import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FreshLoginCard } from "./FreshLoginCard";
import { VALUE_ICON_PATHS, ValuesSection } from "./ValuesSection";
const freshCss = readFileSync("src/styles/fresh-login-card.css", "utf8");
const valuesCss = readFileSync("src/styles/values-section.css", "utf8");
const values = [
  { label: "Travel", colorToken: "--brand-sky", iconPath: VALUE_ICON_PATHS.travel },
  { label: "Friends and family", colorToken: "--category-coffee", iconPath: VALUE_ICON_PATHS.friendsAndFamily },
];
describe("FreshLoginCard", () => {
  it("is a status with plain words and a working Plaid button", () => {
    const onLogin = vi.fn();
    render(<FreshLoginCard onLogin={onLogin} />);
    const card = screen.getByRole("status");
    expect(card).toHaveTextContent("Your bank needs a fresh login");
    expect(card).toHaveTextContent("Your ratings are safe.");
    fireEvent.click(screen.getByRole("button", { name: "Log in with Plaid" }));
    expect(onLogin).toHaveBeenCalledOnce();
  });
  it("styles: category-rides amber, radius-26, ink text, streak", () => {
    expect(freshCss).toMatch(/\.fresh-login-card \{[^}]*border-radius: var\(--radius-26\)/);
    expect(freshCss).toMatch(/\.fresh-login-card \{[^}]*background: var\(--category-rides\)/);
    expect(freshCss).toMatch(/\.fresh-login-card \{[^}]*color: var\(--ink\)/);
    expect(freshCss).toMatch(/background: var\(--streak\)/);
  });
});
describe("ValuesSection", () => {
  it("is a labelled section with the heading, one piece per value and a preview-only Update my values button", () => {
    render(<ValuesSection values={values} />);
    const section = screen.getByRole("region", { name: "Your values" });
    expect(section).toHaveTextContent("What feels the most rewarding");
    expect(screen.getAllByRole("listitem").map((i) => i.textContent)).toEqual(["Travel", "Friends and family"]);
    const buttons = section.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    const update = screen.getByRole("button", { name: "Update my values" });
    expect(update).toHaveClass("button-large-secondary");
    expect(update).toHaveAttribute("aria-disabled", "true");
    expect(update).not.toBeDisabled();
  });
  it("does nothing when Update my values is tapped, and keeps its normal look", () => {
    const { container } = render(<ValuesSection values={values} />);
    const before = container.innerHTML;
    fireEvent.click(screen.getByRole("button", { name: "Update my values" }));
    expect(container.innerHTML).toBe(before);
    expect(valuesCss).toMatch(/\.values-section__update \{[^}]*margin-top: calc\(var\(--space-24\) \+ var\(--space-4\) \/ 2\)/);
  });
  it("hides shapes from screen readers and colors them from tokens", () => {
    const { container } = render(<ValuesSection values={values} />);
    const svgs = container.querySelectorAll(".your-values__shape");
    expect(svgs).toHaveLength(2);
    svgs.forEach((s) => expect(s).toHaveAttribute("aria-hidden", "true"));
    expect(svgs[1].querySelector("path")?.getAttribute("style")).toContain("var(--category-coffee)");
  });
  it("styles: values-purple, radius-36 top corners (steering), raise-piece pieces, 44px tall", () => {
    expect(valuesCss).toMatch(/\.values-section \{[^}]*background: var\(--values-purple\)/);
    expect(valuesCss).toMatch(/\.values-section \{[^}]*border-radius: var\(--radius-36\) var\(--radius-36\) 0 0/);
    expect(valuesCss).toMatch(/\.your-values__piece \{[^}]*height: 44px/);
    expect(valuesCss).toMatch(/\.your-values__piece \{[^}]*background: var\(--surface\)/);
    expect(valuesCss).toMatch(/\.your-values__piece \{[^}]*box-shadow: var\(--raise-piece\)/);
    expect(valuesCss).toMatch(/\.values-section__heading \{[^}]*font: var\(--heading-section\)/);
  });
});
