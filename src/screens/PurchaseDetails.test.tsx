import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducer } from "react";
import { describe, expect, it } from "vitest";
import { reviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "./Dashboard";
const mk = (id: string, amount: number, category = "dining", date = "2025-12-19"): Purchase => ({
  id, store: `Store ${id}`, amount, date, category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const list = [mk("a", 10), mk("b", 20, "coffee"), mk("c", 5, "rides")];
function start(ratings: Record<string, Rating>, extra: Partial<ReviewState> = {}): ReviewState {
  return { ...initialState(), firstReviewDone: true, ratings, ratingOrder: Object.keys(ratings), ...extra };
}
function Harness({ initial, purchases = list }: { initial: ReviewState; purchases?: Purchase[] }) {
  const [state, dispatch] = useReducer(reviewReducer, initial);
  return <Dashboard state={state} dispatch={dispatch} purchases={purchases} today="2025-12-27" values={[]} />;
}
const open = async (name: RegExp) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name }));
  return { user, dlg: screen.getByRole("dialog", { name: "Purchase details" }) };
};
describe("PurchaseDetails (screen 5.4)", () => {
  it("shows the chosen tile, the detail rows with only the last two card digits, and no category control", async () => {
    render(<Harness initial={start({ a: "worth-it", b: "not-worth-it" })} />);
    const { dlg } = await open(/^Store a,/);
    expect(within(dlg).getByRole("button", { name: "Worth it" })).toHaveAttribute("aria-pressed", "true");
    expect(within(dlg).getByRole("button", { name: "Not worth it" })).toHaveAttribute("aria-pressed", "false");
    expect(within(dlg).getByText("Fri, Dec 19")).toBeInTheDocument();
    expect(within(dlg).getByText("••42")).toBeInTheDocument();
    expect(within(dlg).getByText("Cleared")).toBeInTheDocument();
    expect(within(dlg).queryByRole("combobox")).toBeNull();
    expect(dlg).toHaveClass("motion-once");
  });
  it("changes, clears and re-rates, announcing each change and staying open", async () => {
    render(<Harness initial={start({ a: "worth-it", b: "not-worth-it" })} />);
    const { user, dlg } = await open(/^Store a,/);
    const live = within(dlg).getByRole("status");
    await user.click(within(dlg).getByRole("button", { name: "Not worth it" }));
    expect(within(dlg).getByRole("button", { name: "Not worth it" })).toHaveAttribute("aria-pressed", "true");
    expect(live).toHaveTextContent("Changed to not worth it");
    await user.click(within(dlg).getByRole("button", { name: "Not worth it" }));
    expect(live).toHaveTextContent(/cleared/i);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    for (const n of ["Worth it", "Not worth it"]) {
      expect(within(dlg).getByRole("button", { name: n })).toHaveAttribute("aria-pressed", "false");
    }
    await user.click(within(dlg).getByRole("button", { name: "Worth it" }));
    expect(within(dlg).getByRole("button", { name: "Worth it" })).toHaveAttribute("aria-pressed", "true");
  });
  it("Leave out sets Left out, stays open, and a tile tap rates again", async () => {
    render(<Harness initial={start({ a: "worth-it", b: "not-worth-it" })} />);
    const { user, dlg } = await open(/^Store a,/);
    await user.click(within(dlg).getByRole("button", { name: "Leave out" }));
    expect(within(dlg).getByRole("status")).toHaveTextContent(/left out/i);
    expect(within(dlg).getByRole("button", { name: "Leave out" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(dlg).getByRole("button", { name: "Not worth it" }));
    expect(within(dlg).getByRole("button", { name: "Not worth it" })).toHaveAttribute("aria-pressed", "true");
    expect(within(dlg).getByRole("button", { name: "Leave out" })).toHaveAttribute("aria-pressed", "false");
  });
  it("Back restores scroll and focuses the same row; the changed rating is already on the page", async () => {
    render(<Harness initial={start({ a: "worth-it", b: "not-worth-it" })} />);
    const scrolled: number[] = [];
    window.scrollTo = ((_x: number, y: number) => void scrolled.push(y)) as unknown as typeof window.scrollTo;
    Object.defineProperty(window, "scrollY", { value: 321, configurable: true });
    const { user, dlg } = await open(/^Store b,/);
    await user.click(within(dlg).getByRole("button", { name: "Worth it" }));
    await user.click(within(dlg).getByRole("button", { name: "Back to dashboard" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(scrolled).toContain(321);
    const row = screen.getByRole("button", { name: /^Store b,.*worth it/ });
    expect(row.getAttribute("aria-label")).toMatch(/, worth it\. See details$/);
    expect(row).toHaveFocus();
  });
  it("a cleared purchase leaves the list; Back then focuses the first row", async () => {
    render(<Harness initial={start({ a: "worth-it", b: "not-worth-it" })} />);
    const { user, dlg } = await open(/^Store b,/);
    await user.click(within(dlg).getByRole("button", { name: "Not worth it" }));
    await user.click(within(dlg).getByRole("button", { name: "Back to dashboard" }));
    expect(screen.queryByRole("button", { name: /^Store b,/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Store a,/ })).toHaveFocus();
  });
  it("closes when the purchase no longer exists", () => {
    const view = render(<Harness initial={start({ a: "worth-it" }, { selectedId: "a" })} purchases={list} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    view.unmount();
    render(<Harness initial={start({ a: "worth-it" }, { selectedId: "gone" })} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

// Task 5.2: the whole Dashboard, with the real reducer, reacts to changes made on 5.4.
describe("PurchaseDetails changes reach the Dashboard (Requirements 6.6, 6.7, 8.3 to 8.8, 9.1)", () => {
  const figures = (c: HTMLElement) => ({
    middle: c.querySelector(".ring__middle")?.textContent ?? "",
    cards: [...c.querySelectorAll(".money-card")].map((m) => m.textContent ?? ""),
    banner: screen.queryByRole("button", { name: /^(Keep|Start) rating/ })?.getAttribute("aria-label") ?? null,
    rows: screen.queryAllByRole("button", { name: /^Store .*See details$/ }).length,
  });
  const seed = () => start({ a: "worth-it", b: "not-worth-it" });

  it("a change updates the Ring, Money cards, rate, Banner and list once Back is pressed", async () => {
    const { container } = render(<Harness initial={seed()} />);
    const first = figures(container);
    expect(first.middle).toContain("33%");
    expect(first.banner).toBe("Keep rating, 1 purchase is ready");
    const { user, dlg } = await open(/^Store b,/);
    await user.click(within(dlg).getByRole("button", { name: "Worth it" }));
    await user.click(within(dlg).getByRole("button", { name: "Back to dashboard" }));
    const next = figures(container);
    expect(next.middle).toContain("100%");
    expect(next.cards).not.toEqual(first.cards);
    expect(next.cards.join(" ")).toContain("$30.00");
    expect(next.rows).toBe(2);
    expect(screen.getByRole("button", { name: /^Store b,.*, worth it\. See details$/ })).toHaveFocus();
  });

  it("clearing raises the Banner count and drops the row; a tile tap brings the row back", async () => {
    const { container } = render(<Harness initial={seed()} />);
    const { user, dlg } = await open(/^Store b,/);
    await user.click(within(dlg).getByRole("button", { name: "Not worth it" }));
    await user.click(within(dlg).getByRole("button", { name: "Back to dashboard" }));
    expect(figures(container).banner).toBe("Keep rating, 2 purchases are ready");
    expect(screen.queryByRole("button", { name: /^Store b,/ })).toBeNull();
    expect(figures(container).middle).toContain("100%");
    // Rate b again from the Banner's list? It is not listed, so reopen it through a still-listed row instead.
    await user.click(screen.getByRole("button", { name: /^Store a,/ }));
    const again = screen.getByRole("dialog", { name: "Purchase details" });
    await user.click(within(again).getByRole("button", { name: "Not worth it" }));
    await user.click(within(again).getByRole("button", { name: "Back to dashboard" }));
    expect(screen.getByRole("button", { name: /^Store a,.*not worth it\. See details$/ })).toBeInTheDocument();
    expect(figures(container).banner).toBe("Keep rating, 2 purchases are ready");
  });

  it("a tile tap after a clear puts the row back in the list", async () => {
    const { container } = render(<Harness initial={seed()} />);
    const { user, dlg } = await open(/^Store b,/);
    await user.click(within(dlg).getByRole("button", { name: "Not worth it" })); // clear
    await user.click(within(dlg).getByRole("button", { name: "Worth it" })); // rate again
    await user.click(within(dlg).getByRole("button", { name: "Back to dashboard" }));
    expect(screen.getByRole("button", { name: /^Store b,.*, worth it\. See details$/ })).toHaveFocus();
    expect(figures(container).banner).toBe("Keep rating, 1 purchase is ready");
  });

  it("Leave out counts nowhere: not in the totals, the list or the ready count", async () => {
    const { container } = render(<Harness initial={seed()} />);
    const { user, dlg } = await open(/^Store b,/);
    await user.click(within(dlg).getByRole("button", { name: "Leave out" }));
    await user.click(within(dlg).getByRole("button", { name: "Back to dashboard" }));
    const f = figures(container);
    expect(f.middle).toContain("100%");
    expect(f.cards.join(" ")).toContain("$10.00");
    expect(f.cards.join(" ")).not.toContain("$20.00");
    expect(screen.queryByRole("button", { name: /^Store b,/ })).toBeNull();
    expect(f.banner).toBe("Keep rating, 1 purchase is ready");
  });
});
