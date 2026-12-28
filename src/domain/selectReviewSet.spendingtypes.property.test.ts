import * as fc from "fast-check";
import { describe, it } from "vitest";
import { selectReviewSet } from "./selectReviewSet";
import type { Purchase, Rating, Ratings } from "./types";

const CATEGORIES = ["dining", "shopping", "coffee", "rides", "going-out", "health", "travel", "groceries", "housing", ""];
const DATES = ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04", "2025-02-01", "2025-03-15"];
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

const purchasesArb: fc.Arbitrary<Purchase[]> = fc
  .array(
    fc.record({
      date: fc.constantFrom(...DATES),
      amount: fc.oneof(fc.integer({ min: 1, max: 50000 }), fc.integer({ min: -50000, max: -1 })).map((c) => c / 100),
      category: fc.constantFrom(...CATEGORIES),
      pending: fc.boolean(),
    }),
    { maxLength: 30 },
  )
  .map((rows) =>
    rows.map(
      (r, i): Purchase => ({
        id: `p${i}`,
        store: `Store ${i}`,
        amount: r.amount,
        date: r.date,
        category: r.category,
        isRefund: r.amount < 0,
        needsCategory: r.category === "",
        pending: r.pending,
        account: "••42",
      }),
    ),
  );

const scenarioArb = purchasesArb.chain((purchases) =>
  fc.record({
    purchases: fc.constant(purchases),
    ratings: fc
      .array(fc.tuple(fc.constantFrom(...purchases.map((p) => p.id), "unknown"), fc.constantFrom(...RATINGS)), {
        maxLength: 15,
      })
      .map((pairs) => Object.fromEntries(pairs) as Ratings),
    types: fc.subarray(CATEGORIES.filter((c) => c !== ""), { minLength: 0 }),
    kind: fc.constantFrom<"first" | "later">("first", "later"),
  }),
);

const oneTypeArb = purchasesArb.chain((purchases) =>
  fc.record({
    purchases: fc.constant(purchases),
    ratings: fc
      .array(fc.tuple(fc.constantFrom(...purchases.map((p) => p.id), "unknown"), fc.constantFrom(...RATINGS)), {
        maxLength: 15,
      })
      .map((pairs) => Object.fromEntries(pairs) as Ratings),
    type: fc.constantFrom(...CATEGORIES.filter((c) => c !== "")),
    kind: fc.constantFrom<"first" | "later">("first", "later"),
  }),
);

describe("Feature: getting-started, Property 4: Spending types drive the review", () => {
  /** **Validates: Requirements 4.8, 6.1** */
  it("only returns purchases whose category is in the chosen spending types", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings, types, kind }) => {
        const set = new Set(types);
        const byId = new Map(purchases.map((p) => [p.id, p]));
        return selectReviewSet(purchases, ratings, set, kind).every((id) => set.has(byId.get(id)!.category));
      }),
      { numRuns: 200 },
    );
  });

  /** **Validates: Requirements 4.8, 6.1** */
  it("with exactly one type, every member is of that type and the set has min(5, eligible) purchases (first) or every eligible one (later)", () => {
    fc.assert(
      fc.property(oneTypeArb, ({ purchases, ratings, type, kind }) => {
        const result = selectReviewSet(purchases, ratings, new Set([type]), kind);
        const byId = new Map(purchases.map((p) => [p.id, p]));
        const eligible = purchases.filter(
          (p) => !p.pending && !p.isRefund && p.category === type && !Object.hasOwn(ratings, p.id),
        );
        return result.every((id) => byId.get(id)!.category === type) && result.length === (kind === "later" ? eligible.length : Math.min(5, eligible.length));
      }),
      { numRuns: 200 },
    );
  });
});
