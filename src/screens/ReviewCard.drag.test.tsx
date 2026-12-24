import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Purchase, ReviewState } from "../domain/types";
import { initialState } from "../domain/storage";
import { ReviewScreen } from "./ReviewScreen";

const purchases: Purchase[] = ["a", "b"].map((id, i) => ({
  id, store: `Store ${id}`, amount: 10 + i, date: "2026-12-21", category: "coffee",
  isRefund: false, needsCategory: false, pending: false, account: "••42",
}));
const state: ReviewState = { ...initialState(), review: { ids: ["a", "b"], kind: "first", cursor: 0 } };

function setup() {
  const dispatch = vi.fn();
  render(<ReviewScreen state={state} purchases={purchases} dispatch={dispatch} />);
  const card = screen.getByRole("group", { name: /Store a/ });
  return { dispatch, card };
}
function drag(card: HTMLElement, dx: number, dy: number) {
  fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
  fireEvent.pointerMove(card, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
  fireEvent.pointerUp(card, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
}

describe("ReviewCard pointer drag", () => {
  it("rates worth it on a long drag right", () => {
    const { dispatch, card } = setup();
    drag(card, 120, 5);
    expect(dispatch).toHaveBeenCalledWith({ type: "rate", rating: "worth-it" });
  });

  it("rates left out on a long drag down", () => {
    const { dispatch, card } = setup();
    drag(card, 0, 120);
    expect(dispatch).toHaveBeenCalledWith({ type: "rate", rating: "left-out" });
  });

  it("springs back on a short drag and does not rate", () => {
    const { dispatch, card } = setup();
    drag(card, 40, 0);
    expect(dispatch).not.toHaveBeenCalled();
    expect(card.style.transform).toBe("");
  });

  it("greys the card with a Leave out label while dragged down", () => {
    const { card } = setup();
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 135 });
    expect(card.style.filter).toBe("grayscale(0.5)");
    expect(card.querySelector(".review-card__label--leave-out")).toHaveStyle({ opacity: "0.5" });
  });

  it("treats a tiny movement as a click, not a drag", () => {
    const { dispatch, card } = setup();
    drag(card, 3, 2);
    expect(dispatch).not.toHaveBeenCalled();
    expect(card.style.transform).toBe("");
  });
});
