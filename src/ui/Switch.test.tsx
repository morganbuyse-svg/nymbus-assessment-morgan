import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";
const css = readFileSync("src/styles/switch.css", "utf8");
const options = [
  { value: "worth-it", label: "Worth it or not" },
  { value: "categories", label: "Categories" },
] as const;
describe("Switch", () => {
  it("is a radiogroup of two radios, the chosen one aria-checked", () => {
    render(<Switch label="Color the graph by" options={options} value="worth-it" onChange={() => {}} />);
    expect(screen.getByRole("radiogroup", { name: "Color the graph by" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(2);
    expect(screen.getByRole("radio", { name: "Worth it or not" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Categories" })).toHaveAttribute("aria-checked", "false");
  });
  it("calls onChange on click and on arrow keys", () => {
    const onChange = vi.fn();
    render(<Switch label="Color the graph by" options={options} value="worth-it" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Categories" }));
    expect(onChange).toHaveBeenLastCalledWith("categories");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Worth it or not" }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("categories");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Worth it or not" }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("categories");
  });
  it("only the chosen radio is in the tab order", () => {
    render(<Switch label="x" options={options} value="categories" onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: "Categories" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Worth it or not" })).toHaveAttribute("tabindex", "-1");
  });
  it("styles: white pill with raise-panel, 46px options, chosen is ink with white text", () => {
    expect(css).toMatch(/\.switch \{[^}]*background: var\(--surface\)/);
    expect(css).toMatch(/\.switch \{[^}]*border-radius: var\(--radius-full\)/);
    expect(css).toMatch(/\.switch \{[^}]*box-shadow: var\(--raise-panel\)/);
    expect(css).toMatch(/\.switch__option \{[^}]*min-height: 46px/);
    expect(css).toMatch(/\.switch__option--checked \{[^}]*background: var\(--ink\)[^}]*color: var\(--surface\)/);
  });
});
