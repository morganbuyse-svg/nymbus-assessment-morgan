import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeStats, formatDollars, HAPPILY_SPEND_TEXT, NOTHING_WORTH_IT_TEXT, totalCopy } from "./stats";
import type { Purchase, Rating, Ratings } from "./types";

// Feature: review-and-dashboard, Property 8: Stats match a reference model
// **Validates: Requirements 7.9, 10.2, 10.7, 10.9, 11.1, 11.2, 11.3, 12.7**

const CATEGORIES = ["dining", "shopping", "coffee", "rides", "groceries", ""];
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

interface Scenario {
  purchases: Purchase[];
  ratings: Ratings;
}

const purchaseArb = (id: string): fc.Arbitrary<Purchase> =>
  fc.record({
    cents: fc.integer({ min: 1, max: 200_000 }),
    category: fc.constantFrom(...CATEGORIES),
    pending: fc.boolean(),
    isRefund: fc.boolean(),
  }).map(({ cents, category, pending, isRefund }) => ({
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

const scenarioArb: fc.Arbitrary<Scenario> = fc
  .integer({ min: 0, max: 20 })
  .chain((n) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    return fc.tuple(
      fc.tuple(...ids.map(purchaseArb)),
      // A rating (or none) for each purchase, plus ratings for ids not in the list.
      fc.tuple(...ids.map(() => fc.option(fc.constantFrom(...RATINGS), { nil: undefined }))),
      fc.array(fc.tuple(fc.constantFrom("gone1", "gone2", "gone3"), fc.constantFrom(...RATINGS))),
    ).map(([purchases, own, extra]): Scenario => {
      const ratings: Ratings = {};
      ids.forEach((id, i) => {
        const r = own[i];
        if (r) ratings[id] = r;
      });
      for (const [id, r] of extra) ratings[id] = r;
      return { purchases, ratings };
    });
  });

/** Plain reference model, in integer cents, with BigInt rounding. */
function reference(purchases: Purchase[], ratings: Ratings) {
  const rated = purchases
    .filter((p) => !p.pending && !p.isRefund && (ratings[p.id] === "worth-it" || ratings[p.id] === "not-worth-it"))
    .map((p) => ({ category: p.category, cents: Math.round(p.amount * 100), worth: ratings[p.id] === "worth-it" }));
  const sum = (xs: { cents: number }[]) => xs.reduce((s, x) => s + x.cents, 0);
  const halfUp = (num: number, den: number) => Number((2n * BigInt(num) + BigInt(den)) / (2n * BigInt(den)));
  const ratedCents = sum(rated);
  const worthCents = sum(rated.filter((x) => x.worth));
  const categories = new Map<string, { rated: number; worth: number }>();
  for (const x of rated) {
    const c = categories.get(x.category) ?? { rated: 0, worth: 0 };
    c.rated += x.cents;
    if (x.worth) c.worth += x.cents;
    categories.set(x.category, c);
  }
  return {
    ratedCount: rated.length,
    worthItCount: rated.filter((x) => x.worth).length,
    ratedCents,
    worthCents,
    rate: ratedCents > 0 ? halfUp(100 * worthCents, ratedCents) : null,
    total: halfUp(worthCents, 100),
    rows: new Map([...categories].map(([k, c]) => [k, halfUp(100 * c.worth, c.rated)] as const)),
    categoryRated: new Map([...categories].map(([k, c]) => [k, c.rated] as const)),
  };
}

function expectMatchesReference(purchases: Purchase[], ratings: Ratings) {
  const s = computeStats(purchases, ratings);
  const ref = reference(purchases, ratings);

  expect(s.ratedCount).toBe(ref.ratedCount);
  expect(s.worthItCount).toBe(ref.worthItCount);
  expect(Math.round(s.ratedAmount * 100)).toBe(ref.ratedCents);
  expect(Math.round(s.worthItAmount * 100)).toBe(ref.worthCents);
  expect(s.rate).toBe(ref.rate);
  expect(s.total).toBe(ref.total);

  // One row per category with a rated purchase, each with the reference percent.
  expect(s.rows.length).toBe(ref.rows.size);
  for (const row of s.rows) expect(row.percent).toBe(ref.rows.get(row.category));
  expect(new Set(s.rows.map((r) => r.category))).toEqual(new Set(ref.rows.keys()));
  // Largest rated amount first.
  const amounts = s.rows.map((r) => ref.categoryRated.get(r.category) ?? 0);
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a));

  // Total card: no number exactly when something is rated and nothing is worth it.
  const copy = totalCopy(s);
  const nothingWorthIt = ref.ratedCount >= 1 && ref.worthItCount === 0;
  expect(copy.amount === null).toBe(nothingWorthIt);
  expect(copy.text).toBe(nothingWorthIt ? NOTHING_WORTH_IT_TEXT : HAPPILY_SPEND_TEXT);
  if (!nothingWorthIt) expect(copy.amount).toBe(formatDollars(ref.total));
  return s;
}

describe("Feature: review-and-dashboard, Property 8: Stats match a reference model", () => {
  it("computeStats and totalCopy equal the reference model", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings }) => {
        expectMatchesReference(purchases, ratings);
      }),
      { numRuns: 200 },
    );
  });

  it("after changing one rating, stats equal stats recomputed from the final ratings alone", () => {
    fc.assert(
      fc.property(
        scenarioArb,
        fc.nat(),
        fc.constantFrom<Rating>(...RATINGS),
        ({ purchases, ratings }, pick, next) => {
          fc.pre(purchases.length > 0);
          const id = purchases[pick % purchases.length].id;
          const changed: Ratings = { ...ratings, [id]: next };
          const afterChange = computeStats(purchases, changed);
          // Final ratings rebuilt from scratch, in reverse insertion order.
          const rebuilt: Ratings = {};
          for (const key of Object.keys(changed).reverse()) rebuilt[key] = changed[key];
          expect(afterChange).toEqual(computeStats(purchases, rebuilt));
          expectMatchesReference(purchases, changed);
        },
      ),
      { numRuns: 200 },
    );
  });
});
