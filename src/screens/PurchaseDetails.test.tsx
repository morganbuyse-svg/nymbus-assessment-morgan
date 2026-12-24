import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducer } from "react";
import { describe, expect, it } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "./Dashboard";

const mk = (id: string, store: string, amount: number, category: string): Purchase => ({
  id, store, amount, date: "2026-12-20", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
// Gauge order: worth it largest first (a, b, c, e), then not worth it (f, d).
const list = [
  mk("a", "Alpha Coats", 100, "shopping"),
  mk("b", "Bravo Cafe", 50, "coffee"),
  mk("c", "Charlie Ride", 30, "rides"),
  mk("d", "Delta Dinner", 20, "dining"),
  mk("e", "Echo Cafe", 10, "coffee"),
  mk("f", "Foxtrot Shoes", 40, "shopping"),
];
const rated: Rating[] = ["worth-it", "worth-it", "worth-it", "not-worth-it", "worth-it", "not-worth-it"];

function start(): ReviewState {
  const ids = list.map((p) => p.id);
  return {
    ...initialState(),
    firstReviewDone: true,
    ratings: Object.fromEntries(ids.map((id, i) => [id, rated[i]])),
    review: { ids, kind: "first", cursor: ids.length, rated: ids },
  };
}

const reducer = createReviewReducer(list);
function Harness() {
  const [state, dispatch] = useReducer(reducer, undefined, start);
  return <Dashboard state={state} dispatch={dispatch} purchases={list} />;
}

const toggle = () => screen.getByRole("button", { name: "Purchase details" });
const slider = () => screen.getByRole("slider");

describe("Purchase details", () => {
  it("is closed until opened, with aria-expanded false (12.1)", () => {
    render(<Harness />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Next purchase" })).toBeNull();
  });

  it("opens from the button and closes from it again (12.3, 12.8)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Alpha Coats")).toBeInTheDocument();
    expect(screen.getByText("$100.00 · worth it")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous purchase" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next purchase" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark not worth it" })).toBeInTheDocument();
    await user.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Next purchase" })).toBeNull();
  });

  it("closes on Escape (12.8)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(toggle());
    await user.keyboard("{Escape}");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("opens when the gauge is moved with an arrow key (12.2)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    slider().focus();
    await user.keyboard("{ArrowRight}");
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(slider()).toHaveAttribute("aria-valuetext", "Alpha Coats, $100.00, worth it");
  });

  it("moves to the neighboring piece with previous and next, wrapping at the ends (12.5)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "Next purchase" }));
    expect(screen.getByText("Bravo Cafe")).toBeInTheDocument();
    expect(slider()).toHaveAttribute("aria-valuetext", "Bravo Cafe, $50.00, worth it");
    await user.click(screen.getByRole("button", { name: "Previous purchase" }));
    expect(screen.getByText("Alpha Coats")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous purchase" }));
    expect(screen.getByText("Delta Dinner")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next purchase" }));
    expect(screen.getByText("Alpha Coats")).toBeInTheDocument();
  });

  it("changing a rating updates the rate, total, gauge order and category rows (12.7)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    // Worth it 190 of 250 rated = 76%.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("76% worth-it rate");
    expect(screen.getByText("$190")).toBeInTheDocument();
    const shopping = () => screen.getByText("Shopping").closest("li") as HTMLElement;
    expect(within(shopping()).getByText("71%")).toBeInTheDocument(); // 100 of 140

    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "Mark not worth it" }));

    // Worth it 90 of 250 = 36%.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("36% worth-it rate");
    expect(screen.getByText("$90")).toBeInTheDocument();
    expect(within(shopping()).getByText("0%")).toBeInTheDocument();
    // The sheet follows the new rating: the button flips and the text says not worth it.
    expect(screen.getByRole("button", { name: "Mark worth it" })).toBeInTheDocument();
    expect(screen.getByText("$100.00 · not worth it")).toBeInTheDocument();
    // The gauge re-sorts: Alpha is now the largest not worth it piece, after the three worth it ones.
    expect(slider().getAttribute("aria-valuenow")).toBe("4");
  });
});
