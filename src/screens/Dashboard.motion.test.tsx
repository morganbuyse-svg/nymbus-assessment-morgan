import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "./Dashboard";

const mk = (id: string, category: string): Purchase => ({
  id, store: `Store ${id}`, amount: 10, date: "2026-12-20", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const list = Array.from({ length: 7 }, (_, i) => mk(`p${i}`, i % 2 ? "coffee" : "dining"));
function stateWith(ratings: Rating[]): ReviewState {
  const ids = list.map((p) => p.id).slice(0, ratings.length);
  return {
    ...initialState(),
    firstReviewDone: true,
    ratings: Object.fromEntries(ids.map((id, i) => [id, ratings[i]])),
    review: { ids, kind: "first", cursor: ids.length, rated: ids },
  };
}
const five: Rating[] = ["worth-it", "worth-it", "not-worth-it", "worth-it", "not-worth-it"];

describe("Dashboard motion (11.4)", () => {
  it("marks the knob, total card and bars as play-once motion", () => {
    const { container } = render(<Dashboard state={stateWith(five)} dispatch={vi.fn<(a: Action) => void>()} purchases={list} />);
    expect(container.querySelector(".gauge__knob.motion-once")).not.toBeNull();
    expect(container.querySelector(".dashboard__total.motion-once")).not.toBeNull();
    expect(container.querySelectorAll(".dashboard__bar-fill.motion-once").length).toBe(2);
  });

  it("keeps the same elements when a rating changes, so the motion does not replay", () => {
    const dispatch = vi.fn<(a: Action) => void>();
    const { container, rerender } = render(<Dashboard state={stateWith(five)} dispatch={dispatch} purchases={list} />);
    const knob = container.querySelector(".gauge__knob");
    const total = container.querySelector(".dashboard__total");
    const bars = Array.from(container.querySelectorAll(".dashboard__bar-fill"));
    rerender(<Dashboard state={stateWith(["not-worth-it", ...five.slice(1)])} dispatch={dispatch} purchases={list} />);
    expect(container.querySelector(".gauge__knob")).toBe(knob);
    expect(container.querySelector(".dashboard__total")).toBe(total);
    expect(Array.from(container.querySelectorAll(".dashboard__bar-fill"))).toEqual(bars);
  });
});
