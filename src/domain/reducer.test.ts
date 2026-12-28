import { createReviewReducer, reviewReducer } from "./reducer";
import { initialState } from "./storage";
import type { ReviewState } from "./types";

const start = (kind: "first" | "later", ids = ["a", "b", "c"]) =>
  reviewReducer(initialState(), { type: "startReview", ids, kind });

describe("reviewReducer", () => {
  it("startOver forgets every rating and the review, and keeps only hintSeen", () => {
    let s = reviewReducer(start("first"), { type: "rate", rating: "worth-it" });
    s = reviewReducer(s, { type: "hintSeen" });
    s = { ...s, firstReviewDone: true, ratingOrder: ["a"] };
    expect(reviewReducer(s, { type: "startOver" })).toEqual({ ...initialState(), hintSeen: true });
    expect(reviewReducer(start("first"), { type: "startOver" })).toEqual(initialState());
  });
  it("rates the current card and moves on", () => {
    const s = reviewReducer(start("first"), { type: "rate", rating: "worth-it" });
    expect(s.ratings).toEqual({ a: "worth-it" });
    expect(s.review?.cursor).toBe(1);
  });

  it("back is the exact inverse of rate", () => {
    const before = start("first");
    const after = reviewReducer(reviewReducer(before, { type: "rate", rating: "left-out" }), { type: "back" });
    expect(after).toEqual(before);
  });

  it("back on the first card of a first review throws the review away", () => {
    const s = reviewReducer(start("first"), { type: "back" });
    expect(s.review).toBeNull();
    expect(s.firstReviewDone).toBe(false);
  });

  it("back on the first card of a later review throws the review away", () => {
    const s = reviewReducer(start("later"), { type: "back" });
    expect(s.review).toBeNull();
    expect(s.ending).toBeUndefined();
  });

  it("the last first-review card sets ending and firstReviewDone; back is ignored during the ending", () => {
    let s = start("first", ["a"]);
    s = reviewReducer(s, { type: "rate", rating: "not-worth-it" });
    expect(s).toMatchObject({ ending: "first", firstReviewDone: true });
    expect(reviewReducer(s, { type: "back" })).toBe(s);
    const ended = reviewReducer(s, { type: "endEnding" });
    expect(ended.ending).toBeUndefined();
    expect(ended.firstReviewDone).toBe(true);
    expect(reviewReducer(ended, { type: "endEnding" })).toBe(ended);
  });

  it("finishing a later review sets ending later and leaves firstReviewDone alone", () => {
    let s: ReviewState = { ...initialState(), firstReviewDone: true };
    s = reviewReducer(s, { type: "startReview", ids: ["a"], kind: "later" });
    s = reviewReducer(s, { type: "rate", rating: "worth-it" });
    expect(s.ending).toBe("later");
  });

  it("startReview clears a leftover ending", () => {
    let s = start("first", ["a"]);
    s = reviewReducer(s, { type: "rate", rating: "worth-it" });
    s = reviewReducer(s, { type: "startReview", ids: ["x"], kind: "later" });
    expect(s.ending).toBeUndefined();
  });

  it("done with nothing rated throws the later review away", () => {
    const s = reviewReducer(start("later"), { type: "done" });
    expect(s.review).toBeNull();
    expect(s.ending).toBeUndefined();
  });

  it("done after some ratings keeps only the rated ids and sets ending later", () => {
    let s = start("later", ["a", "b", "c", "d"]);
    s = reviewReducer(s, { type: "rate", rating: "worth-it" });
    s = reviewReducer(s, { type: "rate", rating: "left-out" });
    const done = reviewReducer(s, { type: "done" });
    expect(done.ending).toBe("later");
    expect(done.review).toMatchObject({ ids: ["a", "b"], cursor: 2, rated: ["a", "b"] });
    expect(done.ratings).toEqual(s.ratings);
    expect(reviewReducer(done, { type: "done" })).toBe(done);
  });

  it("done is ignored in a first review", () => {
    const s = start("first");
    expect(reviewReducer(s, { type: "done" })).toBe(s);
  });

  it("a purchase that arrives after a later review starts is not added to it", () => {
    const r = createReviewReducer([{ id: "a" }, { id: "b" }, { id: "new" }]);
    let s = r(initialState(), { type: "startReview", ids: ["a", "b"], kind: "later" });
    s = r(s, { type: "rate", rating: "worth-it" });
    s = r(s, { type: "rate", rating: "worth-it" });
    expect(s.review?.ids).toEqual(["a", "b"]);
    expect(s.ratings).not.toHaveProperty("new");
  });

  it("hintSeen sets the flag once", () => {
    const s = reviewReducer(initialState(), { type: "hintSeen" });
    expect(s.hintSeen).toBe(true);
    expect(reviewReducer(s, { type: "hintSeen" })).toBe(s);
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

  it("a missing purchase counts as done, so the review finishes on the last present card", () => {
    const r = createReviewReducer([{ id: "a" }]);
    let s = r(initialState(), { type: "startReview", ids: ["a", "gone"], kind: "first" });
    s = r(s, { type: "rate", rating: "worth-it" });
    expect(s.ending).toBe("first");
    expect(s.ratings).toEqual({ a: "worth-it" });
  });

  it("changeRating only flips between worth it and not worth it for rated purchases", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it", b: "left-out" } };
    expect(reviewReducer(s, { type: "changeRating", id: "a", rating: "not-worth-it" }).ratings.a).toBe("not-worth-it");
    expect(reviewReducer(s, { type: "changeRating", id: "a", rating: "left-out" })).toBe(s);
    expect(reviewReducer(s, { type: "changeRating", id: "a", rating: "worth-it" })).toBe(s);
  });
  it("a clear returns the purchase to waiting", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it", b: "left-out" }, ratingOrder: ["a", "b"] };
    const c = reviewReducer(s, { type: "clearRating", id: "a" });
    expect(c.ratings).toEqual({ b: "left-out" });
    expect(c.ratingOrder).toEqual(["b"]);
    expect(reviewReducer(c, { type: "clearRating", id: "a" })).toBe(c);
  });
  it("a tile tap after a clear rates the purchase again", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it" }, ratingOrder: ["a"] };
    const c = reviewReducer(s, { type: "clearRating", id: "a" });
    const r = reviewReducer(c, { type: "changeRating", id: "a", rating: "not-worth-it" });
    expect(r.ratings).toEqual({ a: "not-worth-it" });
    expect(r.ratingOrder).toEqual(["a"]);
  });
  it("a tile tap after a leave out rates the purchase again", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "left-out" } };
    const r = reviewReducer(s, { type: "changeRating", id: "a", rating: "worth-it" });
    expect(r.ratings).toEqual({ a: "worth-it" });
    expect(r.ratingOrder).toEqual(["a"]);
  });
  it("Back in a review removes the id from the order", () => {
    let s = reviewReducer(start("first"), { type: "rate", rating: "worth-it" });
    s = reviewReducer(s, { type: "rate", rating: "not-worth-it" });
    expect(s.ratingOrder).toEqual(["b", "a"]);
    s = reviewReducer(s, { type: "back" });
    expect(s.ratingOrder).toEqual(["a"]);
    s = reviewReducer(s, { type: "back" });
    expect(s.ratingOrder).toBeUndefined();
  });
  it("the id moves to the front on a change", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it", b: "worth-it" }, ratingOrder: ["b", "a"] };
    const r = reviewReducer(s, { type: "changeRating", id: "a", rating: "not-worth-it" });
    expect(r.ratingOrder).toEqual(["a", "b"]);
  });

  it("select and close manage selectedId", () => {
    const s = reviewReducer(initialState(), { type: "select", id: "a" });
    expect(s.selectedId).toBe("a");
    expect(reviewReducer(s, { type: "close" }).selectedId).toBeNull();
  });
});
describe("leaveOut", () => {
  it("sets Left out, drops the id from the rating order, and is idempotent", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it", b: "not-worth-it" }, ratingOrder: ["a", "b"] };
    const out = reviewReducer(s, { type: "leaveOut", id: "a" });
    expect(out.ratings).toEqual({ a: "left-out", b: "not-worth-it" });
    expect(out.ratingOrder).toEqual(["b"]);
    expect(reviewReducer(out, { type: "leaveOut", id: "a" })).toBe(out);
  });
  it("then a changeRating rates it again and puts it first", () => {
    const s: ReviewState = { ...initialState(), ratings: { a: "worth-it", b: "not-worth-it" }, ratingOrder: ["a", "b"] };
    const back = reviewReducer(reviewReducer(s, { type: "leaveOut", id: "a" }), { type: "changeRating", id: "a", rating: "worth-it" });
    expect(back.ratingOrder).toEqual(["a", "b"]);
  });
});
