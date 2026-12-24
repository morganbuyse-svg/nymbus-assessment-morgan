import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "./Dashboard";

const mk = (id: string, amount: number, category = "dining"): Purchase => ({
  id, store: `Store ${id}`, amount, date: "2026-12-20", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});

function done(purchases: Purchase[], ratings: Rating[], extra: Partial<ReviewState> = {}): ReviewState {
  const ids = purchases.map((p) => p.id).slice(0, ratings.length);
  return {
    ...initialState(),
    firstReviewDone: true,
    ratings: Object.fromEntries(ids.map((id, i) => [id, ratings[i]])),
    review: { ids, kind: "first", cursor: ids.length, rated: ids },
    ...extra,
  };
}

function show(state: ReviewState, purchases: Purchase[]) {
  const dispatch = vi.fn<(a: Action) => void>();
  render(<Dashboard state={state} dispatch={dispatch} purchases={purchases} />);
  return dispatch;
}

const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("Dashboard", () => {
  it("with five ratings shows the rate, review button, total card, then category rows in order (10.1)", () => {
    const list = Array.from({ length: 7 }, (_, i) => mk(`p${i}`, 10 + i, i % 2 ? "coffee" : "dining"));
    show(done(list, ["worth-it", "worth-it", "not-worth-it", "worth-it", "not-worth-it"]), list);
    const rate = screen.getByText(/worth-it rate/);
    const button = screen.getByRole("button", { name: "Review 5 more" });
    const total = screen.getByText("you'd happily spend again");
    const rows = screen.getByRole("heading", { name: "Share you'd repeat" });
    expect(before(rate, button)).toBe(true);
    expect(before(button, total)).toBe(true);
    expect(before(total, rows)).toBe(true);
    expect(screen.queryByText(/more ratings? to see your rate/)).toBeNull();
  });

  it("before five ratings shows the count left and no percentage (10.5, 10.6)", () => {
    const list = Array.from({ length: 7 }, (_, i) => mk(`p${i}`, 10));
    show(done(list, ["worth-it", "not-worth-it", "worth-it"]), list);
    expect(screen.getByText("2 more ratings to see your rate")).toBeInTheDocument();
    expect(screen.queryByText(/worth-it rate/)).toBeNull();
    expect(screen.queryByRole("button", { name: /purchase details/i })).toBeNull();
    expect(screen.getByText("you'd happily spend again")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Share you'd repeat" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/%/);
  });

  it("shows the share rows with percentages at exactly five ratings (10.6)", () => {
    const list = Array.from({ length: 6 }, (_, i) => mk(`p${i}`, 10, i % 2 ? "coffee" : "dining"));
    show(done(list, ["worth-it", "not-worth-it", "worth-it", "worth-it", "not-worth-it"]), list);
    expect(screen.getByRole("heading", { name: "Share you'd repeat" })).toBeInTheDocument();
    expect(screen.getAllByText(/^\d+%$/).length).toBeGreaterThan(0);
  });

  it("shows the whole-dollar total with the happy words (10.7)", () => {
    const list = [mk("a", 10.4), mk("b", 20), mk("c", 5)];
    show(done(list, ["worth-it", "worth-it", "not-worth-it"]), list);
    expect(screen.getByText("$30")).toBeInTheDocument();
    expect(screen.getByText("you'd happily spend again")).toBeInTheDocument();
  });

  it("shows only the kind sentence when nothing was worth it (10.9)", () => {
    const list = [mk("a", 10), mk("b", 20)];
    show(done(list, ["not-worth-it", "not-worth-it"]), list);
    expect(screen.getByText("Nothing felt worth it this time, and that's useful to know.")).toBeInTheDocument();
    expect(screen.queryByText("you'd happily spend again")).toBeNull();
    expect(screen.queryByText(/\$\d/)).toBeNull();
  });

  it("shows the empty state with a disabled review button when nothing is reviewable", () => {
    const list = [{ ...mk("a", 5, "groceries") }];
    show(initialState(), list);
    expect(screen.getByRole("heading", { name: "There's nothing to review yet." })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review 5 more" })).toBeDisabled();
  });

  it("empty state adds the extra line, a Settings button and a Change my spending types button (11.10)", async () => {
    const onChange = vi.fn();
    const dispatch = vi.fn<(a: Action) => void>();
    render(<Dashboard state={initialState()} dispatch={dispatch} purchases={[mk("a", 5, "groceries")]} onChangeSpendingTypes={onChange} />);
    expect(screen.getByText("Your recent purchases don't match the spending types you picked.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Change my spending types" }));
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("shows the Settings button in the menu row when there is something to show (11.10)", () => {
    const list = [mk("a", 10), mk("b", 20)];
    show(done(list, ["worth-it", "not-worth-it"]), list);
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  });

  it("shows 'You're all caught up.' with a disabled button when everything is rated (13.4)", () => {
    const list = [mk("a", 10), mk("b", 20)];
    show(done(list, ["worth-it", "not-worth-it"]), list);
    expect(screen.getByText("You're all caught up.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review 5 more" })).toBeDisabled();
  });

  it("starts a later review from 'Review 5 more' with the next unrated purchases", async () => {
    const list = Array.from({ length: 4 }, (_, i) => mk(`p${i}`, 10 + i));
    const dispatch = show(done(list, ["worth-it"]), list);
    await userEvent.click(screen.getByRole("button", { name: "Review 5 more" }));
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "startReview", kind: "later" }));
  });
});
