import { act, render } from "@testing-library/react";
import axe from "axe-core";
import { useReducer } from "react";
import { describe, expect, it, vi } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "../screens/Dashboard";
import { LoadState } from "../screens/LoadState";
import { NiceJobScreen } from "../screens/NiceJobScreen";
import { ReviewScreen } from "../screens/ReviewScreen";

const CATS = ["dining", "coffee", "shopping", "rides", "going-out", "health"];
const mk = (i: number): Purchase => ({
  id: `p${i}`, store: `Store ${i}`, amount: 10 + i, date: "2026-12-20", category: CATS[i % CATS.length],
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = Array.from({ length: 8 }, (_, i) => mk(i));

function rated(n: number, extra: Partial<ReviewState> = {}): ReviewState {
  const ids = purchases.slice(0, n).map((p) => p.id);
  const ratings: Rating[] = ids.map((_, i) => (i % 2 ? "not-worth-it" : "worth-it"));
  return {
    ...initialState(),
    firstReviewDone: true,
    ratings: Object.fromEntries(ids.map((id, i) => [id, ratings[i]])),
    review: { ids, kind: "first", cursor: ids.length, rated: ids },
    ...extra,
  };
}

async function violations(container: HTMLElement) {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

function ReviewHarness() {
  const ids = purchases.slice(0, 5).map((p) => p.id);
  const [state, dispatch] = useReducer(createReviewReducer(purchases), {
    ...initialState(),
    review: { ids, kind: "first", cursor: 0 },
  });
  return <ReviewScreen state={state} purchases={purchases} dispatch={dispatch} />;
}

describe("automated accessibility scan (14.2, 14.4)", () => {
  it("LoadState loading and failed", async () => {
    const a = render(<LoadState status="loading" onRetry={() => {}} />);
    expect(await violations(a.container)).toEqual([]);
    a.unmount();
    const b = render(<LoadState status="failed" onRetry={() => {}} />);
    expect(await violations(b.container)).toEqual([]);
  });

  it("ReviewScreen", async () => {
    const { container } = render(<ReviewHarness />);
    await act(async () => {});
    expect(await violations(container)).toEqual([]);
  });

  it("NiceJobScreen", async () => {
    const state = { ...rated(5), niceJobPending: true };
    const { container } = render(<NiceJobScreen state={state} dispatch={vi.fn()} purchases={purchases} />);
    expect(await violations(container)).toEqual([]);
  });

  it.each([
    ["empty", initialState(), []],
    ["before five ratings", rated(3), purchases],
    ["with the gauge", rated(6), purchases],
    ["with details open", rated(6, { selectedId: "p0" }), purchases],
  ] as const)("Dashboard %s", async (_name, state, list) => {
    const { container } = render(<Dashboard state={state} dispatch={vi.fn()} purchases={[...list]} />);
    expect(await violations(container)).toEqual([]);
  });
});
