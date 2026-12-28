import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard, valuePieces } from "./Dashboard";

const mk = (id: string, amount: number, category = "dining", date = "2025-12-20"): Purchase => ({
  id, store: `Store ${id}`, amount, date, category,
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
function show(state: ReviewState, purchases: Purchase[], extra: { today?: string | null; values?: string[] } = {}) {
  const dispatch = vi.fn<(a: Action) => void>();
  const view = render(
    <Dashboard state={state} dispatch={dispatch} purchases={purchases} today="2025-12-27" values={[]} {...extra} />,
  );
  return { dispatch, ...view };
}
const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("Dashboard (Requirement 1)", () => {
  const list = [mk("a", 10), mk("b", 20, "coffee"), mk("c", 5), mk("d", 8), mk("e", 9, "rides")];
  const state = done(list, ["worth-it", "not-worth-it", "worth-it"]);
  it("lays the parts out in order, with a 44px Settings button in the menu row", () => {
    show(state, list, { values: ["good-food"] });
    const settings = screen.getByRole("button", { name: "Settings" });
    const parts = [
      settings,
      screen.getByRole("radiogroup", { name: "Color the graph by" }),
      screen.getByRole("group", { name: "Rated purchases by category" }),
      screen.getByText("Worth it", { selector: ".money-card__label" }),
      screen.getByRole("button", { name: /^Keep rating/ }),
      screen.getByText(/in December/).closest(".all-tx")!,
      screen.getByRole("heading", { name: "Your recent ratings" }),
      screen.getByRole("heading", { name: "Your values" }),
    ];
    for (let i = 1; i < parts.length; i++) expect(before(parts[i - 1], parts[i])).toBe(true);
  });
  it("has no gauge, 'ratings left' heading or share bar list", () => {
    const { container } = show(state, list);
    expect(container.querySelector(".gauge")).toBeNull();
    expect(screen.queryByText(/more ratings? to see your rate/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Share you'd repeat" })).toBeNull();
  });
  it("shows the rate from the first rating, and money in cents", () => {
    show(done(list, ["worth-it"]), list);
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getAllByText("$10.00").length).toBeGreaterThan(0);
    expect(screen.getByText("$0.00")).toBeInTheDocument();
  });
  it("counts the month of Today, not the browser's date", () => {
    show(state, [...list, mk("x", 3, "dining", "2026-01-02")]);
    expect(screen.getByText("5 in December")).toBeInTheDocument();
  });
  it("hides the Values section with no answers, and shows saved ones", () => {
    const first = show(state, list, { values: [] });
    expect(screen.queryByRole("heading", { name: "Your values" })).toBeNull();
    first.unmount();
    show(state, list, { values: ["good-food", "travel"] });
    const section = screen.getByRole("heading", { name: "Your values" }).closest("section")!;
    expect(within(section).getByText("Good food")).toBeInTheDocument();
    expect(within(section).getByText("Travel")).toBeInTheDocument();
    const buttons = within(section).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Update my values"]);
    expect(buttons[0]).toHaveAttribute("aria-disabled", "true");
  });
  it("keeps the view in screen state and clears the selection when the Switch changes", async () => {
    show(state, list);
    const ring = screen.getByRole("group", { name: "Rated purchases by category" });
    const piece = within(ring).getAllByRole("button")[0];
    await userEvent.click(piece);
    expect(piece).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("radio", { name: "Categories" }));
    expect(screen.getByRole("radio", { name: "Categories" })).toBeChecked();
    expect(within(ring).getAllByRole("button")[0]).toHaveAttribute("aria-pressed", "false");
    expect(ring).toHaveAttribute("data-state", "categories");
  });
  it("shows the Banner with the ready count and starts a later review", async () => {
    const { dispatch } = show(state, list);
    await userEvent.click(screen.getByRole("button", { name: "Keep rating, 2 purchases are ready" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "startReview", kind: "later", ids: ["d", "e"] });
  });
  it("lists at most four recent rows with a spoken label, and a row opens its details", async () => {
    const five = [mk("a", 38.75, "rides", "2025-12-19"), mk("b", 1, "dining", "2025-12-18"), mk("c", 2, "dining", "2025-12-17"), mk("d", 3, "dining", "2025-12-16"), mk("e", 4, "dining", "2025-12-15")];
    const { dispatch } = show(done(five, ["not-worth-it", "worth-it", "worth-it", "worth-it", "worth-it"]), five);
    const rows = within(screen.getByRole("list", { name: "Your recent ratings" })).getAllByRole("button");
    expect(rows).toHaveLength(4);
    await userEvent.click(screen.getByRole("button", { name: /^Store a, \$38\.75, Dec 19, Rides, not worth it/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: "select", id: "a" });
    const only = show(done([five[0]], ["not-worth-it"]), [five[0]]);
    expect(screen.getAllByRole("button", { name: "Store a, $38.75, Dec 19, Rides, not worth it. See details" }).length).toBeGreaterThan(0);
    only.unmount();
  });
  it("hides the Switch and Money cards with no ratings, and shows the empty line", () => {
    show(initialState(), list);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText("Worth it", { selector: ".money-card__label" })).toBeNull();
    expect(screen.getByText("Your ratings will show up here")).toBeInTheDocument();
  });
  it("marks the middle of the Ring as the ending's landing point", () => {
    const { container } = show(state, list);
    expect(container.querySelectorAll("[data-ending-target]")).toHaveLength(1);
  });
  it("falls back to the browser's date when Today is missing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00"));
    try {
      show(state, [...list, mk("x", 3, "dining", "2026-01-02")], { today: null });
      expect(screen.getByText("1 in January")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Dashboard pieces and the Banner (Requirements 4, 5, 6.6)", () => {
  const cats = ["dining", "coffee", "rides", "shopping", "groceries", "fitness", "books", "games", "pets"];
  const nine = cats.map((c, i) => mk(`p${i}`, 90 - i * 10, c));
  const rating = (i: number): Rating => (i % 2 === 0 ? "worth-it" : "not-worth-it");
  const nineState = done(nine, nine.map((_, i) => rating(i)));
  const ringButtons = () => within(screen.getByRole("group", { name: "Rated purchases by category" })).getAllByRole("button");

  it("taps and untaps a piece in the worth-it view and in the Categories view", async () => {
    show(nineState, nine);
    for (const view of ["worth-it", "categories"]) {
      if (view === "categories") await userEvent.click(screen.getByRole("radio", { name: "Categories" }));
      const piece = ringButtons()[0];
      await userEvent.click(piece);
      expect(ringButtons()[0]).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByText("Tap a category to learn more")).toBeNull();
      await userEvent.click(ringButtons()[0]);
      expect(ringButtons()[0]).toHaveAttribute("aria-pressed", "false");
    }
  });

  it("joins the smallest categories into one Everything else piece, and it can be picked", async () => {
    show(nineState, nine);
    expect(ringButtons()).toHaveLength(8);
    const last = screen.getByRole("button", { name: /^Everything else:/ });
    // pets $10 (worth it? index 8 is even: worth it) + games $20 (index 7: not worth it)
    expect(last).toHaveAttribute("aria-label", "Everything else: $30.00, 33% worth it");
    await userEvent.click(last);
    expect(last).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Everything else", { selector: ".ring__name" })).toBeInTheDocument();
  });

  it("raises the ready count after a rating is cleared", () => {
    const list = [mk("a", 10), mk("b", 20, "coffee"), mk("c", 5), mk("d", 8)];
    const rated = done(list, ["worth-it", "not-worth-it", "worth-it"]);
    const view = show(rated, list);
    expect(screen.getByRole("button", { name: "Keep rating, 1 purchase is ready" })).toBeInTheDocument();
    const { a: _cleared, ...rest } = rated.ratings;
    view.rerender(<Dashboard state={{ ...rated, ratings: rest }} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
    expect(screen.getByRole("button", { name: "Keep rating, 2 purchases are ready" })).toBeInTheDocument();
  });

  it("clears the selection when its piece is gone, and does not bring it back", async () => {
    const list = [mk("a", 10), mk("b", 20, "coffee")];
    const both = done(list, ["worth-it", "not-worth-it"]);
    const view = show(both, list);
    await userEvent.click(screen.getByRole("button", { name: /^Dining out:/ }));
    expect(screen.getByRole("button", { name: /^Dining out:/ })).toHaveAttribute("aria-pressed", "true");
    const gone = { ...both, ratings: { b: both.ratings.b } };
    view.rerender(<Dashboard state={gone} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
    expect(screen.queryByRole("button", { name: /^Dining out:/ })).toBeNull();
    view.rerender(<Dashboard state={both} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
    expect(screen.getByRole("button", { name: /^Dining out:/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("puts the fresh login card right after the menu row, before the Switch", () => {
    const { container } = show(nineState, nine, { freshLogin: { show: true, onLogin: vi.fn() } } as never);
    const card = screen.getByRole("button", { name: "Log in with Plaid" });
    const menu = screen.getByRole("button", { name: "Settings" });
    expect(before(menu, card)).toBe(true);
    expect(container.querySelector(".dashboard")!.children[2].contains(card)).toBe(true);
  });
});

describe("valuePieces", () => {
  it("returns the saved answers in the order of screen 2.2 and drops unknown ids", () => {
    expect(valuePieces(["travel", "nope", "good-food"]).map((v) => v.label)).toEqual(["Good food", "Travel"]);
    expect(valuePieces([])).toEqual([]);
  });
});
describe("Dashboard with no ratings (Requirement 10)", () => {
  const list = [
    mk("a", 10, "dining"), mk("b", 20, "coffee"), mk("c", 5, "rides"),
    mk("d", 8, "shopping"), mk("e", 9, "groceries"), mk("f", 7, "fitness"),
  ];
  it("shows the empty Ring with up to five gray icons and the two lines", () => {
    const { container } = show(initialState(), list, { values: ["good-food"] });
    expect(container.querySelector(".ring")).toHaveAttribute("data-state", "empty");
    expect(container.querySelectorAll(".ring__icon").length).toBeGreaterThan(0);
    expect(container.querySelectorAll(".ring__icon").length).toBeLessThanOrEqual(5);
    expect(container.querySelector('.ring__icons [stroke="var(--left-out-dot)"], .ring__icons [style*="left-out-dot"]')).not.toBeNull();
    expect(screen.getByText("No ratings yet")).toBeInTheDocument();
    expect(screen.getByText("Rate a purchase to see your worth-it rate")).toBeInTheDocument();
  });
  it("puts the 'Start rating' Banner right under the Ring, and keeps the card and Values", () => {
    const { container } = show(initialState(), list, { values: ["good-food"] });
    const banner = screen.getByRole("button", { name: /^Start rating/ });
    expect(container.querySelector(".ring")!.nextElementSibling).toBe(banner.closest(".banner") ?? banner);
    expect(screen.getByText("6 in December")).toBeInTheDocument();
    expect(screen.getByText("Your values")).toBeInTheDocument();
  });
  it("shows no Banner when nothing is ready", () => {
    show(initialState(), []);
    expect(screen.queryByRole("button", { name: /rating/ })).toBeNull();
  });
  it("brings the Switch and Money cards in with the first rating, and goes back when it is cleared or left out", () => {
    const rated = done(list, ["worth-it"]);
    const view = show(rated, list);
    expect(screen.getByRole("radiogroup")).toBeInTheDocument();
    expect(screen.getByText("Worth it", { selector: ".money-card__label" })).toBeInTheDocument();
    for (const next of [initialState(), done(list, ["left-out"])]) {
      view.rerender(<Dashboard state={next} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
      expect(screen.queryByRole("radiogroup")).toBeNull();
      expect(screen.queryByText("Worth it", { selector: ".money-card__label" })).toBeNull();
      expect(screen.getByText("No ratings yet")).toBeInTheDocument();
      expect(screen.getByText("Your ratings will show up here")).toBeInTheDocument();
      view.rerender(<Dashboard state={rated} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
      expect(screen.getByRole("radiogroup")).toBeInTheDocument();
    }
  });
});

describe("Dashboard hosts the fresh login card and endings (Requirements 14, 15)", () => {
  const list = [mk("a", 10), mk("b", 20, "coffee")];
  const state = done(list, ["worth-it", "not-worth-it"]);

  it("shows the card above the Switch, keeps the rest working, and calls onLogin", async () => {
    const onLogin = vi.fn();
    show(state, list, { freshLogin: { show: true, onLogin } } as never);
    const button = screen.getByRole("button", { name: "Log in with Plaid" });
    const group = screen.getByRole("radiogroup", { name: "Color the graph by" });
    expect(before(button, group)).toBe(true);
    await userEvent.click(screen.getByRole("radio", { name: "Categories" }));
    expect(screen.getByRole("radio", { name: "Categories" })).toBeChecked();
    await userEvent.click(button);
    expect(onLogin).toHaveBeenCalledOnce();
  });

  it("shows no card when the connection works", () => {
    show(state, list, { freshLogin: { show: false, onLogin: vi.fn() } } as never);
    expect(screen.queryByRole("button", { name: "Log in with Plaid" })).toBeNull();
  });

  it("has a focusable hidden heading", () => {
    show(state, list);
    const h = screen.getByRole("heading", { level: 1, name: "Your dashboard" });
    expect(h).toHaveAttribute("id", "dashboard-heading");
    expect(h).toHaveAttribute("tabindex", "-1");
  });

  it("scrolls to the top when an ending starts", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const view = render(<Dashboard state={state} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
    scroll.mockClear();
    view.rerender(<Dashboard state={{ ...state, ending: "first" }} dispatch={vi.fn()} purchases={list} today="2025-12-27" values={[]} />);
    expect(scroll).toHaveBeenCalledWith(0, 0);
    scroll.mockRestore();
  });
});
