// Feature: getting-started, Property 1: Start screen follows the record
// **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 5.2**
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DISCRETIONARY } from "../domain/categories";
import { currentScreen } from "../domain/screen";
import type { Purchase, ReviewState } from "../domain/types";
import type { SetupRecord } from "./record";
import { startScreen } from "./route";

const idArb = fc.constantFrom("a", "b", "c", "d", "e", "f");
const recordArb: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(1 as const),
  introDone: fc.boolean(),
  values: fc.uniqueArray(idArb, { maxLength: 5 }),
  spendingTypes: fc.uniqueArray(idArb, { maxLength: 6 }),
  source: fc.constantFrom(null, "sample" as const, "bank" as const),
  importDone: fc.boolean(),
  lastWeekCount: fc.constantFrom(null, 0, 3),
  motionPaused: fc.boolean(),
});
const reviewArb: fc.Arbitrary<ReviewState> = fc.record({
  firstReviewDone: fc.boolean(),
  ratings: fc.constant({}),
  review: fc.option(
    fc.record({
      ids: fc.uniqueArray(idArb, { maxLength: 5 }),
      kind: fc.constantFrom("first" as const, "later" as const),
      cursor: fc.nat(5),
    }),
    { nil: null },
  ),
  niceJobPending: fc.boolean(),
  selectedId: fc.constant(null),
});
const purchaseArb: fc.Arbitrary<Purchase> = fc.record({
  id: idArb,
  store: fc.constant("Shop"),
  amount: fc.integer({ min: 1, max: 100 }),
  date: fc.constant("2025-01-10"),
  category: fc.constantFrom("Dining", "Groceries", ""),
  isRefund: fc.constant(false),
  needsCategory: fc.constant(false),
  pending: fc.boolean(),
  account: fc.constant("••42"),
}) as fc.Arbitrary<Purchase>;
const purchasesArb = fc.uniqueArray(purchaseArb, { maxLength: 6, selector: (p) => p.id });

describe("Feature: getting-started, Property 1", () => {
  it("returns the first screen the record still needs, and never intro once done", () => {
    fc.assert(
      fc.property(recordArb, reviewArb, fc.boolean(), purchasesArb, (rec, review, available, purchases) => {
        const got = startScreen(rec, review, { available }, purchases);
        let want: string;
        if (!rec.introDone) want = "1.1";
        else if (rec.spendingTypes.length === 0) want = "2.1";
        else if (rec.values.length === 0) want = "2.2";
        else if (rec.source === null) want = "07";
        else if (!rec.importDone) want = "08";
        else if (review.review === null && !review.firstReviewDone) want = "09";
        else want = currentScreen(review, purchases, DISCRETIONARY);
        expect(got).toBe(want);
        if (rec.introDone) expect(got).not.toBe("1.1");
      }),
      { numRuns: 200 },
    );
  });
});
