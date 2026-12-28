import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createReviewReducer } from "./reducer";
import { initialState } from "./storage";
import type { Action, Rating, ReviewState } from "./types";

// Feature: reviews, Property 11: The First review is finished at its last rating, and its ending shows once
// **Validates: Requirements 9.13, 10.10**

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");
const actionArb: fc.Arbitrary<Action> = fc.oneof(
  ratingArb.map((rating): Action => ({ type: "rate", rating })),
  fc.constantFrom<Action>({ type: "back" }, { type: "done" }, { type: "close" }, { type: "hintSeen" }),
);

describe("Feature: reviews, Property 11: The First review is finished at its last rating, and its ending shows once", () => {
  it("only the last rating sets ending first, with firstReviewDone, and it is gone after endEnding", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), fc.array(ratingArb, { minLength: 8, maxLength: 8 }), fc.array(actionArb, { maxLength: 10 }), (n, ratings, extra) => {
        const ids = Array.from({ length: n }, (_, i) => `p${i}`);
        const reducer = createReviewReducer(ids.map((id) => ({ id })));
        let s: ReviewState = reducer(initialState(), { type: "startReview", ids, kind: "first" });
        for (let i = 0; i < n; i++) {
          expect(s.ending).toBeUndefined();
          expect(s.firstReviewDone).toBe(false);
          s = reducer(s, { type: "rate", rating: ratings[i] });
        }
        expect(s.ending).toBe("first");
        expect(s.firstReviewDone).toBe(true);
        s = reducer(s, { type: "endEnding" });
        expect(s.ending).toBeUndefined();
        for (const action of extra) {
          s = reducer(s, action);
          expect(s.ending).toBeUndefined();
          expect(s.firstReviewDone).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});
