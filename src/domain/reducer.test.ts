import { createReviewReducer, reviewReducer } from "./reducer";
import { initialState } from "./storage";
import type { ReviewState } from "./types";

const start = (kind: "first" | "later", ids = ["a", "b", "c"]) =>
  reviewReducer(initialState(), { type: "startReview", ids, kind });

describe("reviewReducer", () => {
  it("rates the current card and moves on", () => {
    const s = reviewReducer(start("first"), { type: "rate", rating: "worth-it" });
    expect(s.ratings).toEqual({ a: "worth-it" });
    expect(s.review?.cursor).toBe(1);
  });

  it("undo is the exact inverse of rate", () => {
    const before = start("first");
    const after = reviewReducer(reviewReducer(before, { type: "rate", rating: "left-out" }), { type: "undo" });
    expect(after).toEqual(before);
  });

  it("undo does nothing when the review has no ratings", () => {
    const s = start("first");
    expect(reviewReducer(s, { type: "undo" })).toBe(s);
  });

  it("the last first-review card sets niceJobPending; Back removes that rating", () => {
    let s = start("first", ["a"]);
    s = reviewReducer(s, { type: "rate", rating: "not-worth-it" });
    expect(s.niceJobPending).toBe(true);
    expect(s.firstReviewDone).toBe(false);
    const back = reviewReducer(s, { type: "back" });
    expect(back).toEqual(start("first", ["a"]));
    s = reviewReducer(s, { type: "finishNiceJob" });
    expect(s).toMatchObject({ niceJobPending: false, firstReviewDone: true });
  });

  it("finishing a later review does not set niceJobPending", () => {
    let s: ReviewState = { ...initialState(), firstReviewDone: true };
    s = reviewReducer(s, { type: "startReview", ids: ["a"], kind: "later" });
    s = reviewReducer(s, { type: "rate", rating: "worth-it" });
    expect(s.niceJobPending).toBe(false);
  });

  it("Back in a later review pauses it, and continueReview resumes it", () => {
    let s: ReviewState = { ...initialState(), firstReviewDone: true };
    s = reviewReducer(s, { type: "startReview", ids: ["a", "b"], kind: "later" });
    s = reviewReducer(s, { type: "rate", rating: "worth-it" });
    const paused = reviewReducer(s, { type: "back" });
    expect(paused.paused).toBe(true);
    expect(paused.ratings).toEqual(s.ratings);
    expect(reviewReducer(paused, { type: "continueReview" })).toEqual(s);
  });

  it("skips ids missing from the purchase list", () => {
    const r = createReviewReducer([{ id: "a" }, { id: "c" }]);
    let s = r(initialState(), { type: "startReview", ids: ["a", "b", "c"], kind: "later" });
    s = r(s, { type: "rate", rating: "worth-it" });
    expect(s.review?.cursor).toBe(2);
    s = r(s, { type: "rate", rating: "left-out" });
    expect(s.ratings).toEqual({ a: "worth-it", c: "left-out" });
    expect(s.review?.cursor).toBe(3);
  });

  it("changeRating only flips between worth it and not worth it for rated purchases", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it", b: "left-out" } };
    expect(reviewReducer(s, { type: "changeRating", id: "a", rating: "not-worth-it" }).ratings.a).toBe("not-worth-it");
    expect(reviewReducer(s, { type: "changeRating", id: "a", rating: "left-out" })).toBe(s);
    expect(reviewReducer(s, { type: "changeRating", id: "b", rating: "worth-it" })).toBe(s);
    expect(reviewReducer(s, { type: "changeRating", id: "z", rating: "worth-it" })).toBe(s);
  });

  it("select and close manage selectedId", () => {
    const s = reviewReducer(initialState(), { type: "select", id: "a" });
    expect(s.selectedId).toBe("a");
    expect(reviewReducer(s, { type: "close" }).selectedId).toBeNull();
  });
});
