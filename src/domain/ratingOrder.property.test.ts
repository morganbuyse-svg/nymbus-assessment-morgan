import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { deserialize, serialize } from "./storage";
import type { Rating, Ratings, ReviewState } from "./types";

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");

/** A valid state: ratings on some ids, and an order of unique ids that all have a Rating. */
const validStateArb: fc.Arbitrary<ReviewState> = fc
  .uniqueArray(
    fc.string({ minLength: 1, maxLength: 8 }).filter((s) => s !== "__proto__"),
    { maxLength: 15 },
  )
  .chain((ids) =>
    fc.record({
      ratings: fc
        .array(ratingArb, { minLength: ids.length, maxLength: ids.length })
        .map((rs) => Object.fromEntries(ids.map((id, i) => [id, rs[i]])) as Ratings),
      order: fc.shuffledSubarray(ids),
      firstReviewDone: fc.boolean(),
    }),
  )
  .map(({ ratings, order, firstReviewDone }) => ({
    firstReviewDone,
    ratings,
    ...(order.length > 0 ? { ratingOrder: order } : {}),
    review: null,
    selectedId: null,
  }));

describe("rating order properties", () => {
  // Feature: dashboard, Property 4: The rating order survives saving
  // **Validates: Requirements 7.12**
  it("Feature: dashboard, Property 4: The rating order survives saving", () => {
    fc.assert(
      fc.property(validStateArb, (state) => {
        const back = deserialize(serialize(state));
        expect(back.ratings).toEqual(state.ratings);
        expect(back.ratingOrder ?? []).toEqual(state.ratingOrder ?? []);
        for (const id of back.ratingOrder ?? []) {
          expect(Object.prototype.hasOwnProperty.call(back.ratings, id)).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});
