import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Purchase, ReviewState } from "../domain/types";
import { NiceJobScreen } from "./NiceJobScreen";

const list: Purchase[] = ["a", "b", "c"].map((id, i) => ({
  id, store: `Store ${id}`, amount: 10 + i, date: "2026-12-20", category: ["dining", "coffee", "shopping"][i],
  isRefund: false, needsCategory: false, pending: false, account: "••42",
}));
const state: ReviewState = {
  ...initialState(),
  ratings: { a: "worth-it", b: "worth-it", c: "worth-it" },
  review: { ids: ["a", "b", "c"], kind: "first", cursor: 3, rated: ["a", "b", "c"] },
  niceJobPending: true,
};

function mockReduced(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false,
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("NiceJobScreen motion (8.11)", () => {
  it("plays the entrance once: confetti, badge, shapes and text carry motion-once", () => {
    mockReduced(false);
    const { container } = render(<NiceJobScreen state={state} dispatch={vi.fn()} purchases={list} />);
    expect(screen.getByTestId("nice-job-confetti").children.length).toBeGreaterThan(0);
    expect(container.querySelectorAll(".nice-job__piece.motion-once").length).toBe(26);
    expect(container.querySelector(".nice-job__badge.motion-once")).not.toBeNull();
    expect(container.querySelectorAll(".nice-job__shape.motion-once").length).toBe(3);
    expect(container.querySelector(".nice-job__badge-text.motion-once")).not.toBeNull();
    expect(container.querySelector(".badge-turn")).toBeNull();
  });

  it("shows the finished picture with no motion classes under reduced motion", () => {
    mockReduced(true);
    const { container } = render(<NiceJobScreen state={state} dispatch={vi.fn()} purchases={list} />);
    expect(container.querySelector(".motion-once")).toBeNull();
    expect(container.querySelectorAll(".nice-job__shape").length).toBe(3);
    expect(screen.getByText("purchases worth it to you")).toBeInTheDocument();
  });
});
