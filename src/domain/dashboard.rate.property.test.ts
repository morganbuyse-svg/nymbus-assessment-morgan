import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { percentOf } from "./money";
import type { Purchase, Rating, Ratings } from "./types";

// Feature: dashboard, Property 2: The rate matches the integer reference
// **Validates: Requirements 2.4, 2.5, 5.8**

const RUNS = { numRuns: 200 };
const ratingArb = fc.constantFrom<Rating>("worth-it", "not-worth-it", "left-out");

// Amounts may be $0.00, so a counted set can have Rated_Money of zero.
const purchaseArb = (i: number): fc.Arbitrary<Purchase> =>
  fc
    .record({
      cents: fc.oneof({ weight: 1, arbitrary: fc.constant(0) }, { weight: 4, arbitrary: fc.integer({ min: 1, max: 1_000_000 }) }),
      pending: fc.boolean(),
      isRefund: fc.boolean(),
    })
    .map((r) => ({
      id: `p${i}`,
      store: `Store ${i % 3}`,
      amount: r.cents / 100,
      date: "2025-01-10",
      category: "dining",
      isRefund: r.isRefund,
      needsCategory: false,
      pending: r.pending,
      account: "••42",
    }));

const scenarioArb = fc.integer({ min: 0, max: 20 }).chain((n) =>
  fc.record({
    purchases: fc.tuple(...Array.from({ length: n }, (_, i) => purchaseArb(i))),
    ratings: fc.array(fc.option(ratingArb, { nil: undefined }), { minLength: n, maxLength: n }),
  }),
);

/** The rate as the screen reads it: absent without a Counted_Purchase, 0 when the counted set is all $0.00. */
function rateOf(m: ReturnType<typeof buildDashboard>): number | null {
  if (!m.hasRatings) return null;
  return m.ratedCents > 0 ? percentOf(m.worthCents, m.ratedCents) : 0;
}

describe("Feature: dashboard, Property 2: The rate matches the integer reference", () => {
  it("equals the integer reference, stays within 0 to 100, and is absent exactly without a counted purchase", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings: list }) => {
        const ratings: Ratings = {};
        purchases.forEach((p, i) => {
          const r = list[i];
          if (r) ratings[p.id] = r;
        });
        const m = buildDashboard({ purchases, ratings, ratingOrder: [], discretionary: new Set(), today: "2025-01-15" });

        const counted = purchases.filter(
          (p) => !p.pending && !p.isRefund && (ratings[p.id] === "worth-it" || ratings[p.id] === "not-worth-it"),
        );
        const rate = rateOf(m);

        // Absent exactly when there is no Counted_Purchase.
        expect(rate === null).toBe(counted.length === 0);
        expect(m.hasRatings).toBe(counted.length > 0);

        if (rate !== null) {
          const W = m.worthCents;
          const R = m.ratedCents;
          expect(rate).toBeGreaterThanOrEqual(0);
          expect(rate).toBeLessThanOrEqual(100);
          if (R > 0) expect(rate).toBe(Math.floor((200 * W + R) / (2 * R)));
          else expect(rate).toBe(0);
        }
      }),
      RUNS,
    );
  });

  it("gives 0% for a counted set that is all $0.00", () => {
    const p: Purchase = {
      id: "z", store: "Free", amount: 0, date: "2025-01-10", category: "dining",
      isRefund: false, needsCategory: false, pending: false, account: "••42",
    };
    const m = buildDashboard({ purchases: [p], ratings: { z: "worth-it" }, ratingOrder: [], discretionary: new Set(), today: "2025-01-15" });
    expect(m.hasRatings).toBe(true);
    expect(m.ratedCents).toBe(0);
    expect(rateOf(m)).toBe(0);
  });
});
