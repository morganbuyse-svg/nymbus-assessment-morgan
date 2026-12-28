import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FACT_ICON_PATHS, FactsList } from "./FactsList";

const css = readFileSync("src/styles/facts-list.css", "utf8");
const facts = [
  { label: "Read-only", category: "going-out", iconPath: FACT_ICON_PATHS.eye },
  { label: "Masked accounts", category: "rides", iconPath: FACT_ICON_PATHS.lock },
  { label: "Disconnect anytime", category: "coffee", iconPath: FACT_ICON_PATHS.plug },
];

describe("FactsList", () => {
  it("is a real list with one item per fact, in order, with real text", () => {
    render(<FactsList facts={facts} />);
    const list = screen.getByRole("list", { name: "What to know" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual(facts.map((f) => f.label));
  });
  it("hides the icons from screen readers and colors them by category", () => {
    const { container } = render(<FactsList facts={facts} />);
    const icons = container.querySelectorAll(".facts-list__icon");
    expect(icons).toHaveLength(3);
    icons.forEach((i) => expect(i).toHaveAttribute("aria-hidden", "true"));
    expect((icons[1] as HTMLElement).style.getPropertyValue("--fact-color")).toBe("var(--category-rides)");
  });
  it("styles: 44px pill, radius-full, surface, ink text, raise-small, 32px round icon", () => {
    expect(css).toMatch(/\.facts-list__item \{[^}]*height: 44px/);
    expect(css).toMatch(/\.facts-list__item \{[^}]*border-radius: var\(--radius-full\)/);
    expect(css).toMatch(/\.facts-list__item \{[^}]*background: var\(--surface\)/);
    expect(css).toMatch(/\.facts-list__item \{[^}]*color: var\(--ink\)/);
    expect(css).toMatch(/\.facts-list__item \{[^}]*box-shadow: var\(--raise-small\)/);
    expect(css).toMatch(/\.facts-list__icon \{[^}]*width: 32px[^}]*height: 32px[^}]*border-radius: 50%/);
  });
});
