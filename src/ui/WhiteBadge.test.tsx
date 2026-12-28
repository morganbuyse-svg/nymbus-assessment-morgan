import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scanLiterals } from "../design-system/checks/scanLiterals";
import { WhiteBadge } from "./WhiteBadge";

const raw = readFileSync("src/styles/white-badge.css", "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
function rule(selector: string): string {
  const re = /([^{}]+)\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  let out = "";
  while ((m = re.exec(css))) if (m[1].split(",").some((s) => s.trim() === selector)) out += m[2];
  if (!out) throw new Error(`no rule for ${selector}`);
  return out;
}

describe("WhiteBadge conformance (10.1, 10.17, 10.20)", () => {
  it("is 290px square, with the badge shadow token and ink text", () => {
    const r = rule(".white-badge");
    expect(r).toMatch(/width:\s*290px/);
    expect(r).toMatch(/height:\s*290px/);
    expect(r).toMatch(/color:\s*var\(--ink\)/);
    expect(rule(".white-badge__shape")).toMatch(/filter:\s*var\(--shadow-badge\)/);
  });

  it("fills the shape with surface and a surface streak, with no sheen token (white pieces take none)", () => {
    const { container } = render(<WhiteBadge count={3} words="of 5 were worth it" />);
    const paths = container.querySelectorAll(".white-badge__shape path");
    expect(paths[0]).toHaveAttribute("fill", "var(--surface)");
    expect(paths[1].getAttribute("fill")).toMatch(/^url\(#/);
    for (const s of container.querySelectorAll("stop")) expect((s as SVGElement).style.stopColor).toBe("var(--surface)");
    expect(raw).not.toMatch(/--sheen-|--streak/);
    expect(container.querySelector(".white-badge__shape")).toHaveAttribute("aria-hidden", "true");
  });

  it("count: number and words use the badge and banner type tokens", () => {
    render(<WhiteBadge count={3} words="of 5 were worth it" />);
    expect(screen.getByText("3")).toHaveClass("white-badge__number");
    expect(screen.getByText("of 5 were worth it")).toHaveClass("white-badge__words");
    const num = rule(".white-badge__number");
    expect(num).toMatch(/font:\s*var\(--number-badge\)/);
    expect(num).toMatch(/letter-spacing:\s*var\(--number-badge-spacing\)/);
    expect(rule(".white-badge__words")).toMatch(/font:\s*var\(--title-banner\)/);
    expect(rule(".white-badge__words")).toMatch(/margin-top:\s*var\(--space-12\)/);
  });

  it.each([["lock"], ["heart"]] as const)("%s: a named picture drawn in ink", (icon) => {
    render(<WhiteBadge icon={icon} label={`The ${icon}`} />);
    const img = screen.getByRole("img", { name: `The ${icon}` });
    for (const p of img.querySelectorAll("path")) {
      expect(["var(--ink)", "none"]).toContain(p.getAttribute("fill"));
    }
    expect(img.innerHTML).toContain("var(--ink)");
  });

  it("takes an entrance class from the screen and holds no motion itself", () => {
    const { container } = render(<WhiteBadge count={5} className="motion-once" />);
    expect(container.firstElementChild).toHaveClass("white-badge", "motion-once");
    expect(css).not.toMatch(/animation|@keyframes|transition/);
  });

  it("has no color or shadow literals", () => {
    expect(scanLiterals("src/styles/white-badge.css", raw)).toEqual([]);
    expect(scanLiterals("src/ui/WhiteBadge.tsx", readFileSync("src/ui/WhiteBadge.tsx", "utf8"))).toEqual([]);
  });
});
