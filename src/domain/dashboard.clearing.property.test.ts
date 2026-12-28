import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { createReviewReducer } from "./reducer";
import { eligiblePurchases } from "./selectReviewSet";
import type { Purchase, Rating, Ratings, ReviewState } from "./types";

// Feature: dashboard, Property 5: Clearing a rating is a round trip
// **Validates: Requirements 6.6, 8.4**
const RUNS = { numRuns: 100 };
const CATEGORIES = ["dining", "coffee", "shopping", "rides", "subscriptions", "groceries"];
const ratingArb = fc.constantFrom<Rating>("worth-it", "not-worth-it", "left-out");

const purchaseArb = (i: number): fc.Arbitrary<Purchase> =>
  fc
    .record({
      cents: fc.integer({ min: 1, max: 100_000 }),
      category: fc.constantFrom(...CATEGORIES, ""),
      pending: fc.boolean(),
      isRefund: fc.boolean(),
      day: fc.integer({ min: 1, max: 28 }),
    })
    .map((r) => ({
      id: `p${i}`,
      store: `Store ${i % 3}`,
      amount: r.cents / 100,
      date: `2025-01-${String(r.day).padStart(2, "0")}`,
      category: r.category,
      isRefund: r.isRefund,
      needsCategory: r.category === "",
      pending: r.pending,
      account: "••42",
    }));

const scenarioArb = fc
  .integer({ min: 1, max: 12 })
  .chain((n) =>
    fc.record({
      purchases: fc.tuple(...Array.from({ length: n }, (_, i) => purchaseArb(i))),
      initial: fc.array(fc.option(ratingArb, { nil: undefined }), { minLength: n, maxLength: n }),
      shuffle: fc.array(fc.nat(), { minLength: n, maxLength: n }),
      discretionary: fc.subarray(CATEGORIES),
      pick: fc.nat(n - 1),
      rating: ratingArb,
      viaReview: fc.boolean(),
    }),
  );

describe("Feature: dashboard, Property 5: Clearing a rating is a round trip", () => {
  it("rating an unrated purchase then clearing it restores ratings, order, totals, rate, Ready_Count and Recent_List", () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const purchases = s.purchases as Purchase[];
        const ratings: Ratings = {};
        purchases.forEach((p, i) => {
          if (s.initial[i] !== undefined) ratings[p.id] = s.initial[i] as Rating;
        });
        const order = Object.keys(ratings).sort((a, b) => s.shuffle[+a.slice(1)] - s.shuffle[+b.slice(1)] || (a < b ? -1 : 1));
        const state: ReviewState = {
          firstReviewDone: true,
          ratings,
          ...(order.length > 0 ? { ratingOrder: order } : {}),
          review: null,
          selectedId: null,
        };
        const unrated = purchases.filter((p) => ratings[p.id] === undefined);
        if (unrated.length === 0) return;
        const target = unrated[s.pick % unrated.length];
        const discretionary = new Set(s.discretionary);
        const reducer = createReviewReducer(purchases);

        // Rate it: from a review (any rating) or from the details sheet (Worth it / Not worth it).
        let rated: ReviewState;
        if (s.viaReview) {
          const started = reducer(state, { type: "startReview", ids: [target.id], kind: "later" });
          rated = reducer(started, { type: "rate", rating: s.rating });
        } else {
          const flip: Rating = s.rating === "left-out" ? "worth-it" : s.rating;
          rated = reducer(state, { type: "changeRating", id: target.id, rating: flip });
        }
        expect(rated.ratings[target.id]).toBeDefined();
        const cleared = reducer(rated, { type: "clearRating", id: target.id });

        expect(cleared.ratings).toEqual(state.ratings);
        expect(cleared.ratingOrder ?? []).toEqual(state.ratingOrder ?? []);

        const figures = (st: ReviewState) => {
          const model = buildDashboard({
            purchases,
            ratings: st.ratings,
            ratingOrder: st.ratingOrder ?? [],
            discretionary,
            today: "2025-02-01",
          });
          return {
            model,
            ready: eligiblePurchases(purchases, st.ratings, discretionary).map((p) => p.id),
          };
        };
        // The whole model covers totals, rate inputs, Ready_Count and Recent_List.
        expect(figures(cleared)).toEqual(figures(state));
      }),
      RUNS,
    );
  });
});
