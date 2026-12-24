import { STORAGE_KEY, deserialize, initialState, serialize } from "./storage";
import type { ReviewState } from "./types";

const saved: ReviewState = {
  firstReviewDone: false,
  ratings: { a: "worth-it", b: "left-out" },
  review: { ids: ["a", "b", "c"], kind: "first", cursor: 2 },
  niceJobPending: false,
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
    const done = { ...saved, niceJobPending: true, review: { ids: ["a"], kind: "first" as const, cursor: 1 } };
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
    ["niceJobPending missing", { niceJobPending: undefined }],
  ])("resets on %s", (_name, patch) => {
    const text = JSON.stringify({ ...JSON.parse(serialize(saved)), ...patch });
    expect(deserialize(text)).toEqual(initialState());
  });
});

describe("storage: paused later review", () => {
  it("round-trips paused and omits it when not paused", () => {
    const paused = { ...saved, paused: true as const };
    expect(deserialize(serialize(paused))).toEqual(paused);
    expect(JSON.parse(serialize(saved))).not.toHaveProperty("paused");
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
});
