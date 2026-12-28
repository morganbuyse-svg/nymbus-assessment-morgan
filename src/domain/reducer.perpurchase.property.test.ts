import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createReviewReducer } from "./reducer";
import { initialState } from "./storage";
import type { Action, Purchase, Rating, Ratings, ReviewState } from "./types";

// Feature: reviews, Property 6: A rating changes one purchase only
// **Validates: Requirements 6.4, 6.5**

/** Ids of purchases that count in the dashboard: not pending, not refunds, rated worth it or not worth it. */
const countedIds = (ps: readonly Purchase[], ratings: Ratings): string[] =>
  ps.filter((p) => !p.pending && !p.isRefund && (ratings[p.id] === "worth-it" || ratings[p.id] === "not-worth-it")).map((p) => p.id);
const RUNS = { numRuns: 100 };
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];
const FLIPS: Rating[] = ["worth-it", "not-worth-it"];
const ratingArb = fc.constantFrom(...RATINGS);
const flipArb = fc.constantFrom(...FLIPS);

/** Eligible purchases (not pending, not refunds) with ids p0..pN. Stores are drawn from a tiny pool so many share a name. */
const purchasesArb: fc.Arbitrary<Purchase[]> = fc
  .array(
    fc.record({
      store: fc.constantFrom("Corner Cafe", "Metro Mart", "Ride Co"),
      cents: fc.integer({ min: 1, max: 100_000 }),
      category: fc.constantFrom("dining", "coffee", "shopping", "rides"),
    }),
    { minLength: 2, maxLength: 12 },
  )
  .map((rows) =>
    rows.map((r, i) => ({
      id: `p${i}`,
      store: r.store,
      amount: r.cents / 100,
      date: "2025-01-01",
      category: r.category,
      isRefund: false,
      needsCategory: false,
      pending: false,
      account: "••42",
    })),
  );

/** Every field except `id` replaced with something else. */
const scramble = (p: Purchase, n: number): Purchase => ({
  id: p.id,
  store: `Other ${n}`,
  amount: p.amount + n + 1,
  date: "2024-06-15",
  category: p.category === "dining" ? "travel" : "dining",
  isRefund: false,
  needsCategory: false,
  pending: false,
  account: "••07",
});

const changedIds = (a: Ratings, b: Ratings): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((id) => a[id] !== b[id]);

describe("Feature: reviews, Property 6: A rating changes one purchase only", () => {
  it("rate changes only the current purchase's entry, even among same-store purchases", () => {
    fc.assert(
      fc.property(purchasesArb, fc.array(ratingArb, { minLength: 1, maxLength: 12 }), (purchases, seq) => {
        const reducer = createReviewReducer(purchases);
        let s: ReviewState = reducer(initialState(), {
          type: "startReview",
          ids: purchases.map((p) => p.id),
          kind: "later",
        });
        for (const rating of seq) {
          const current = s.review ? s.review.ids[s.review.cursor] : undefined;
          const next = reducer(s, { type: "rate", rating });
          if (current === undefined || next === s) {
            expect(next.ratings).toEqual(s.ratings);
          } else {
            expect(changedIds(s.ratings, next.ratings)).toEqual(s.ratings[current] === rating ? [] : [current]);
            expect(next.ratings[current]).toBe(rating);
          }
          s = next;
        }
      }),
      RUNS,
    );
  });

  it("changeRating changes only the chosen id's entry", () => {
    fc.assert(
      fc.property(
        purchasesArb,
        fc.array(flipArb, { minLength: 12, maxLength: 12 }),
        fc.nat(11),
        flipArb,
        (purchases, firsts, pick, to) => {
          const reducer = createReviewReducer(purchases);
          let s = reducer(initialState(), { type: "startReview", ids: purchases.map((p) => p.id), kind: "later" });
          for (let i = 0; i < purchases.length; i++) s = reducer(s, { type: "rate", rating: firsts[i] });
          const id = purchases[pick % purchases.length].id;
          const next = reducer(s, { type: "changeRating", id, rating: to });
          const expected: Ratings = { ...s.ratings, [id]: to };
          expect(next.ratings).toEqual(expected);
          expect(changedIds(s.ratings, next.ratings).every((x) => x === id)).toBe(true);
        },
      ),
      RUNS,
    );
  });

  it("a rating stays attached to its id when every other field changes", () => {
    fc.assert(
      fc.property(purchasesArb, fc.array(flipArb, { minLength: 12, maxLength: 12 }), (purchases, ratings) => {
        const reducer = createReviewReducer(purchases);
        let s = reducer(initialState(), { type: "startReview", ids: purchases.map((p) => p.id), kind: "later" });
        const actions: Action[] = purchases.map((_, i) => ({ type: "rate", rating: ratings[i] }));
        for (const a of actions) s = reducer(s, a);

        const changed = purchases.map(scramble);
        // The reducer still finds every rating by id, and the review is still complete.
        const again = createReviewReducer(changed);
        const same = again(s, { type: "rate", rating: "worth-it" });
        expect(same.ratings).toEqual(s.ratings);
        purchases.forEach((p, i) => {
          expect(s.ratings[p.id]).toBe(ratings[i]);
          expect(countedIds(changed, s.ratings)).toContain(p.id);
        });
        expect([...countedIds(changed, s.ratings)].sort()).toEqual([...countedIds(purchases, s.ratings)].sort());
      }),
      RUNS,
    );
  });
});
