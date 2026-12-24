import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeStats, gaugeOrder } from "./stats";
import type { Purchase, Rating, Ratings } from "./types";

// Feature: review-and-dashboard, Property 4: Left-out purchases are excluded from stats
// **Validates: Requirements 5.5, 10.2**

const CATEGORIES = ["dining", "shopping", "coffee", "rides", "groceries", ""];
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

const purchaseArb = (id: string): fc.Arbitrary<Purchase> =>
  fc
    .record({
      cents: fc.integer({ min: 1, max: 200_000 }),
      category: fc.constantFrom(...CATEGORIES),
      pending: fc.boolean(),
      isRefund: fc.boolean(),
    })
    .map(({ cents, category, pending, isRefund }) => ({
      id,
      store: `Store ${id}`,
      amount: cents / 100,
      date: "2025-01-01",
      category,
      isRefund,
      needsCategory: category === "",
      pending,
      account: "••42",
    }));

interface Scenario {
  purchases: Purchase[];
  /** Ratings for every purchase except the target, which may be unrated. */
  others: Ratings;
  targetId: string;
}

const scenarioArb: fc.Arbitrary<Scenario> = fc.integer({ min: 1, max: 20 }).chain((n) => {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  return fc
    .tuple(
      fc.tuple(...ids.map(purchaseArb)),
      fc.array(fc.option(fc.constantFrom(...RATINGS), { nil: undefined }), { minLength: n, maxLength: n }),
      fc.integer({ min: 0, max: n - 1 }),
    )
    .map(([purchases, picks, t]) => {
      const others: Ratings = {};
      ids.forEach((id, i) => {
        const r = picks[i];
        if (r !== undefined && i !== t) others[id] = r;
      });
      return { purchases, others, targetId: ids[t] };
    });
});

describe("Property 4: Left-out purchases are excluded from stats", () => {
  it("leaving one purchase out changes no figure compared with leaving it unrated", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, others, targetId }) => {
        const unrated = others;
        const leftOut: Ratings = { ...others, [targetId]: "left-out" };
        expect(computeStats(purchases, leftOut)).toEqual(computeStats(purchases, unrated));
        expect(gaugeOrder(purchases, leftOut)).toEqual(gaugeOrder(purchases, unrated));
      }),
      { numRuns: 200 },
    );
  });

  it("leaving out a purchase that was rated removes exactly its contribution", () => {
    const example = (rating: Rating): ReturnType<typeof computeStats> => {
      const purchases = ["a", "b"].map((id, i): Purchase => ({
        id,
        store: id,
        amount: 10 * (i + 1),
        date: "2025-01-01",
        category: "dining",
        isRefund: false,
        needsCategory: false,
        pending: false,
        account: "••42",
      }));
      return computeStats(purchases, { a: "worth-it", b: rating });
    };
    expect(example("left-out").ratedCount).toBe(1);
    expect(example("left-out").rate).toBe(100);
  });
});
