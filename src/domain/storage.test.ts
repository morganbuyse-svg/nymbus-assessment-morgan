import { STORAGE_KEY, deserialize, initialState, serialize } from "./storage";
import type { ReviewState } from "./types";

const saved: ReviewState = {
  firstReviewDone: false,
  ratings: { a: "worth-it", b: "left-out" },
  review: { ids: ["a", "b", "c"], kind: "first", cursor: 2 },
  selectedId: null,
};

describe("storage", () => {
  it("uses the agreed key", () => {
    expect(STORAGE_KEY).toBe("worth-it/review");
  });

  it("round-trips a state in progress", () => {
    expect(deserialize(serialize(saved))).toEqual(saved);
  });

  it("round-trips a finished review with the cursor at the end", () => {
    const done = { ...saved, review: { ids: ["a"], kind: "first" as const, cursor: 1 } };
    expect(deserialize(serialize(done))).toEqual(done);
  });

  it("writes version 1 and leaves the open details sheet out", () => {
    const parsed = JSON.parse(serialize({ ...saved, selectedId: "a" }));
    expect(parsed.version).toBe(1);
    expect(parsed).not.toHaveProperty("selectedId");
    expect(deserialize(serialize({ ...saved, selectedId: "a" })).selectedId).toBeNull();
  });

  it("gives a clean state for missing, broken or unknown-version data", () => {
    expect(deserialize(null)).toEqual(initialState());
    expect(deserialize("{not json")).toEqual(initialState());
    expect(deserialize("[]")).toEqual(initialState());
    expect(deserialize(JSON.stringify({ ...JSON.parse(serialize(saved)), version: 2 }))).toEqual(initialState());
  });

  it.each([
    ["bad rating value", { ratings: { a: "great" } }],
    ["ratings is an array", { ratings: ["worth-it"] }],
    ["ids not strings", { review: { ids: [1], kind: "first", cursor: 0 } }],
    ["bad kind", { review: { ids: ["a"], kind: "other", cursor: 0 } }],
    ["cursor out of range", { review: { ids: ["a"], kind: "first", cursor: 2 } }],
    ["negative cursor", { review: { ids: ["a"], kind: "first", cursor: -1 } }],
    ["fractional cursor", { review: { ids: ["a", "b"], kind: "first", cursor: 0.5 } }],
    ["firstReviewDone not boolean", { firstReviewDone: "yes" }],
  ])("resets on %s", (_name, patch) => {
    const text = JSON.stringify({ ...JSON.parse(serialize(saved)), ...patch });
    expect(deserialize(text)).toEqual(initialState());
  });
});

describe("storage: hint, ending and older saved states", () => {
  it("round-trips hintSeen, omits it when unset, and never writes ending", () => {
    const seen = { ...saved, hintSeen: true as const };
    expect(deserialize(serialize(seen))).toEqual(seen);
    expect(JSON.parse(serialize(saved))).not.toHaveProperty("hintSeen");
    const text = serialize({ ...saved, ending: "later" });
    expect(text).not.toContain("ending");
    expect(deserialize(text).ending).toBeUndefined();
  });
  it("never writes niceJobPending or paused", () => {
    const parsed = JSON.parse(serialize(saved));
    expect(parsed).not.toHaveProperty("niceJobPending");
    expect(parsed).not.toHaveProperty("paused");
  });
  it("reads an old pending nice job as a finished first review", () => {
    const old = JSON.stringify({
      version: 1,
      firstReviewDone: false,
      ratings: { a: "worth-it" },
      review: { ids: ["a"], kind: "first", cursor: 1 },
      niceJobPending: true,
    });
    const state = deserialize(old);
    expect(state.firstReviewDone).toBe(true);
    expect(state.ratings).toEqual({ a: "worth-it" });
    expect(state).not.toHaveProperty("niceJobPending");
  });
  it("drops an old paused later review and keeps its ratings", () => {
    const old = JSON.stringify({
      version: 1,
      firstReviewDone: true,
      ratings: { a: "worth-it" },
      review: { ids: ["a", "b"], kind: "later", cursor: 1, rated: ["a"] },
      niceJobPending: false,
      paused: true,
    });
    const state = deserialize(old);
    expect(state.review).toBeNull();
    expect(state.ratings).toEqual({ a: "worth-it" });
    expect(state).not.toHaveProperty("paused");
  });
});

describe("storage: undo history", () => {
  it("round-trips the ids rated in the review and drops a malformed history", () => {
    const state: ReviewState = {
      ...initialState(),
      ratings: { a: "worth-it" },
      review: { ids: ["a", "b"], kind: "later", cursor: 1, rated: ["a"] },
    };
    expect(deserialize(serialize(state))).toEqual(state);
    const bad = JSON.stringify({ ...JSON.parse(serialize(state)), review: { ids: ["a"], kind: "later", cursor: 0, rated: [1] } });
    expect(deserialize(bad)).toEqual(initialState());
  });

  it("saves the rating order, and an old state without one still loads with its ratings", () => {
    const state: ReviewState = { ...initialState(), firstReviewDone: true, ratings: { a: "worth-it", b: "left-out" }, ratingOrder: ["b", "a"] };
    expect(deserialize(serialize(state))).toEqual(state);
    const old = JSON.parse(serialize({ ...state, ratingOrder: undefined }));
    expect(old.ratingOrder).toBeUndefined();
    expect(deserialize(JSON.stringify(old))).toEqual({ ...state, ratingOrder: undefined });
    expect(deserialize(JSON.stringify(old)).ratings).toEqual(state.ratings);
  });
  it("reads a malformed rating order as empty and drops ids with no rating", () => {
    const base = JSON.parse(serialize({ ...initialState(), ratings: { a: "worth-it" } }));
    expect(deserialize(JSON.stringify({ ...base, ratingOrder: "nope" })).ratingOrder).toBeUndefined();
    expect(deserialize(JSON.stringify({ ...base, ratingOrder: ["x", 3, "a", "a"] })).ratingOrder).toEqual(["a"]);
    expect(deserialize(JSON.stringify({ ...base, ratingOrder: "nope" })).ratings).toEqual({ a: "worth-it" });
  });
});
