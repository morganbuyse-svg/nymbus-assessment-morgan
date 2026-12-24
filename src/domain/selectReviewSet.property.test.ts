import * as fc from "fast-check";
import { describe, it } from "vitest";
import { selectReviewSet } from "./selectReviewSet";
import type { Purchase, Rating, Ratings } from "./types";

const DISCRETIONARY = new Set(["dining", "shopping", "coffee", "rides", "going-out", "health", "travel"]);
const CATEGORIES = [...DISCRETIONARY, "groceries", "housing", ""];
const DATES = ["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04", "2025-01-05", "2025-02-01", "2025-03-15"];
const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

/** Purchases with unique ids, dates drawn from a small pool so ties are common. */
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
    rows.map((r, i): Purchase => ({
      id: `p${i}`,
      store: `Store ${i}`,
      amount: r.amount,
      date: r.date,
      category: r.category,
      isRefund: r.amount < 0,
      needsCategory: r.category === "",
      pending: r.pending,
      account: "••42",
    })),
  );

/** A rating map over some purchase ids, plus ids that match no purchase. */
const ratingsFor = (purchases: Purchase[]): fc.Arbitrary<Ratings> =>
  fc
    .array(fc.tuple(fc.constantFrom(...purchases.map((p) => p.id), "unknown"), fc.constantFrom(...RATINGS)), {
      maxLength: 15,
    })
    .map((pairs) => Object.fromEntries(pairs) as Ratings);

const scenarioArb = purchasesArb.chain((purchases) =>
  fc.record({
    purchases: fc.constant(purchases),
    ratings: ratingsFor(purchases.length ? purchases : [{ id: "none" } as Purchase]),
    kind: fc.constantFrom<"first" | "later">("first", "later"),
  }),
);

/** Simple reference model: rank by (date desc, input index), then pick. */
function reference(purchases: Purchase[], ratings: Ratings, kind: "first" | "later"): string[] {
  const ranked = purchases
    .map((p, index) => ({ p, index }))
    .filter(({ p }) => !p.pending && !p.isRefund && p.category !== "" && DISCRETIONARY.has(p.category) && !Object.hasOwn(ratings, p.id))
    .sort((a, b) => (a.p.date === b.p.date ? a.index - b.index : a.p.date < b.p.date ? 1 : -1));
  if (kind === "later") return ranked.slice(0, 5).map((r) => r.p.id);
  const leaders = ranked.filter((r) => ranked.find((o) => o.p.category === r.p.category) === r).slice(0, 5);
  const rest = ranked.filter((r) => !leaders.includes(r));
  const picked = [...leaders, ...rest.slice(0, 5 - leaders.length)];
  return ranked.filter((r) => picked.includes(r)).map((r) => r.p.id);
}

describe("Feature: review-and-dashboard, Property 1: Review set selection", () => {
  /** **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 10.8, 13.2, 13.3** */
  it("matches the reference model and satisfies the eligibility, order and size rules", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings, kind }) => {
        const result = selectReviewSet(purchases, ratings, DISCRETIONARY, kind);
        const expected = reference(purchases, ratings, kind);
        if (JSON.stringify(result) !== JSON.stringify(expected)) return false;

        const byId = new Map(purchases.map((p, i) => [p.id, { p, i }]));
        const eligible = purchases.filter(
          (p) => !p.pending && !p.isRefund && p.category !== "" && DISCRETIONARY.has(p.category) && !Object.hasOwn(ratings, p.id),
        );
        if (result.length !== Math.min(5, eligible.length)) return false;
        if (new Set(result).size !== result.length) return false;
        for (const id of result) {
          const p = byId.get(id)!.p;
          if (p.pending || p.isRefund || p.category === "" || !DISCRETIONARY.has(p.category) || Object.hasOwn(ratings, id)) return false;
        }
        for (let k = 1; k < result.length; k++) {
          const a = byId.get(result[k - 1])!;
          const b = byId.get(result[k])!;
          if (a.p.date < b.p.date) return false;
          if (a.p.date === b.p.date && a.i > b.i) return false;
        }
        if (kind === "first") {
          const distinctAvailable = new Set(eligible.map((p) => p.category)).size;
          const distinctChosen = new Set(result.map((id) => byId.get(id)!.p.category)).size;
          if (distinctChosen !== Math.min(5, distinctAvailable)) return false;
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });
});
