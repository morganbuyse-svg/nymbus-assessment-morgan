import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { useReducer } from "react";
import { describe, expect, it, vi } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Action, Purchase, ReviewState } from "../domain/types";
import { ReviewScreen } from "./ReviewScreen";

const mk = (id: string, store: string, category: string, amount: number, date: string): Purchase => ({
  id, store, amount, date, category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [
  mk("a", "Corner Espresso", "coffee", 4.5, "2026-12-21"),
  mk("b", "Pizza Place", "dining", 23.1, "2026-12-20"),
  mk("c", "Shoe Shop", "shopping", 80, "2026-12-19"),
  mk("d", "Ride Co", "rides", 12, "2026-12-18"),
  mk("e", "Movie House", "going-out", 15, "2026-12-17"),
];
const ids = purchases.map((p) => p.id);

function startState(kind: "first" | "later" = "first"): ReviewState {
  return { ...initialState(), review: { ids, kind, cursor: 0 } };
}

function Harness({ start, spy }: { start: ReviewState; spy?: (a: Action) => void }) {
  const [state, dispatch] = useReducer(createReviewReducer(purchases), start);
  return (
    <ReviewScreen
      state={state}
      purchases={purchases}
      dispatch={(a) => {
        spy?.(a);
        dispatch(a);
      }}
    />
  );
}

const press = (key: string) => act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const css = readFileSync("src/styles/review.css", "utf8");

describe("ReviewScreen", () => {
  it("shows the heading, hint, tag above the heading, and the steps", () => {
    const { container } = render(<Harness start={startState()} />);
    const heading = screen.getByRole("heading", { level: 1, name: "Would you buy it again?" });
    const tag = screen.getByText("1 of 5");
    expect(tag.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Swipe the card, or use the buttons")).toBeInTheDocument();
    expect(container.querySelectorAll(".review__step")).toHaveLength(5);
    expect(container.querySelectorAll(".review__step--done")).toHaveLength(0);
  });

  it("shows the card contents with the account as ••42 only", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    expect(within(card).getByText("Coffee")).toBeInTheDocument();
    expect(within(card).getByText("Corner Espresso")).toBeInTheDocument();
    expect(within(card).getByText("$4.50")).toBeInTheDocument();
    expect(card).toHaveTextContent("Mon, Dec 21 · Card ••42");
    expect(card.querySelector("svg")).not.toBeNull();
  });

  it("has no Skip action and no tab bar", () => {
    render(<Harness start={startState()} />);
    expect(screen.queryByText(/skip/i)).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("shows the category tag as plain text, not a button", () => {
    render(<Harness start={startState()} />);
    expect(screen.queryByRole("button", { name: /coffee/i })).toBeNull();
    const tag = screen.getByText("Coffee");
    expect(tag.closest("button")).toBeNull();
    expect(tag.querySelector("svg")).toBeNull();
  });

  it("shows the next card peeking behind, hidden from assistive tech", () => {
    const { container } = render(<Harness start={startState()} />);
    const next = container.querySelector(".review-card--next");
    expect(next).toHaveTextContent("Pizza Place");
    expect(next).toHaveAttribute("aria-hidden", "true");
  });

  it("orders the buttons Not worth it, Leave out, Worth it with spoken labels", () => {
    render(<Harness start={startState()} />);
    const names = screen.getAllByRole("button").map((b) => b.textContent?.trim());
    expect(names).toEqual(["Not worth it", "Leave out", "Worth it"]);
    expect(screen.getByRole("button", { name: "Not worth it" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave out" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Worth it" })).toBeInTheDocument();
  });

  it("gives every button a spoken label, including Back and Undo", async () => {
    render(<Harness start={startState("later")} />);
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    for (const b of screen.getAllByRole("button")) {
      expect((b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).not.toBe("");
    }
    expect(screen.getByRole("button", { name: "Back to dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo last" })).toBeInTheDocument();
  });

  it("keeps buttons 44px or larger and 12px apart in the CSS", () => {
    expect(css).toMatch(/\.rating-button\s*{[^}]*min-height:\s*68px/);
    expect(css).toMatch(/\.rating-button\s*{[^}]*min-width:\s*44px/);
    expect(css).toMatch(/\.review__buttons\s*{[^}]*gap:\s*var\(--space-12\)/);
    expect(css).toMatch(/\.review__undo\s*{[^}]*min-height:\s*44px/);
  });

  it("moves focus to the current card on open and after each rating", async () => {
    render(<Harness start={startState()} />);
    expect(screen.getByRole("group")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    const card = screen.getByRole("group");
    expect(card).toHaveAccessibleName(/^Pizza Place/);
    expect(card).toHaveFocus();
  });

  it("accepts arrow keys on open with no click, and announces them", () => {
    render(<Harness start={startState()} />);
    const live = screen.getByTestId("review-live-region");
    expect(live).toHaveAttribute("aria-live", "polite");
    press("ArrowRight");
    expect(screen.getByText("2 of 5")).toBeInTheDocument();
    expect(live).toHaveTextContent("Corner Espresso, worth it");
    press("ArrowLeft");
    expect(live).toHaveTextContent("Pizza Place, not worth it");
    press("ArrowDown");
    expect(live).toHaveTextContent("Shoe Shop, left out");
    expect(screen.getByText("4 of 5")).toBeInTheDocument();
  });

  it("fills a step for each completed card", () => {
    const { container } = render(<Harness start={startState()} />);
    press("ArrowRight");
    press("ArrowRight");
    expect(container.querySelectorAll(".review__step--done")).toHaveLength(2);
  });

  it("gives keys and buttons the same actions", async () => {
    const pairs: [string, string, string][] = [
      ["ArrowRight", "Worth it", "worth-it"],
      ["ArrowLeft", "Not worth it", "not-worth-it"],
      ["ArrowDown", "Leave out", "left-out"],
    ];
    for (const [key, name, rating] of pairs) {
      const viaKey = vi.fn();
      const a = render(<Harness start={startState()} spy={viaKey} />);
      press(key);
      a.unmount();
      const viaButton = vi.fn();
      const b = render(<Harness start={startState()} spy={viaButton} />);
      await userEvent.click(screen.getByRole("button", { name }));
      b.unmount();
      expect(viaKey).toHaveBeenCalledWith({ type: "rate", rating });
      expect(viaButton.mock.calls).toEqual(viaKey.mock.calls);
    }
  });

  it("ignores other keys and held-down repeats", () => {
    const spy = vi.fn();
    render(<Harness start={startState()} spy={spy} />);
    press("ArrowUp");
    press("Enter");
    act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", repeat: true, bubbles: true })));
    expect(spy).not.toHaveBeenCalled();
  });

  it("shows Undo last in place of the hint once a rating exists, and undoes with an announcement", async () => {
    render(<Harness start={startState()} />);
    expect(screen.queryByRole("button", { name: "Undo last" })).toBeNull();
    press("ArrowRight");
    expect(screen.queryByText("Swipe the card, or use the buttons")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Undo last" }));
    expect(screen.getByText("1 of 5")).toBeInTheDocument();
    expect(screen.getByTestId("review-live-region")).toHaveTextContent("Corner Espresso, rating undone");
    expect(screen.queryByRole("button", { name: "Undo last" })).toBeNull();
    expect(screen.getByRole("group")).toHaveFocus();
  });

  it("shows no Back button in the first review", () => {
    render(<Harness start={startState("first")} />);
    expect(screen.queryByRole("button", { name: "Back to dashboard" })).toBeNull();
  });

  it("sends Back in a later review", async () => {
    const spy = vi.fn();
    render(<Harness start={startState("later")} spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name: "Back to dashboard" }));
    expect(spy).toHaveBeenCalledWith({ type: "back" });
  });
});
