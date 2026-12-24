import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducer } from "react";
import { describe, expect, it, vi } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import { NiceJobScreen } from "./NiceJobScreen";

const mk = (id: string, amount: number, category = "coffee"): Purchase => ({
  id, store: `Store ${id}`, amount, date: "2026-12-20", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});

function stateWith(purchases: Purchase[], ratings: Rating[]): ReviewState {
  const ids = purchases.map((p) => p.id);
  return {
    ...initialState(),
    ratings: Object.fromEntries(ids.map((id, i) => [id, ratings[i]])),
    review: { ids, kind: "first", cursor: ids.length, rated: ids },
    niceJobPending: true,
  };
}

function show(purchases: Purchase[], ratings: Rating[], dispatch = vi.fn<(a: Action) => void>()) {
  render(<NiceJobScreen state={stateWith(purchases, ratings)} dispatch={dispatch} purchases={purchases} />);
  return dispatch;
}

describe("NiceJobScreen", () => {
  it("shows the tag, plural badge, dollar heading and text (8.2, 8.3, 8.4, 8.7)", () => {
    const list = [mk("a", 10.4), mk("b", 20), mk("c", 5)];
    show(list, ["worth-it", "worth-it", "not-worth-it"]);
    expect(screen.getByText("3 of 3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("purchases worth it to you")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Nice job! $30 went to things you value.");
    expect(screen.getByText("See the rest on your dashboard.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See my dashboard" })).toBeInTheDocument();
  });

  it("uses the singular badge words for one worth-it purchase (8.3)", () => {
    show([mk("a", 12), mk("b", 5)], ["worth-it", "not-worth-it"]);
    expect(screen.getByText("purchase worth it to you")).toBeInTheDocument();
  });

  it("shows the reviewed badge and kind heading when nothing was worth it (8.5)", () => {
    show([mk("a", 12), mk("b", 5)], ["not-worth-it", "not-worth-it"]);
    expect(screen.getByText("purchases reviewed")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Nice job! You're getting clear on what's worth it to you.",
    );
  });

  it("shows '1 purchase reviewed' for a set of one (8.5)", () => {
    show([mk("a", 12)], ["not-worth-it"]);
    expect(screen.getByText("1 of 1")).toBeInTheDocument();
    expect(screen.getByText("purchase reviewed")).toBeInTheDocument();
  });

  it("counts every purchase when all were left out (8.6)", () => {
    const list = [mk("a", 1), mk("b", 2), mk("c", 3), mk("d", 4), mk("e", 5)];
    show(list, Array(5).fill("left-out"));
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("purchases reviewed")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("You're getting clear");
  });

  it("dispatches finishNiceJob from 'See my dashboard' (8.8)", async () => {
    const dispatch = show([mk("a", 12)], ["worth-it"]);
    await userEvent.click(screen.getByRole("button", { name: "See my dashboard" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "finishNiceJob" });
  });

  it("Back reopens the last purchase with its rating removed (8.9)", async () => {
    const list = [mk("a", 12), mk("b", 5)];
    function Harness() {
      const [state, dispatch] = useReducer(createReviewReducer(list), stateWith(list, ["worth-it", "not-worth-it"]));
      return state.niceJobPending ? (
        <NiceJobScreen state={state} dispatch={dispatch} purchases={list} />
      ) : (
        <p data-testid="out">{`${state.review?.cursor}|${state.ratings.b ?? "none"}|${state.ratings.a}`}</p>
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Back to last purchase" }));
    expect(screen.getByTestId("out")).toHaveTextContent("1|none|worth-it");
  });
});
