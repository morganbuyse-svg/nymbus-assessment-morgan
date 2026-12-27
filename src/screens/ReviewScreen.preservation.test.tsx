import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducer } from "react";
import { describe, expect, it, vi } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Action, Purchase, ReviewState } from "../domain/types";
import { ReviewScreen } from "./ReviewScreen";
/**
 * Preservation (3.11): rating keys are ignored in inputs and dialogs, buttons rate on click and
 * keyboard activation, and arrow keys from the card or page body still rate.
 * **Validates: Requirements 3.11**
 */
const mk = (id: string, store: string, category: string, amount: number): Purchase => ({
  id, store, amount, date: "2026-12-21", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [mk("a", "Corner Espresso", "coffee", 4.5), mk("b", "Pizza Place", "dining", 23.1), mk("c", "Shoe Shop", "shopping", 80)];
const start: ReviewState = { ...initialState(), review: { ids: ["a", "b", "c"], kind: "first", cursor: 0 } };
function Harness({ spy }: { spy: (a: Action) => void }) {
  const [state, dispatch] = useReducer(createReviewReducer(purchases), start);
  return (
    <>
      <input data-testid="field" />
      <textarea data-testid="area" />
      <div role="dialog" aria-label="Sheet"><span data-testid="in-dialog" tabIndex={0}>inside</span></div>
      <ReviewScreen state={state} purchases={purchases} dispatch={(a) => { spy(a); dispatch(a); }} />
    </>
  );
}
const fire = (el: Element, key: string) =>
  act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const rated = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.filter(([a]) => a.type === "rate");
const KEYS = ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"];
describe("rating keys are ignored in inputs and dialogs", () => {
  it.each(KEYS)("%s in a text input does not rate", (key) => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    const field = screen.getByTestId("field");
    field.focus();
    fire(field, key);
    expect(rated(spy)).toEqual([]);
  });
  it("a key in a textarea does not rate", () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    fire(screen.getByTestId("area"), "ArrowRight");
    expect(rated(spy)).toEqual([]);
  });
  it.each(KEYS)("%s inside an open dialog does not rate", (key) => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    const inner = screen.getByTestId("in-dialog");
    inner.focus();
    fire(inner, key);
    expect(rated(spy)).toEqual([]);
  });
});
describe("rating by click and keyboard activation", () => {
  const buttons: [string, string][] = [
    ["Worth it", "worth-it"],
    ["Not worth it", "not-worth-it"],
    ["Leave out", "left-out"],
  ];
  it.each(buttons)("clicking %s rates", async (name, rating) => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name }));
    expect(rated(spy)).toEqual([[{ type: "rate", rating }]]);
  });
  it.each(buttons)("Enter on a focused %s button rates", async (name, rating) => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    screen.getByRole("button", { name }).focus();
    await userEvent.keyboard("{Enter}");
    expect(rated(spy)).toEqual([[{ type: "rate", rating }]]);
  });
  it("Space on a focused Worth it button rates", async () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    screen.getByRole("button", { name: "Worth it" }).focus();
    await userEvent.keyboard(" ");
    expect(rated(spy)).toEqual([[{ type: "rate", rating: "worth-it" }]]);
  });
});
describe("arrow keys from the card or page body still rate", () => {
  const map: [string, string][] = [
    ["ArrowRight", "worth-it"],
    ["ArrowLeft", "not-worth-it"],
    ["ArrowDown", "left-out"],
  ];
  it.each(map)("%s from the focused card rates", (key, rating) => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    const card = screen.getByRole("group");
    expect(card).toHaveFocus();
    fire(card, key);
    expect(rated(spy)).toEqual([[{ type: "rate", rating }]]);
  });
  it.each(map)("%s from the page body rates", (key, rating) => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    fire(document.body, key);
    expect(rated(spy)).toEqual([[{ type: "rate", rating }]]);
  });
});
