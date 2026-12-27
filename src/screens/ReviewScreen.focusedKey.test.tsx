import { act, render } from "@testing-library/react";
import { useReducer } from "react";
import { describe, expect, it, vi } from "vitest";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Action, Purchase, ReviewState } from "../domain/types";
import { ReviewScreen } from "./ReviewScreen";
/** B8 exploration: arrow keys from an unrelated focused button must not rate. */
const mk = (id: string, store: string, category: string, amount: number): Purchase => ({
  id, store, amount, date: "2026-12-21", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [mk("a", "Corner Espresso", "coffee", 4.5), mk("b", "Pizza Place", "dining", 23.1)];
const start: ReviewState = { ...initialState(), review: { ids: ["a", "b"], kind: "later", cursor: 0 } };
function Harness({ spy }: { spy: (a: Action) => void }) {
  const [state, dispatch] = useReducer(createReviewReducer(purchases), start);
  return (
    <>
      <button type="button" data-testid="unrelated">Unrelated</button>
      <ReviewScreen state={state} purchases={purchases} dispatch={(a) => { spy(a); dispatch(a); }} />
    </>
  );
}
const fire = (el: Element, key: string) =>
  act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
describe("B8: arrow keys and focus", () => {
  it("ArrowRight from a focused unrelated button does not rate", () => {
    const spy = vi.fn();
    const { getByTestId } = render(<Harness spy={spy} />);
    const btn = getByTestId("unrelated");
    btn.focus();
    fire(btn, "ArrowRight");
    expect(spy.mock.calls.filter(([a]) => a.type === "rate")).toEqual([]);
  });
  it("ArrowLeft from the Back button does not rate", () => {
    const spy = vi.fn();
    const { getByRole } = render(<Harness spy={spy} />);
    const back = getByRole("button", { name: "Back to dashboard" });
    back.focus();
    fire(back, "ArrowLeft");
    expect(spy.mock.calls.filter(([a]) => a.type === "rate")).toEqual([]);
  });
});
