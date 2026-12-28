import { act, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Purchase, Rating, ReviewKind, ReviewState } from "../domain/types";
import { ReviewEnding } from "./ReviewEnding";
import { TIME_FALLBACK_MS } from "./review/useEndingTimeline";

const make = (i: number, category: string, amount: number): Purchase => ({
  id: `p${i}`,
  store: `Store ${i}`,
  amount,
  date: "2026-12-01",
  category,
  isRefund: false,
  needsCategory: false,
  pending: false,
  account: "••42",
});

/** Ten purchases. Six rated Worth it (dining, coffee, shopping), two not, two left out. Total worth it: $278.39. */
const purchases: Purchase[] = [
  make(0, "dining", 100.1),
  make(1, "dining", 50),
  make(2, "coffee", 40.29),
  make(3, "shopping", 30),
  make(4, "shopping", 28),
  make(5, "coffee", 30),
  make(6, "dining", 12),
  make(7, "dining", 13),
  make(8, "rides", 9),
  make(9, "rides", 8),
];
const ratingsFor = (worth: number): Record<string, Rating> =>
  Object.fromEntries(
    purchases.map((p, i): [string, Rating] => [p.id, i < worth ? "worth-it" : i < 8 ? "not-worth-it" : "left-out"]),
  );

function stateFor(kind: ReviewKind, worth: number, n = 10): ReviewState {
  const ids = purchases.slice(0, n).map((p) => p.id);
  return {
    firstReviewDone: kind === "first",
    ratings: ratingsFor(worth),
    review: { ids, kind, cursor: n, rated: ids },
    ending: kind,
    selectedId: null,
  };
}

const live = () => document.querySelector(".ending__live")!.textContent;
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  window.history.pushState({}, "", "/");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  document.querySelector("[data-ending-announcer]")?.remove();
});

describe("ReviewEnding, First review (4.6)", () => {
  it("shows Nice job, the badge words, three worth-it shapes, 26 confetti and only Skip", () => {
    const dispatch = vi.fn();
    const { container } = render(
      <ReviewEnding state={stateFor("first", 3, 5)} dispatch={dispatch} purchases={purchases} />,
    );
    expect(screen.getByRole("heading", { name: "Nice job!", hidden: true })).toBeInTheDocument();
    expect(live()).toBe("Nice job. 3 of 5 were worth it");
    expect(container.querySelectorAll(".ending__shape")).toHaveLength(2);
    expect(container.querySelectorAll(".ending__piece")).toHaveLength(26);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(container.querySelector(".ending__art")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector('[data-part="picture-full"]')).toBeInTheDocument();
  });

  it("says 1 of 5 was worth it, and counts purchases reviewed when nothing was worth it", () => {
    const { unmount } = render(<ReviewEnding state={stateFor("first", 1, 5)} dispatch={vi.fn()} purchases={purchases} />);
    expect(live()).toBe("Nice job. 1 of 5 was worth it");
    unmount();
    render(<ReviewEnding state={stateFor("first", 0, 5)} dispatch={vi.fn()} purchases={purchases} />);
    expect(live()).toBe("Nice job. 5 purchases reviewed");
  });

  it("ends after time-finish and the circle closing, and Skip ends it straight away", () => {
    const dispatch = vi.fn();
    const { unmount } = render(<ReviewEnding state={stateFor("first", 3, 5)} dispatch={dispatch} purchases={purchases} />);
    tick(TIME_FALLBACK_MS["--time-finish"] - 1);
    expect(dispatch).not.toHaveBeenCalled();
    tick(1);
    expect(document.querySelector(".ending")).toHaveClass("ending--leaving");
    tick(600);
    expect(dispatch).toHaveBeenCalledWith({ type: "endEnding" });
    unmount();
    const again = vi.fn();
    render(<ReviewEnding state={stateFor("first", 3, 5)} dispatch={again} purchases={purchases} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(again).toHaveBeenCalledWith({ type: "endEnding" });
  });

  it("measures the ring middle when it starts to leave and sets --ring-middle", () => {
    const target = document.createElement("div");
    target.setAttribute("data-ending-target", "");
    document.body.appendChild(target);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const r = this.hasAttribute("data-ending-target") ? { top: 200, height: 100 } : { top: 0, height: 0 };
      return { ...r, bottom: r.top + r.height, left: 0, right: 0, width: 0, x: 0, y: r.top, toJSON: () => ({}) } as DOMRect;
    });
    render(<ReviewEnding state={stateFor("first", 3, 5)} dispatch={vi.fn()} purchases={purchases} />);
    tick(TIME_FALLBACK_MS["--time-finish"]);
    expect((document.querySelector(".ending") as HTMLElement).style.getPropertyValue("--ring-middle")).toBe("250px");
    target.remove();
  });
});

describe("ReviewEnding, Later review (6.4 to 6.6)", () => {
  it("plays 6.4, 6.5, 6.6 with the token stay times, then moves into the dashboard and ends", () => {
    const dispatch = vi.fn();
    render(<ReviewEnding state={stateFor("later", 6)} dispatch={dispatch} purchases={purchases} />);
    expect(live()).toBe("10 purchases reviewed");
    expect(screen.queryByRole("heading", { hidden: true })).toBeNull();
    tick(TIME_FALLBACK_MS["--time-finish-count"]);
    expect(document.querySelector(".ending__swell")).toHaveClass("ending__swell--out");
    tick(200);
    expect(live()).toBe("Nice job. 6 were worth it");
    tick(TIME_FALLBACK_MS["--time-finish-worth"]);
    tick(200);
    expect(live()).toBe("Nice job. $278.39 was well spent");
    expect(screen.getByRole("heading", { name: "Nice job!", hidden: true })).toBeInTheDocument();
    tick(TIME_FALLBACK_MS["--time-finish-stats"]);
    expect(document.querySelector(".ending")).toHaveClass("ending--leaving");
    expect(dispatch).not.toHaveBeenCalled();
    tick(TIME_FALLBACK_MS["--time-finish-leave"]);
    expect(dispatch).toHaveBeenCalledWith({ type: "endEnding" });
  });

  it("circles five shapes, 160px out, and keeps the same shape nodes through every step", () => {
    const { container } = render(<ReviewEnding state={stateFor("later", 6)} dispatch={vi.fn()} purchases={purchases} />);
    const before = [...container.querySelectorAll(".ending__orbit")];
    expect(before).toHaveLength(5);
    expect(before.every((el) => el.classList.contains("ring-turn"))).toBe(true);
    expect(container.querySelectorAll(".ending__orbit-arm.counter-turn")).toHaveLength(5);
    expect(readFileSync("src/styles/review-ending.css", "utf8")).toMatch(/\.ending__orbit-arm\s*\{[^}]*top:\s*-160px/);
    tick(TIME_FALLBACK_MS["--time-finish-count"]);
    tick(200);
    const after = [...container.querySelectorAll(".ending__orbit")];
    expect(after.every((el, i) => el === before[i])).toBe(true);
  });

  it("skips from any step into the move out, with no 6.5 or 6.6 when nothing was worth it", () => {
    const dispatch = vi.fn();
    render(<ReviewEnding state={stateFor("later", 0)} dispatch={dispatch} purchases={purchases} />);
    expect(live()).toBe("10 purchases reviewed");
    tick(TIME_FALLBACK_MS["--time-finish-count"]);
    expect(document.querySelector(".ending")).toHaveClass("ending--leaving");
    expect(live()).toBe("10 purchases reviewed");
    tick(TIME_FALLBACK_MS["--time-finish-leave"]);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("Skip on 6.5 starts the move out and then ends", () => {
    const dispatch = vi.fn();
    render(<ReviewEnding state={stateFor("later", 6)} dispatch={dispatch} purchases={purchases} />);
    tick(TIME_FALLBACK_MS["--time-finish-count"]);
    tick(200);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(document.querySelector(".ending")).toHaveClass("ending--leaving");
    tick(TIME_FALLBACK_MS["--time-finish-leave"]);
    expect(dispatch).toHaveBeenCalledWith({ type: "endEnding" });
  });

  it("gives the same ending when nothing is left to rate (no cards, so 0 purchases reviewed)", () => {
    const state = { ...stateFor("later", 0, 0) };
    render(<ReviewEnding state={state} dispatch={vi.fn()} purchases={purchases} />);
    expect(live()).toBe("0 purchases reviewed");
  });

  it("moves the badge by the measured distance to the ring's middle (--by)", () => {
    const target = document.createElement("div");
    target.setAttribute("data-ending-target", "");
    document.body.appendChild(target);
    let ringTop = 200;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const r = this.hasAttribute("data-ending-target")
        ? { top: ringTop, height: 100 }
        : this.classList.contains("ending__badge")
          ? { top: 300, height: 100 }
          : { top: 0, height: 0 };
      return { ...r, bottom: r.top + r.height, left: 0, right: 0, width: 0, x: 0, y: r.top, toJSON: () => ({}) } as DOMRect;
    });
    const { unmount } = render(<ReviewEnding state={stateFor("later", 0)} dispatch={vi.fn()} purchases={purchases} />);
    tick(TIME_FALLBACK_MS["--time-finish-count"]);
    const by = () => document.querySelector<HTMLElement>(".ending__stage")!.style.getPropertyValue("--by");
    expect(by()).toBe("-100px");
    unmount();
    ringTop = 260;
    render(<ReviewEnding state={stateFor("later", 0)} dispatch={vi.fn()} purchases={purchases} />);
    tick(TIME_FALLBACK_MS["--time-finish-count"]);
    expect(by()).toBe("-40px");
    target.remove();
  });
});

describe("ReviewEnding, reduced motion and the hold option", () => {
  const reduce = () =>
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("reduce"),
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));

  it("draws nothing, announces the result and ends the ending", () => {
    reduce();
    const dispatch = vi.fn();
    const { container } = render(<ReviewEnding state={stateFor("later", 6)} dispatch={dispatch} purchases={purchases} />);
    expect(container).toBeEmptyDOMElement();
    expect(dispatch).toHaveBeenCalledWith({ type: "endEnding" });
    expect(document.querySelector("[data-ending-announcer]")!.textContent).toBe(
      "10 purchases reviewed. 6 were worth it. $278.39 was well spent. This is your dashboard.",
    );
  });

  it("announces the First review result", () => {
    reduce();
    render(<ReviewEnding state={stateFor("first", 3, 5)} dispatch={vi.fn()} purchases={purchases} />);
    expect(document.querySelector("[data-ending-announcer]")!.textContent).toBe(
      "Nice job. 3 of 5 were worth it. This is your dashboard.",
    );
  });

  it("holds a step still in development, and ignores the option when DEV is false", () => {
    window.history.pushState({}, "", "/?hold=6.5");
    const { unmount } = render(<ReviewEnding state={stateFor("later", 6)} dispatch={vi.fn()} purchases={purchases} />);
    expect(document.querySelector(".ending")).toHaveAttribute("data-step", "worth");
    expect(document.querySelector(".ending")).not.toHaveClass("ending--play");
    unmount();
    vi.stubEnv("DEV", false);
    render(<ReviewEnding state={stateFor("later", 6)} dispatch={vi.fn()} purchases={purchases} />);
    expect(document.querySelector(".ending")).toHaveAttribute("data-step", "count");
    expect(document.querySelector(".ending")).toHaveClass("ending--play");
  });

  it("renders nothing when there is no ending", () => {
    const { container } = render(
      <ReviewEnding state={{ ...stateFor("first", 3, 5), ending: undefined }} dispatch={vi.fn()} purchases={purchases} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe("stay times", () => {
  it("the fallback table matches tokens.css", () => {
    const css = readFileSync("design-reference/tokens.css", "utf8");
    for (const [name, ms] of Object.entries(TIME_FALLBACK_MS)) {
      const m = css.match(new RegExp(`${name}:\\s*([\\d.]+)s`));
      expect(m, name).not.toBeNull();
      expect(Math.round(parseFloat(m![1]) * 1000)).toBe(ms);
    }
  });
});
