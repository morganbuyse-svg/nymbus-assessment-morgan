import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY, initialState, serialize } from "../domain/storage";
import type { Purchase } from "../domain/types";
import { useReviewStore } from "./useReviewStore";

const mk = (id: string, category = "coffee"): Purchase => ({
  id, store: "Cafe", amount: 4.5, date: "2026-01-02", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const six = ["a", "b", "c", "d", "e", "f"].map((id) => mk(id));

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("useReviewStore", () => {
  it("starts the first review automatically and saves it", () => {
    const { result } = renderHook(() => useReviewStore(six));
    expect(result.current.screen).toBe("review");
    expect(result.current.state.review?.kind).toBe("first");
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"kind":"first"');
  });

  it("saves after an action", () => {
    const { result } = renderHook(() => useReviewStore(six));
    act(() => result.current.dispatch({ type: "rate", rating: "worth-it" }));
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY)!);
    expect(Object.values(saved.ratings)).toEqual(["worth-it"]);
  });

  it("restores saved state on start", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      serialize({ ...initialState(), firstReviewDone: true, ratings: { a: "worth-it" } }),
    );
    const { result } = renderHook(() => useReviewStore(six));
    expect(result.current.state.ratings).toEqual({ a: "worth-it" });
    expect(result.current.screen).toBe("dashboard");
  });

  it("does not start the first review while the shell holds it back, then starts it when allowed", () => {
    const { result, rerender } = renderHook(({ autoStart }) => useReviewStore(six, { autoStart }), {
      initialProps: { autoStart: false },
    });
    expect(result.current.state.review).toBeNull();
    rerender({ autoStart: true });
    expect(result.current.state.review?.kind).toBe("first");
  });

  it("finishing the first review sets the ending, which is not saved", () => {
    const { result } = renderHook(() => useReviewStore(six));
    const n = result.current.state.review!.ids.length;
    for (let i = 0; i < n; i++) act(() => result.current.dispatch({ type: "rate", rating: "worth-it" }));
    expect(result.current.state.ending).toBe("first");
    expect(result.current.state.firstReviewDone).toBe(true);
    expect(result.current.screen).toBe("dashboard");
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain("ending");
  });

  it("keeps working from memory when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    const { result } = renderHook(() => useReviewStore(six));
    expect(result.current.screen).toBe("review");
    act(() => result.current.dispatch({ type: "rate", rating: "not-worth-it" }));
    expect(Object.values(result.current.state.ratings)).toEqual(["not-worth-it"]);
  });
});
