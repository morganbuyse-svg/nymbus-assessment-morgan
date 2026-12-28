import { createReviewReducer, reviewReducer } from "./reducer";
import { currentScreen, dashboardMode, ensureFirstReview, needsFirstReview, reviewButton } from "./screen";
import { initialState } from "./storage";
import type { Purchase, ReviewState } from "./types";

const disc = new Set(["dining"]);
const p = (id: string, date: string, category = "dining"): Purchase => ({
  id, store: id, amount: 10, date, category, isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const six = ["a", "b", "c", "d", "e", "f"].map((id, i) => p(id, `2025-01-0${6 - i}`));
const run = (s: ReviewState, ...a: Parameters<typeof reviewReducer>[1][]) => a.reduce(reviewReducer, s);
const rate = { type: "rate", rating: "worth-it" } as const;

describe("currentScreen", () => {
  it("opens the review when the first review is pending and purchases exist", () => {
    expect(currentScreen(initialState(), six, disc)).toBe("review");
    expect(needsFirstReview(initialState(), six, disc)).toBe(true);
    expect(ensureFirstReview(initialState(), six, disc)?.kind).toBe("first");
  });
  it("shows the empty dashboard when nothing is eligible", () => {
    const none = [{ ...six[0], pending: true }];
    expect(currentScreen(initialState(), none, disc)).toBe("dashboard");
    expect(currentScreen(initialState(), [], disc)).toBe("dashboard");
    expect(dashboardMode(initialState(), none, disc)).toBe("empty");
    expect(ensureFirstReview(initialState(), none, disc)).toBeNull();
    expect(reviewButton(initialState(), none, disc)).toEqual({
      label: "Keep rating",
      disabled: true,
      message: "You're all caught up.",
    });
  });
  it("routes a first review through review, then the dashboard (the ending is drawn over it)", () => {
    let s = reviewReducer(initialState(), { type: "startReview", ids: ["a", "b"], kind: "first" });
    expect(currentScreen(s, six, disc)).toBe("review");
    s = run(s, rate);
    s = run(s, { type: "back" });
    expect(currentScreen(s, six, disc)).toBe("review");
    s = run(s, rate, rate);
    expect(currentScreen(s, six, disc)).toBe("dashboard");
    expect(s.ending).toBe("first");
  });

  it("treats missing ids as done", () => {
    const reducer = createReviewReducer(six);
    const s = reducer(initialState(), { type: "startReview", ids: ["a", "gone"], kind: "first" });
    expect(currentScreen(reducer(s, rate), six, disc)).toBe("dashboard");
  });
  it("later review: review while open, dashboard when finished or thrown away", () => {
    const done: ReviewState = { ...initialState(), firstReviewDone: true };
    let s = reviewReducer(done, { type: "startReview", ids: ["a", "b"], kind: "later" });
    expect(currentScreen(s, six, disc)).toBe("review");
    s = run(s, rate);
    expect(currentScreen(s, six, disc)).toBe("review");
    s = run(s, { type: "done" });
    expect(currentScreen(s, six, disc)).toBe("dashboard");
    s = run(reviewReducer(done, { type: "startReview", ids: ["a", "b"], kind: "later" }), { type: "back" });
    expect(currentScreen(s, six, disc)).toBe("dashboard");
  });
});

describe("reviewButton", () => {
  const done: ReviewState = { ...initialState(), firstReviewDone: true };
  it("always reads Keep rating, enabled when eligible purchases remain", () => {
    expect(reviewButton(done, six, disc)).toEqual({ label: "Keep rating", disabled: false });
  });

  it("is disabled with a message when all caught up", () => {
    const ratings = Object.fromEntries(six.map((x) => [x.id, "worth-it" as const]));
    expect(reviewButton({ ...done, ratings }, six, disc)).toEqual({
      label: "Keep rating",
      disabled: true,
      message: "You're all caught up.",
    });
  });
});
