import * as fc from "fast-check";
import { describe, it } from "vitest";
import { chooseFirstReview, eligiblePurchases, selectReviewSet } from "./selectReviewSet";
import type { Purchase, Rating, Ratings } from "./types";

const DISCRETIONARY = new Set(["dining", "shopping", "coffee", "rides", "going-out", "subscriptions", "health"]);
const CATEGORIES = [...DISCRETIONARY, "groceries", "housing", ""];
const DATES = ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04", "2025-02-01", "2024-11-15"];
// Few stores, with case and space variants, so repeats are common.
const STORES = ["Hulu", "hulu ", " HULU", "Amazon", "amazon", "Uber", "Starbucks", "Dead Rabbit", "Target"];
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

const purchasesArb: fc.Arbitrary<Purchase[]> = fc
  .array(
    fc.record({
      date: fc.constantFrom(...DATES),
      store: fc.constantFrom(...STORES),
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
        store: r.store,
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
    kind: fc.constantFrom<"first" | "later">("first", "later"),
  }),
);

const key = (p: Purchase) => p.store.trim().toLowerCase();
const runs = { numRuns: 200 };

describe("Feature: reviews, Property 1: Chosen purchases are eligible and newest first", () => {
  /** **Validates: Requirements 3.1, 3.2, 3.7, 3.8, 6.6** */
  it("every chosen id is eligible, and the order is newest first with ties in list order", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings, kind }) => {
        const result = selectReviewSet(purchases, ratings, DISCRETIONARY, kind);
        const byId = new Map(purchases.map((p, i) => [p.id, { p, i }]));
        if (new Set(result).size !== result.length) return false;
        for (const id of result) {
          const p = byId.get(id)!.p;
          if (p.pending || p.isRefund || p.category === "" || !DISCRETIONARY.has(p.category)) return false;
          if (Object.hasOwn(ratings, id)) return false;
        }
        for (let k = 1; k < result.length; k++) {
          const a = byId.get(result[k - 1])!;
          const b = byId.get(result[k])!;
          if (a.p.date < b.p.date) return false;
          if (a.p.date === b.p.date && a.i > b.i) return false;
        }
        return true;
      }),
      runs,
    );
  });
});

describe("Feature: reviews, Property 2: The First review keeps its size and its rules", () => {
  /** **Validates: Requirements 3.3, 3.5, 3.6** */
  it("has min(5, eligible) purchases, and obeys the strict rules when they can fill five", () => {
    fc.assert(
      fc.property(purchasesArb, (purchases) => {
        const eligible = eligiblePurchases(purchases, {}, DISCRETIONARY);
        const ids = selectReviewSet(purchases, {}, DISCRETIONARY, "first");
        if (ids.length !== Math.min(5, eligible.length)) return false;
        if (chooseFirstReview(eligible, 1).length < 5) return true;
        const chosen = ids.map((id) => purchases.find((p) => p.id === id)!);
        const perCategory = new Map<string, number>();
        for (const p of chosen) perCategory.set(p.category, (perCategory.get(p.category) ?? 0) + 1);
        return (
          new Set(chosen.map(key)).size === chosen.length &&
          [...perCategory.values()].every((n) => n <= 2) &&
          chosen.every((p) => p.category !== "subscriptions")
        );
      }),
      runs,
    );
  });
});

describe("Feature: reviews, Property 3: Relaxing the rules keeps the strict choices", () => {
  /** **Validates: Requirements 3.4** */
  it("each pass keeps the last pass's choices, and only adds when the last pass left room", () => {
    fc.assert(
      fc.property(purchasesArb, (purchases) => {
        const eligible = eligiblePurchases(purchases, {}, DISCRETIONARY);
        const levels = ([1, 2, 3, 4] as const).map((n) => chooseFirstReview(eligible, n));
        for (let n = 1; n < 4; n++) {
          const before = new Set(levels[n - 1]);
          if (!levels[n - 1].every((p) => levels[n].includes(p))) return false;
          if (before.size >= 5 && levels[n].length !== before.size) return false;
        }
        const countCat = (list: Purchase[]) => {
          const m = new Map<string, number>();
          for (const p of list) m.set(p.category, (m.get(p.category) ?? 0) + 1);
          return [...m.values()];
        };
        // Subscriptions only from pass 2, a third in a category only from pass 3, a repeated store only in pass 4.
        if (levels[0].some((p) => p.category === "subscriptions")) return false;
        if (countCat(levels[1]).some((n) => n > 2)) return false;
        if (new Set(levels[2].map(key)).size !== levels[2].length) return false;
        // Subscriptions come in only when fewer than five others fit.
        if (levels[1].some((p) => p.category === "subscriptions") && levels[0].length >= 5) return false;
        return true;
      }),
      runs,
    );
  });
});

describe("Feature: reviews, Property 4: A Later review holds every eligible purchase", () => {
  /** **Validates: Requirements 11.1, 11.2, 11.3, 11.4** */
  it("equals all eligible ids newest first with no limit, and never holds a rated or left out purchase", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings }) => {
        const result = selectReviewSet(purchases, ratings, DISCRETIONARY, "later");
        const expected = eligiblePurchases(purchases, ratings, DISCRETIONARY).map((p) => p.id);
        return (
          JSON.stringify(result) === JSON.stringify(expected) &&
          result.every((id) => !Object.hasOwn(ratings, id))
        );
      }),
      runs,
    );
  });
});
