import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { useReducer } from "react";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyDrag, pullToward, shapeTransform } from "../domain/drag";
import { createReviewReducer } from "../domain/reducer";
import { initialState } from "../domain/storage";
import type { Action, Purchase, ReviewState } from "../domain/types";
import { EXIT_FALLBACK_MS, ReviewScreen } from "./ReviewScreen";

const mk = (id: string, store: string, category: string, amount: number, date: string): Purchase => ({
  id, store, amount, date, category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [
  mk("a", "Corner Espresso", "coffee", 4.5, "2026-12-21"),
  mk("b", "Pizza Place", "dining", 23.1, "2026-12-20"),
  mk("c", "Shoe Shop", "shopping", 80, "2026-12-19"),
  mk("d", "Ride Co", "rides", 12, "2026-12-18"),
  mk("e", "Movie House", "going-out", 15, "2026-12-17"),
];
const ids = purchases.map((p) => p.id);

/** A First review has the hint already seen unless a test wants it, so the spy sees only ratings. */
function startState(kind: "first" | "later" = "first", hintSeen = true, list: Purchase[] = purchases): ReviewState {
  return {
    ...initialState(),
    ...(hintSeen ? { hintSeen: true as const } : {}),
    review: { ids: list.map((p) => p.id), kind, cursor: 0 },
  };
}

function Harness({ start, spy, list = purchases }: { start: ReviewState; spy?: (a: Action) => void; list?: Purchase[] }) {
  const [state, dispatch] = useReducer(createReviewReducer(list), start);
  return (
    <ReviewScreen
      state={state}
      purchases={list}
      dispatch={(a) => {
        spy?.(a);
        dispatch(a);
      }}
    />
  );
}

const press = (key: string) => act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const css = readFileSync("src/styles/review.css", "utf8");
const tiles = () => screen.getByRole("button", { name: "Worth it" }).parentElement as HTMLElement;

function mockReducedMotion(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches, media: query, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}
afterEach(() => {
  // @ts-expect-error remove the mock so other tests see jsdom's default
  delete window.matchMedia;
  vi.useRealTimers();
});

describe("ReviewScreen: the parts, in order", () => {
  it("4.3: menu row with Back and the step bar, then the heading, then the hint line, then the card, tiles and pill", () => {
    const { container } = render(<Harness start={startState()} />);
    const order = [
      container.querySelector("[data-part='menu-row']"),
      screen.getByRole("heading", { level: 1, name: "Would you buy it again?" }),
      screen.getByText("Swipe the card, or use the buttons"),
      screen.getByRole("group"),
      screen.getByRole("button", { name: "Not worth it" }),
      screen.getByRole("button", { name: "Leave out" }),
    ] as Element[];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING, `part ${i}`).toBeTruthy();
    }
    const bar = screen.getByRole("img", { name: "Purchase 1 of 5" });
    expect(within(container.querySelector("[data-part='menu-row']") as HTMLElement).getByText("1 of 5")).toBeInTheDocument();
    expect(bar.querySelectorAll(".progress-bar__step")).toHaveLength(5);
  });

  it("6.1: the same parts, with the continuous bar, the Done pill and the month line", () => {
    const { container } = render(<Harness start={startState("later")} />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuetext", "0 of 5 reviewed");
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(screen.getByText("December · 1 of 5")).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByText("Swipe the card, or use the buttons")).toBeNull();
    expect(container.querySelector("[data-part='menu-row']")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Would you buy it again?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Not worth it" })).toBeInTheDocument();
  });

  it("shows the card contents with the account as ••42 only, and the tag is not a button", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    expect(within(card).getByText("Corner Espresso")).toBeInTheDocument();
    expect(within(card).getByText("$4.50")).toBeInTheDocument();
    expect(card).toHaveTextContent("Mon, Dec 21 · Card ••42");
    const tag = within(card).getByText("Coffee");
    expect(tag.closest("button")).toBeNull();
    expect(tag.querySelector("svg")).toBeNull();
  });

  it("has no Skip, no Undo, no step tag and no tab bar", () => {
    const { container } = render(<Harness start={startState()} />);
    expect(screen.queryByText(/skip/i)).toBeNull();
    expect(screen.queryByText(/undo/i)).toBeNull();
    expect(container.querySelector(".tag")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("shows the next card peeking behind, hidden from assistive tech", () => {
    const { container } = render(<Harness start={startState()} />);
    const next = container.querySelector(".review-card--next");
    expect(next).toHaveTextContent("Pizza Place");
    expect(next).toHaveAttribute("aria-hidden", "true");
  });

  it("puts Not worth it, Worth it, then the Leave out pill, and keeps 44px targets", () => {
    render(<Harness start={startState()} />);
    const names = screen.getAllByRole("button").map((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim());
    expect(names).toEqual(["Back to last week", "Not worth it", "Worth it", "Leave out"]);
    expect(css).toMatch(/\.review__pill-row\s*{[^}]*height:\s*44px/);
    const shared = readFileSync("src/styles/rating-buttons.css", "utf8");
    expect(shared).toMatch(/\.rate-btn\s*{[^}]*height:\s*92px/);
    expect(shared).toMatch(/\.leave-pill\s*{[^}]*min-height:\s*44px/);
  });
});

describe("Back and Done", () => {
  it("Back says where it goes: last week, the last purchase, or the dashboard", async () => {
    const first = render(<Harness start={startState("first")} />);
    expect(screen.getByRole("button", { name: "Back to last week" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    expect(screen.getByRole("button", { name: "Back to the last purchase" })).toBeInTheDocument();
    first.unmount();
    render(<Harness start={startState("later")} />);
    expect(screen.getByRole("button", { name: "Back to dashboard" })).toBeInTheDocument();
  });

  it("Back takes back the last rating and says so", async () => {
    render(<Harness start={startState()} />);
    press("ArrowRight");
    expect(screen.getByText("2 of 5", { selector: ".progress-bar__words" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to the last purchase" }));
    expect(screen.getByText("1 of 5", { selector: ".progress-bar__words" })).toBeInTheDocument();
    expect(screen.getByTestId("review-live-region")).toHaveTextContent("Corner Espresso, rating undone");
    expect(screen.getByRole("group")).toHaveFocus();
  });

  it("sends back on the first card, and done from a later review only", async () => {
    const spy = vi.fn();
    const later = render(<Harness start={startState("later")} spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(spy).toHaveBeenCalledWith({ type: "done" });
    later.unmount();
    const spy2 = vi.fn();
    render(<Harness start={startState("first")} spy={spy2} />);
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Back to last week" }));
    expect(spy2).toHaveBeenCalledWith({ type: "back" });
  });
});

describe("rating by key, tile and pill", () => {
  it("moves focus to the current card on open and after each rating", async () => {
    render(<Harness start={startState()} />);
    expect(screen.getByRole("group")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    expect(screen.getByRole("group")).toHaveAccessibleName(/^Pizza Place/);
    expect(screen.getByRole("group")).toHaveFocus();
  });

  it("accepts arrow keys on open with no click, and announces them", () => {
    render(<Harness start={startState()} />);
    const live = screen.getByTestId("review-live-region");
    expect(live).toHaveAttribute("aria-live", "polite");
    press("ArrowRight");
    expect(live).toHaveTextContent("Corner Espresso, worth it");
    press("ArrowLeft");
    expect(live).toHaveTextContent("Pizza Place, not worth it");
    press("ArrowDown");
    expect(live).toHaveTextContent("Shoe Shop, left out");
    expect(screen.getByRole("img", { name: "Purchase 4 of 5" })).toBeInTheDocument();
  });

  it("fills a step for each completed card, and half of the current one", () => {
    render(<Harness start={startState()} />);
    press("ArrowRight");
    press("ArrowRight");
    const fills = [...screen.getByRole("img", { name: "Purchase 3 of 5" }).querySelectorAll<HTMLElement>(".progress-bar__step-fill")];
    expect(fills.map((f) => f.style.transform)).toEqual(["scaleX(1)", "scaleX(1)", "scaleX(0.5)", "scaleX(0)", "scaleX(0)"]);
  });

  /**
   * Feature: reviews, Property 7: Every input gives the same rating
   * **Validates: Requirements 5.5, 5.6, 5.7, 5.17**
   */
  it("Property 7: a swipe, a tile or pill and an arrow key send the same action", async () => {
    const pairs = [
      ["ArrowRight", "Worth it", "worth-it", 150, 0],
      ["ArrowLeft", "Not worth it", "not-worth-it", -150, 0],
      ["ArrowDown", "Leave out", "left-out", 0, 150],
    ] as const;
    for (const [key, name, rating, dx, dy] of pairs) {
      const viaKey = vi.fn();
      render(<Harness start={startState()} spy={viaKey} />);
      press(key);
      cleanup();
      const viaButton = vi.fn();
      render(<Harness start={startState()} spy={viaButton} />);
      await userEvent.click(screen.getByRole("button", { name }));
      cleanup();
      const viaSwipe = vi.fn();
      render(<Harness start={startState()} spy={viaSwipe} />);
      drag(screen.getByRole("group"), dx, dy);
      cleanup();
      expect(viaKey.mock.calls).toEqual([[{ type: "rate", rating }]]);
      expect(viaButton.mock.calls).toEqual(viaKey.mock.calls);
      expect(viaSwipe.mock.calls).toEqual(viaKey.mock.calls);
    }
  });

  /**
   * Feature: reviews, Property 7: Every input gives the same rating
   * **Validates: Requirements 5.5, 5.6, 5.7, 5.17**
   */
  it("Property 7: any drag sends the rating classifyDrag names, or nothing", () => {
    fc.assert(
      fc.property(fc.integer({ min: -300, max: 300 }), fc.integer({ min: -300, max: 300 }), (dx, dy) => {
        const spy = vi.fn();
        render(<Harness start={startState()} spy={spy} />);
        drag(screen.getByRole("group"), dx, dy);
        const rating = classifyDrag(dx, dy);
        expect(spy.mock.calls).toEqual(rating ? [[{ type: "rate", rating }]] : []);
        cleanup();
      }),
      { numRuns: 100 },
    );
  });

  it("ignores other keys and held-down repeats", () => {
    const spy = vi.fn();
    render(<Harness start={startState()} spy={spy} />);
    press("ArrowUp");
    press("Enter");
    act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", repeat: true, bubbles: true })));
    expect(spy).not.toHaveBeenCalled();
  });
});

function drag(card: HTMLElement, dx: number, dy: number) {
  fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
  fireEvent.pointerMove(card, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
  fireEvent.pointerUp(card, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
}

describe("dragging the card", () => {
  it("springs back on a short drag and a tiny movement does nothing", () => {
    const spy = vi.fn();
    render(<Harness start={startState()} spy={spy} />);
    const card = screen.getByRole("group");
    drag(card, 40, 0);
    drag(card, 3, 2);
    expect(spy).not.toHaveBeenCalled();
    expect(card.style.transform).toBe("");
  });

  it("turns the card grey as it goes down: partly at 40px, fully at 70px", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    expect(screen.queryByTestId("review-grey")).toBeNull();
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 140 });
    expect(Number(screen.getByTestId("review-grey").style.opacity)).toBeCloseTo(40 / 70, 5);
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 170 });
    expect(screen.getByTestId("review-grey").style.opacity).toBe("1");
  });

  it("fades the tiles and the pill and opens the cuts over the first 70px down, before the card is let go", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    const controls = screen.getByRole("button", { name: "Leave out" }).closest(".review__controls") as HTMLElement;
    expect(screen.queryByTestId("review-shredder")).toBeNull();
    expect(controls.style.opacity).toBe("");
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 135 });
    expect(Number(controls.style.opacity)).toBeCloseTo(0.5, 5);
    expect(Number(within(screen.getByTestId("review-shredder")).getByTestId("review-slits").style.getPropertyValue("--open"))).toBeCloseTo(0.5, 5);
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 170 });
    expect(controls.style.opacity).toBe("0");
    expect(within(screen.getByTestId("review-shredder")).getByTestId("review-slits").style.getPropertyValue("--open")).toBe("1");
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 130 });
    fireEvent.pointerUp(card, { pointerId: 1, clientX: 100, clientY: 130 });
    expect(controls.style.opacity).toBe("");
    expect(screen.queryByTestId("review-shredder")).toBeNull();
  });
  it("sideways drags leave the tiles and the cuts alone", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 180, clientY: 120 });
    expect(screen.queryByTestId("review-shredder")).toBeNull();
    expect(screen.getByRole("button", { name: "Leave out" }).closest<HTMLElement>(".review__controls")!.style.opacity).toBe("");
  });
  it("the card tilts one degree for every 18px, and the shape follows shapeTransform", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 196, clientY: 100 });
    expect(card.style.transform).toBe("translate(96px, 0px) rotate(5.3deg)");
    const shape = card.querySelector<HTMLElement>(".review-card-view__shape");
    expect(shape?.style.transform).toBe(shapeTransform(96, 0));
  });

  it("each tile grows with the drag toward it, and goes back to normal when the card is let go", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    const worth = screen.getByRole("button", { name: "Worth it" });
    const not = screen.getByRole("button", { name: "Not worth it" });
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 140, clientY: 100 });
    expect(worth.style.getPropertyValue("--pull")).toBe(String(pullToward(40, 0).worthIt));
    expect(worth.style.getPropertyValue("--pull")).toBe("0.5");
    expect(not.style.getPropertyValue("--pull")).toBe("");
    fireEvent.pointerUp(card, { pointerId: 1, clientX: 140, clientY: 100 });
    expect(worth.style.getPropertyValue("--pull")).toBe("");
  });

  it("marks the pill as pulled while the card is dragged down", () => {
    render(<Harness start={startState()} />);
    const card = screen.getByRole("group");
    fireEvent.pointerDown(card, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 100, clientY: 150 });
    expect(screen.getByRole("button", { name: "Leave out" })).toHaveClass("leave-pill--dragged");
  });
});

describe("leaving", () => {
  it("shows a leaving copy that exits toward the choice, then removes it on animationend", () => {
    render(<Harness start={startState()} />);
    fireEvent.click(screen.getByRole("button", { name: "Worth it" }));
    const leaving = screen.getByTestId("review-leaving");
    const card = leaving.querySelector(".review-card--exiting");
    expect(card).not.toBeNull();
    expect(leaving).toHaveAttribute("aria-hidden", "true");
    fireEvent(card as Element, new Event("webkitAnimationEnd", { bubbles: true }));
    expect(screen.queryByTestId("review-leaving")).toBeNull();
  });

  it("a rated card takes 0.55s to leave, solid for the first half, with its label showing, and the fallback timer is longer", () => {
    vi.useFakeTimers();
    render(<Harness start={startState()} />);
    fireEvent.click(screen.getByRole("button", { name: "Worth it" }));
    const leaving = screen.getByTestId("review-leaving");
    expect(leaving.querySelector(".swipe-label--worth-it")).toHaveStyle({ opacity: "1" });
    const reviewCss = readFileSync("src/styles/review.css", "utf8");
    expect(reviewCss).toMatch(/\.review-card--exiting \{[^}]*animation: review-card-exit var\(--time-rate-exit\) var\(--ease-rate-exit\) both/);
    expect(reviewCss).toMatch(/@keyframes review-card-exit \{\s*50% \{\s*opacity: 1;\s*\}\s*to \{[^}]*opacity: 0/);
    const tokens = readFileSync("design-reference/tokens.css", "utf8");
    expect(tokens).toMatch(/--time-rate-exit: 0\.55s/);
    expect(tokens).toMatch(/--time-exit: 0\.3s/);
    expect(tokens).toMatch(/--ease-rate-exit: cubic-bezier\(0\.5, 0, 0\.7, 1\)/);
    expect(tokens).toMatch(/--ease-exit: cubic-bezier\(0\.3, 0\.7, 0\.3, 1\)/);
    // ease-exit stays for the spring back.
    expect(reviewCss).toMatch(/transition: transform var\(--time-exit\) var\(--ease-exit\)/);
    expect(EXIT_FALLBACK_MS).toBeGreaterThan(550);
    act(() => {
      vi.advanceTimersByTime(EXIT_FALLBACK_MS - 1);
    });
    expect(screen.queryByTestId("review-leaving")).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(screen.queryByTestId("review-leaving")).toBeNull();
    vi.useRealTimers();
  });

  it("feeds a left-out card through the slits, with no mask, as a grey card with 14 clippings, and removes both on the fallback timer", () => {
    vi.useFakeTimers();
    render(<Harness start={startState()} />);
    fireEvent.click(screen.getByRole("button", { name: "Leave out" }));
    const leaving = screen.getByTestId("review-leaving");
    expect(leaving.querySelector(".review-card--shredding")).not.toBeNull();
    expect(leaving.querySelector(".shred-mask, .review-leaving__mask")).toBeNull();
    expect(leaving.querySelectorAll(".review-leaving__slits path")).toHaveLength(10);
    expect(within(leaving).getByTestId("review-slits").style.getPropertyValue("--open")).toBe("1");
    expect(leaving.querySelector(".review-leaving__ground")).not.toBeNull();
    expect(within(leaving).getByTestId("review-grey").style.opacity).toBe("1");
    expect(screen.getByTestId("review-clippings").children).toHaveLength(14);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByTestId("review-leaving")).toBeNull();
    expect(screen.queryByTestId("review-clippings")).toBeNull();
  });

  it("under reduced motion the next card replaces it at once: no leaving copy, clippings, pop-in, hint or grey", () => {
    mockReducedMotion(true);
    const { container } = render(<Harness start={startState("first", false)} />);
    expect(container.querySelector(".review--hint")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Leave out" }));
    expect(screen.queryByTestId("review-leaving")).toBeNull();
    expect(screen.queryByTestId("review-clippings")).toBeNull();
    expect(document.querySelector(".review-card__shape-motion.motion-once")).toBeNull();
    expect(screen.getByRole("group")).toHaveAccessibleName(/^Pizza Place/);
  });
});

describe("the swipe hint", () => {
  it("plays on the first card of the First review, and stops at the first key, once for good", () => {
    const spy = vi.fn();
    const { container } = render(<Harness start={startState("first", false)} spy={spy} />);
    expect(container.querySelector(".review--hint")).not.toBeNull();
    press("ArrowRight");
    expect(spy.mock.calls.map(([a]) => a.type)).toContain("hintSeen");
    expect(container.querySelector(".review--hint")).toBeNull();
    expect(spy.mock.calls.filter(([a]) => a.type === "hintSeen")).toHaveLength(1);
  });

  it("stops at the first touch", () => {
    const spy = vi.fn();
    const { container } = render(<Harness start={startState("first", false)} spy={spy} />);
    fireEvent.pointerDown(screen.getByRole("group"), { pointerId: 1, clientX: 1, clientY: 1, button: 0 });
    expect(container.querySelector(".review--hint")).toBeNull();
    expect(spy).toHaveBeenCalledWith({ type: "hintSeen" });
  });

  it("is marked seen when it plays to the end", () => {
    vi.useFakeTimers();
    const spy = vi.fn();
    const { container } = render(<Harness start={startState("first", false)} spy={spy} />);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(spy).toHaveBeenCalledWith({ type: "hintSeen" });
    expect(container.querySelector(".review--hint")).toBeNull();
  });

  it("never plays in a Later review, once seen, or after a rating", () => {
    const later = render(<Harness start={startState("later", false)} />);
    expect(later.container.querySelector(".review--hint")).toBeNull();
    later.unmount();
    const seen = render(<Harness start={startState("first", true)} />);
    expect(seen.container.querySelector(".review--hint")).toBeNull();
    seen.unmount();
    const rated = render(
      <Harness start={{ ...startState("first", false), review: { ids, kind: "first", cursor: 1, rated: ["a"] }, ratings: { a: "worth-it" } }} />,
    );
    expect(rated.container.querySelector(".review--hint")).toBeNull();
  });
});

describe("a Later review across a month", () => {
  const list = [
    mk("a", "Corner Espresso", "coffee", 4.5, "2026-12-02"),
    mk("b", "Pizza Place", "dining", 23.1, "2026-11-30"),
    mk("c", "Shoe Shop", "shopping", 80, "2026-11-12"),
  ];
  it("changes the month in the line with no extra screen, and the bar follows", () => {
    render(<Harness start={startState("later", true, list)} list={list} />);
    expect(screen.getByText("December · 1 of 3")).toBeInTheDocument();
    press("ArrowRight");
    expect(screen.getByText("November · 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "1 of 3 reviewed");
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });
});
