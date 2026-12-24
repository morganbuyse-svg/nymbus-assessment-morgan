import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Purchase, ReviewState } from "../domain/types";
import { ReviewScreen } from "./ReviewScreen";

const purchases: Purchase[] = ["a", "b"].map((id, i) => ({
  id, store: `Store ${id}`, amount: 10 + i, date: "2026-12-21", category: "coffee",
  isRefund: false, needsCategory: false, pending: false, account: "••42",
}));
const state: ReviewState = { ...initialState(), review: { ids: ["a", "b"], kind: "first", cursor: 0 } };

function setup() {
  return render(<ReviewScreen state={state} purchases={purchases} dispatch={vi.fn()} />);
}
function mockReducedMotion(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches, media: query, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  // @ts-expect-error remove the mock so other tests see jsdom's default
  delete window.matchMedia;
  vi.useRealTimers();
});

describe("ReviewCard motion", () => {
  it("shows a leaving copy that exits toward the choice, then removes it on animationend", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^Worth it/ }));
    const leaving = screen.getByTestId("review-leaving");
    const card = leaving.querySelector(".review-card--exiting");
    expect(card).not.toBeNull();
    expect(leaving).toHaveAttribute("aria-hidden", "true");
    // React listens for the vendor-prefixed name where jsdom lacks AnimationEvent.
    fireEvent.animationEnd(card as Element);
    fireEvent(card as Element, new Event("webkitAnimationEnd", { bubbles: true }));
    expect(screen.queryByTestId("review-leaving")).toBeNull();
  });

  it("feeds a left-out card through the shred mask with 22 clippings, and removes it on the fallback timer", () => {
    vi.useFakeTimers();
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^Leave out/ }));
    const leaving = screen.getByTestId("review-leaving");
    expect(leaving.querySelector(".shred-mask .review-card--shredding")).not.toBeNull();
    expect(screen.getByTestId("review-clippings").children).toHaveLength(22);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByTestId("review-leaving")).toBeNull();
    expect(screen.queryByTestId("review-clippings")).toBeNull();
  });

  it("renders no leaving copy or clippings under reduced motion", () => {
    mockReducedMotion(true);
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^Leave out/ }));
    expect(screen.queryByTestId("review-leaving")).toBeNull();
    expect(screen.queryByTestId("review-clippings")).toBeNull();
    expect(document.querySelector(".review-card__shape-motion.motion-once")).toBeNull();
  });
});
