import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { scanLiterals } from "../design-system/checks/scanLiterals";
import { AllTransactionsCard, Banner, MoneyCard, MoneyCards } from "./DashboardParts";

const css = readFileSync("src/styles/dashboard-parts.css", "utf8");
const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/\./g, "\\.")} \\{([^}]*)\\}`))?.[1] ?? "";

describe("Banner", () => {
  it("is one named button that calls onClick, with an arrow", async () => {
    const onClick = vi.fn();
    const { container } = render(<Banner title="Keep rating" detail="5 purchases are ready" onClick={onClick} />);
    const b = screen.getByRole("button", { name: "Keep rating, 5 purchases are ready" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(container.querySelector(".banner__arrow path")?.getAttribute("d")).toMatch(/13 6l6 6-6 6/);
    await userEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
  it("styles: 72px, radius-24, sheen-worth-it with streak-banner, 44px ink circle with a white arrow", () => {
    const r = rule(".banner");
    expect(r).toMatch(/height: 72px/);
    expect(r).toMatch(/border-radius: var\(--radius-24\)/);
    expect(r).toMatch(/background: var\(--streak-banner\), var\(--sheen-worth-it\)/);
    expect(rule(".banner__arrow")).toMatch(/background: var\(--ink\)/);
    expect(rule(".banner__arrow")).toMatch(/color: var\(--surface\)/);
    expect(rule(".banner__arrow")).toMatch(/min-height: 44px/);
  });
});

describe("MoneyCard", () => {
  it("shows the amount and a rating label, with an icon that is not the only cue", () => {
    const { container } = render(
      <MoneyCards>
        <MoneyCard amount="$408" rating="worth-it" />
        <MoneyCard amount="$139" rating="not-worth-it" />
      </MoneyCards>,
    );
    expect(screen.getByText("$408")).toBeInTheDocument();
    expect(screen.getByText("Worth it")).toBeInTheDocument();
    expect(screen.getByText("Not worth it")).toBeInTheDocument();
    expect(container.querySelector(".money-card__icon--worth-it path")?.getAttribute("d")).toMatch(/9 17/);
    expect(container.querySelector(".money-card__icon--not-worth-it path")?.getAttribute("d")).toMatch(/18 6/);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
  it("styles: white card, radius-24, raise-panel, number-small, 24px icon with the two sheens", () => {
    const r = rule(".money-card");
    expect(r).toMatch(/background: var\(--surface\)/);
    expect(r).toMatch(/border-radius: var\(--radius-24\)/);
    expect(r).toMatch(/box-shadow: var\(--raise-panel\)/);
    expect(rule(".money-card__amount")).toMatch(/font: var\(--number-small\)/);
    expect(rule(".money-card__icon")).toMatch(/width: 24px/);
    expect(rule(".money-card__icon--worth-it")).toMatch(/var\(--sheen-worth-it\)/);
    expect(rule(".money-card__icon--not-worth-it")).toMatch(/var\(--sheen-not-worth-it-soft\)/);
  });
});

describe("AllTransactionsCard", () => {
  it("shows the arrow as a picture only, holds no button, and reads as text with the count and month", () => {
    const { container } = render(<AllTransactionsCard count={19} month="December" />);
    expect(container.querySelector("button, a, [tabindex]")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    const arrow = container.querySelector(".all-tx__arrow");
    expect(arrow).not.toBeNull();
    expect(arrow).toHaveAttribute("aria-hidden", "true");
    expect(arrow!.querySelector("path")).toHaveAttribute("d", "M5 12h14M13 6l6 6-6 6");
    expect(container.querySelector(".all-tx")?.tagName).toBe("DIV");
    expect(rule(".all-tx__arrow")).toMatch(/background: var\(--ink\)/);
    expect(container.querySelector(".all-tx")).toHaveTextContent("19 in December");
    expect(container.querySelector(".all-tx__meta > span:last-child")).toHaveTextContent("19 in December");
    expect(container.querySelector(".all-tx")).toHaveTextContent("All transactions");
  });
  it("styles: white card, 132px, radius-24, raise-panel; hover animates transform only and stops", () => {
    const r = rule(".all-tx");
    expect(r).toMatch(/height: 132px/);
    expect(r).toMatch(/background: var\(--surface\)/);
    expect(r).toMatch(/box-shadow: var\(--raise-panel\)/);
    const frames = css.match(/@keyframes all-tx-hover \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(frames.replace(/translateY\([^)]*\)/g, "")).not.toMatch(/(?<!-)\b(left|top|width|height|margin|filter)\b/);
    expect(css).toMatch(/all-tx-hover 2\.4s ease-in-out 2;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none/);
  });
});

describe("no raw colors or shadows", () => {
  it.each(["src/ui/DashboardParts.tsx", "src/styles/dashboard-parts.css"])("%s", (file) => {
    expect(scanLiterals(file, readFileSync(file, "utf8"))).toEqual([]);
  });
});
