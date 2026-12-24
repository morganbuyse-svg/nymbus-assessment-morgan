import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { deserialize, initialState, serialize } from "./storage";
import { progress } from "./progress";
import type { Rating, Ratings, Review, ReviewState } from "./types";

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");
const idArb = fc.string({ minLength: 1, maxLength: 8 }).filter((s) => s !== "__proto__");

/** A reachable state: a saved review plus ratings on some of its ids (and a few others). selectedId is not stored, so it is null. */
const stateArb: fc.Arbitrary<ReviewState> = fc
  .tuple(
    fc.uniqueArray(idArb, { maxLength: 15 }),
    fc.uniqueArray(idArb, { maxLength: 5 }),
    fc.constantFrom<Review["kind"]>("first", "later"),
    fc.boolean(),
    fc.boolean(),
    fc.boolean(),
  )
  .chain(([ids, extraIds, kind, hasReview, firstReviewDone, niceJobPending]) =>
    fc
      .tuple(
        fc.array(fc.option(ratingArb, { nil: undefined }), { minLength: ids.length, maxLength: ids.length }),
        fc.array(ratingArb, { minLength: extraIds.length, maxLength: extraIds.length }),
        fc.integer({ min: 0, max: ids.length }),
      )
      .map(([rated, extraRated, cursor]): ReviewState => {
        const ratings: Ratings = {};
        ids.forEach((id, i) => {
          const r = rated[i];
          if (r !== undefined) ratings[id] = r;
        });
        extraIds.forEach((id, i) => {
          ratings[id] = extraRated[i];
        });
        return {
          firstReviewDone,
          ratings,
          review: hasReview ? { ids, kind, cursor } : null,
          niceJobPending,
          selectedId: null,
        };
      }),
  );

describe("Feature: review-and-dashboard, Property 7: Saved state round trip", () => {
  it("deserialize(serialize(state)) equals the state", () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        expect(deserialize(serialize(state))).toEqual(state);
      }),
      { numRuns: 100 },
    );
  });

  it("after restoring, current is the first unrated id and the progress count is the number of rated ids", () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        const restored = deserialize(serialize(state));
        fc.pre(restored.review !== null);
        const review = restored.review as Review;
        const purchases = review.ids.map((id) => ({ id }));
        const p = progress(review, purchases, restored.ratings);
        const firstUnrated = review.ids.find((id) => !Object.hasOwn(restored.ratings, id)) ?? null;
        expect(p.current).toBe(firstUnrated);
        expect(p.reviewedCount).toBe(review.ids.filter((id) => Object.hasOwn(restored.ratings, id)).length);
      }),
      { numRuns: 100 },
    );
  });

  it("the saved set does not change when the purchase list changes", () => {
    fc.assert(
      fc.property(stateArb, fc.array(idArb, { maxLength: 10 }), (state, otherIds) => {
        const text = serialize(state);
        const before = deserialize(text).review?.ids;
        // Computing progress against different purchase lists must not alter what was saved.
        if (state.review) {
          progress(state.review, otherIds.map((id) => ({ id })), state.ratings);
          progress(state.review, [], state.ratings);
        }
        expect(serialize(state)).toBe(text);
        expect(deserialize(text).review?.ids).toEqual(before);
        expect(before).toEqual(state.review?.ids);
      }),
      { numRuns: 100 },
    );
  });

  it("garbage strings deserialize to initialState()", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => {
          try {
            const v = JSON.parse(s);
            return typeof v !== "object" || v === null;
          } catch {
            return true;
          }
        }),
        (garbage) => {
          expect(deserialize(garbage)).toEqual(initialState());
        },
      ),
      { numRuns: 100 },
    );
  });
});
