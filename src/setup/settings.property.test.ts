// Feature: getting-started, Property 5: Changing spending types keeps what was done
// **Validates: Requirements 6.5, 7.8, 7.9**
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { selectReviewSet } from "../domain/selectReviewSet";
import { buildDashboard } from "../domain/dashboard";
import type { Purchase, Rating, ReviewState } from "../domain/types";
import { emptySetup } from "./record";
import { applySpendingTypes, canChangeSource, firstReviewStarted } from "./settings";

const CATEGORIES = ["dining", "shopping", "coffee", "rides", "groceries", ""];
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

const purchaseArb = (i: number): fc.Arbitrary<Purchase> =>
  fc
    .record({
      cents: fc.integer({ min: 1, max: 100_000 }),
      category: fc.constantFrom(...CATEGORIES),
      pending: fc.boolean(),
      isRefund: fc.boolean(),
      day: fc.integer({ min: 1, max: 28 }),
    })
    .map(({ cents, category, pending, isRefund, day }) => ({
      id: `p${i}`,
      store: `Store ${i}`,
      amount: cents / 100,
      date: `2025-01-${String(day).padStart(2, "0")}`,
      category,
      isRefund,
      needsCategory: category === "",
      pending,
      account: "••42",
    }));

const scenarioArb = fc.integer({ min: 0, max: 15 }).chain((n) =>
  fc.record({
    purchases: fc.tuple(...Array.from({ length: n }, (_, i) => purchaseArb(i))),
    ratingPicks: fc.array(fc.option(fc.constantFrom(...RATINGS), { nil: undefined }), { minLength: n, maxLength: n }),
    oldTypes: fc.subarray(CATEGORIES.filter((c) => c !== "")),
    newTypes: fc.subarray(CATEGORIES.filter((c) => c !== "")),
    started: fc.constantFrom<"none" | "review" | "done">("none", "review", "done"),
  }),
);

describe("Feature: getting-started, Property 5", () => {
  it("keeps ratings, saved ids and stats; starts the first review only when allowed, using only new types", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratingPicks, oldTypes, newTypes, started }) => {
        const ratings: Record<string, Rating> = {};
        purchases.forEach((p, i) => {
          const r = ratingPicks[i];
          if (r) ratings[p.id] = r;
        });
        const savedIds = purchases.slice(0, 3).map((p) => p.id);
        const review: ReviewState = {
          firstReviewDone: started === "done",
          ratings,
          review: started === "review" ? { ids: savedIds, kind: "first", cursor: 0 } : null,
          selectedId: null,
        };
        const before = structuredClone(review);
        const figures = (r: typeof ratings) =>
          buildDashboard({ purchases, ratings: r, ratingOrder: [], discretionary: new Set(), today: "2025-02-01" });
        const statsBefore = figures(ratings);
        const rec = { ...emptySetup(), spendingTypes: oldTypes };

        const out = applySpendingTypes(rec, review, newTypes, purchases);

        expect(out.rec.spendingTypes).toEqual(newTypes);
        expect(out.review.ratings).toEqual(before.ratings);
        expect(figures(out.review.ratings)).toEqual(statsBefore);

        if (firstReviewStarted(review)) {
          // Nothing started, nothing changed: saved ids stay as they were.
          expect(out.review).toEqual(before);
          return;
        }
        const expected = selectReviewSet(purchases, ratings, new Set(newTypes), "first");
        if (expected.length === 0) {
          expect(out.review).toEqual(before);
        } else {
          expect(out.review.review?.kind).toBe("first");
          expect(out.review.review?.ids).toEqual(expected);
          const byId = new Map(purchases.map((p) => [p.id, p]));
          for (const id of out.review.review!.ids) {
            expect(newTypes).toContain(byId.get(id)!.category);
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});

// Feature: getting-started, Property 6: Source changes are gated
// **Validates: Requirements 13.10**
describe("Feature: getting-started, Property 6", () => {
  it("allows a source change exactly when the first review hasn't started, or the connection is gone and no bank is offered", () => {
    fc.assert(
      fc.property(
        fc.record({
          hasReview: fc.boolean(),
          firstReviewDone: fc.boolean(),
          bankAvailable: fc.boolean(),
          connectionGone: fc.boolean(),
          source: fc.constantFrom<"sample" | "bank" | null>("sample", "bank", null),
          types: fc.subarray(["dining", "shopping", "coffee", "rides"]),
        }),
        ({ hasReview, firstReviewDone, bankAvailable, connectionGone, source, types }) => {
          const review: ReviewState = {
            firstReviewDone,
            ratings: {},
            review: hasReview ? { ids: ["p0"], kind: "first", cursor: 0 } : null,
            selectedId: null,
          };
          const rec = { ...emptySetup(), source, spendingTypes: types };
          const started = hasReview || firstReviewDone;
          const expected = !started || (connectionGone && !bankAvailable);
          expect(canChangeSource(rec, review, bankAvailable, connectionGone)).toBe(expected);
        },
      ),
      { numRuns: 200 },
    );
  });
});
