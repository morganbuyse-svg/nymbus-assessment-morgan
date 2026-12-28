import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import type { Purchase, Rating, Ratings } from "./types";

// Feature: dashboard, Property 1: Only counted purchases are summed
// **Validates: Requirements 2.1, 2.2, 2.3, 2.6**

const RUNS = { numRuns: 100 };
const CATEGORIES = ["dining", "coffee", "shopping", "rides", "subscriptions", "groceries", "travel", "pets", "books", "games", ""];
const ratingArb = fc.constantFrom<Rating>("worth-it", "not-worth-it", "left-out");

const purchaseArb = (i: number): fc.Arbitrary<Purchase> =>
  fc
    .record({
      cents: fc.integer({ min: 1, max: 1_000_000 }),
      category: fc.constantFrom(...CATEGORIES),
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

const scenarioArb = fc.integer({ min: 0, max: 20 }).chain((n) =>
  fc.record({
    purchases: fc.tuple(...Array.from({ length: n }, (_, i) => purchaseArb(i))),
    ratings: fc.array(fc.option(ratingArb, { nil: undefined }), { minLength: n, maxLength: n }),
    // Ratings for ids that are not in the list must change nothing.
    strays: fc.array(fc.constantFrom<Rating>("worth-it", "not-worth-it"), { maxLength: 3 }),
    discretionary: fc.subarray(CATEGORIES),
  }),
);

const build = (purchases: Purchase[], ratings: Ratings, discretionary: string[]) =>
  buildDashboard({ purchases, ratings, ratingOrder: [], discretionary: new Set(discretionary), today: "2025-01-15" });

describe("Feature: dashboard, Property 1: Only counted purchases are summed", () => {
  it("sums only counted purchases, and the pieces add up", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings: list, strays, discretionary }) => {
        const ratings: Ratings = {};
        purchases.forEach((p, i) => {
          const r = list[i];
          if (r) ratings[p.id] = r;
        });
        strays.forEach((r, i) => (ratings[`stray${i}`] = r));

        let worth = 0;
        let notWorth = 0;
        let count = 0;
        for (const p of purchases) {
          const r = ratings[p.id];
          if (p.pending || p.isRefund || (r !== "worth-it" && r !== "not-worth-it")) continue;
          const cents = Math.round(p.amount * 100);
          count++;
          if (r === "worth-it") worth += cents;
          else notWorth += cents;
        }

        const m = build(purchases, ratings, discretionary);
        expect(m.ratedCents).toBe(worth + notWorth);
        expect(m.worthCents).toBe(worth);
        expect(m.notWorthCents).toBe(notWorth);
        expect(m.worthCents + m.notWorthCents).toBe(m.ratedCents);
        expect(m.worthCents).toBeGreaterThanOrEqual(0);
        expect(m.notWorthCents).toBeGreaterThanOrEqual(0);
        expect(m.ratingCount).toBe(count);
        expect(m.hasRatings).toBe(count > 0);
        // The Ring pieces add up to the same totals.
        expect(m.ringTotals.reduce((s, t) => s + t.worthCents, 0)).toBe(worth);
        expect(m.ringTotals.reduce((s, t) => s + t.notWorthCents, 0)).toBe(notWorth);
      }),
      RUNS,
    );
  });

  it("is unchanged when non-counted purchases are removed", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings: list, discretionary }) => {
        const ratings: Ratings = {};
        purchases.forEach((p, i) => {
          const r = list[i];
          if (r) ratings[p.id] = r;
        });
        const isCounted = (p: Purchase) =>
          !p.pending && !p.isRefund && (ratings[p.id] === "worth-it" || ratings[p.id] === "not-worth-it");
        const full = build(purchases, ratings, discretionary);
        const onlyCounted = build(purchases.filter(isCounted), ratings, discretionary);
        expect(full.ratedCents).toBe(onlyCounted.ratedCents);
        expect(full.worthCents).toBe(onlyCounted.worthCents);
        expect(full.notWorthCents).toBe(onlyCounted.notWorthCents);
        expect(full.ringTotals).toEqual(onlyCounted.ringTotals);
        expect(full.categoryCount).toBe(onlyCounted.categoryCount);
      }),
      RUNS,
    );
  });
});
