import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ReviewCardView, WHITE_TEXT_CATEGORIES } from "./ReviewCardView";
import { SwipeLabel } from "./SwipeLabel";

const css = readFileSync("src/ui/reviewCardView.css", "utf8");
const rule = (selector: string) => {
  const m = new RegExp(`(^|\\n)${selector.replace(/[.]/g, "\\.")}\\s*\\{([^}]*)\\}`).exec(css);
  if (!m) throw new Error(`no rule for ${selector}`);
  return m[2];
};

describe("ReviewCardView conformance (10.1, 10.6, 10.17, 10.20)", () => {
  it("shows tag, store, amount and date, with the category color as a token", () => {
    const { container } = render(
      <ReviewCardView category="dining" categoryLabel="Dining out" store="Night Owl Ramen" amount="$64.20" meta="Sat, Dec 19 · Card ••17" />,
    );
    expect(screen.getByText("Dining out")).toBeInTheDocument();
    expect(screen.getByText("Night Owl Ramen")).toBeInTheDocument();
    expect(screen.getByText("$64.20")).toBeInTheDocument();
    expect(screen.getByText("Sat, Dec 19 · Card ••17")).toBeInTheDocument();
    expect((container.firstChild as HTMLElement).style.getPropertyValue("--card-color")).toBe("var(--category-dining)");
    expect(container.querySelector("svg")).not.toBeNull(); // the category shape
  });

  it("uses radius-32, the category color, streak on top, and tokens for type", () => {
    expect(rule(".review-card-view")).toMatch(/border-radius:\s*var\(--radius-32\)/);
    expect(rule(".review-card-view")).toMatch(/background:\s*var\(--card-color\)/);
    expect(rule(".review-card-view__sheen")).toMatch(/var\(--streak\)/);
    expect(rule(".review-card-view__category")).toMatch(/background:\s*var\(--card-tag-fill\)/);
    expect(rule(".review-card-view__store")).toMatch(/var\(--title-card\)/);
    expect(rule(".review-card-view__amount")).toMatch(/var\(--number-card\)/);
  });

  it("places the tag top, the details bottom, and fills its parent", () => {
    expect(rule(".review-card-view")).toMatch(/width:\s*100%/);
    expect(rule(".review-card-view")).toMatch(/height:\s*100%/);
    expect(rule(".review-card-view")).toMatch(/flex-direction:\s*column/);
    expect(rule(".review-card-view__spacer")).toMatch(/flex:\s*1/);
    expect(rule(".review-card-view__shape")).toMatch(/right:/);
  });

  it("switches to white text only for the categories the tokens mark", () => {
    const { container, rerender } = render(
      <ReviewCardView category="gifts" categoryLabel="Gifts" store="S" amount="$1.00" meta="m" />,
    );
    expect(container.firstChild).toHaveClass("review-card-view--white-text");
    expect(rule(".review-card-view--white-text")).toMatch(/color:\s*var\(--surface\)/);
    rerender(<ReviewCardView category="dining" categoryLabel="Dining out" store="S" amount="$1.00" meta="m" />);
    expect(container.firstChild).not.toHaveClass("review-card-view--white-text");
    expect(WHITE_TEXT_CATEGORIES.size).toBe(6);
  });

  it("keeps the sheen on the card only, and the label icons use no sheen", () => {
    expect(css.match(/--streak/g)).toHaveLength(1);
  });
});

describe("SwipeLabel conformance", () => {
  it.each([
    ["worth-it", "Worth it", "--worth-it"],
    ["not-worth-it", "Not worth it", "--not-worth-it"],
    ["leave-out", "Leave out", "--surface"],
  ] as const)("%s has a word, an icon, a token fill and is hidden from assistive tech", (kind, word, token) => {
    const { container } = render(<SwipeLabel kind={kind} />);
    const el = container.firstChild as HTMLElement;
    expect(el).toHaveTextContent(word);
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el.querySelector("svg")).not.toBeNull();
    expect(rule(`.swipe-label--${kind}`)).toContain(`background: var(${token})`);
  });

  it("uses the pill corner, and takes opacity and static placement as props", () => {
    expect(rule(".swipe-label")).toMatch(/border-radius:\s*var\(--radius-full\)/);
    const { container } = render(<SwipeLabel kind="worth-it" opacity={0.4} placement="static" />);
    const el = container.firstChild as HTMLElement;
    expect(el.style.opacity).toBe("0.4");
    expect(el).toHaveClass("swipe-label--static");
  });
});
