import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeStats, gaugeOrder } from "./stats";
import type { Purchase, Rating, Ratings } from "./types";

// Feature: review-and-dashboard, Property 9: Gauge visibility and order
// **Validates: Requirements 10.3, 10.4, 10.5, 10.6, 12.5**

const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

interface Scenario {
  purchases: Purchase[];
  ratings: Ratings;
}

const purchaseArb = (id: string): fc.Arbitrary<Purchase> =>
  fc
    .record({
      cents: fc.integer({ min: 1, max: 200_000 }),
      pending: fc.boolean(),
      isRefund: fc.boolean(),
    })
    .map(({ cents, pending, isRefund }) => ({
      id,
      store: `Store ${id}`,
      amount: cents / 100,
      date: "2025-01-01",
      category: "dining",
      isRefund,
      needsCategory: false,
      pending,
      account: "••42",
    }));

// Sizes 0 to 12 so both sides of the five-rating threshold are common.
const scenarioArb: fc.Arbitrary<Scenario> = fc.integer({ min: 0, max: 12 }).chain((n) => {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  return fc
    .tuple(
      fc.tuple(...ids.map(purchaseArb)),
      fc.tuple(...ids.map(() => fc.option(fc.constantFrom(...RATINGS), { nil: undefined }))),
    )
    .map(([purchases, own]): Scenario => {
      const ratings: Ratings = {};
      ids.forEach((id, i) => {
        const r = own[i];
        if (r) ratings[id] = r;
      });
      return { purchases, ratings };
    });
});

/** Reference: rated purchases are in the list, not pending, not refunds, and worth-it or not-worth-it. */
function rated(s: Scenario): Purchase[] {
  return s.purchases.filter(
    (p) => !p.pending && !p.isRefund && (s.ratings[p.id] === "worth-it" || s.ratings[p.id] === "not-worth-it"),
  );
}

describe("Feature: review-and-dashboard, Property 9: Gauge visibility and order", () => {
  it("shows the rate and gauge exactly at five or more ratings, otherwise counts what is left", () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const n = rated(s).length;
        const stats = computeStats(s.purchases, s.ratings);
        expect(stats.showRate).toBe(n >= 5);
        expect(stats.ratingsLeft).toBe(n >= 5 ? 0 : 5 - n);
      }),
      { numRuns: 200 },
    );
  });

  it("lists every rated purchase once, worth-it first, each group by descending amount", () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const order = gaugeOrder(s.purchases, s.ratings);
        const expected = rated(s);
        expect([...order].sort()).toEqual(expected.map((p) => p.id).sort());
        expect(new Set(order).size).toBe(order.length);

        const byId = new Map(s.purchases.map((p) => [p.id, p]));
        const worthFlags = order.map((id) => s.ratings[id] === "worth-it");
        // Worth-it pieces all come before not-worth-it pieces.
        const firstNot = worthFlags.indexOf(false);
        if (firstNot !== -1) expect(worthFlags.slice(firstNot).some(Boolean)).toBe(false);
        // Within each group, amounts never increase.
        for (let i = 1; i < order.length; i++) {
          if (s.ratings[order[i]] === s.ratings[order[i - 1]]) {
            expect(byId.get(order[i])!.amount).toBeLessThanOrEqual(byId.get(order[i - 1])!.amount);
          }
        }
        // The stats gauge uses the same order.
        expect(computeStats(s.purchases, s.ratings).gauge.map((g) => g.id)).toEqual(order);
      }),
      { numRuns: 200 },
    );
  });

  it("gives pieces that touch, start at 0 and end at 100, so widths sum to 100", () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const { gauge } = computeStats(s.purchases, s.ratings);
        if (gauge.length === 0) return;
        expect(gauge[0].start).toBe(0);
        expect(gauge[gauge.length - 1].end).toBe(100);
        let total = 0;
        gauge.forEach((g, i) => {
          expect(g.end).toBeGreaterThanOrEqual(g.start);
          if (i > 0) expect(g.start).toBeCloseTo(gauge[i - 1].end, 9);
          total += g.end - g.start;
        });
        expect(Math.abs(total - 100)).toBeLessThan(1e-9);
      }),
      { numRuns: 200 },
    );
  });
});
