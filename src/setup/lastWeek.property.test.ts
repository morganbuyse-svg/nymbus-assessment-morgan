// Feature: getting-started, Property 7: Last week count
// **Validates: Requirements 11.5, 11.11**
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Purchase } from "../domain/types";
import { lastWeekCount, lastWeekHeading } from "./lastWeek";

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE = Date.UTC(2024, 0, 1) / DAY_MS;
const iso = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

const purchaseArb = (todayDay: number) =>
  fc.record({
    offset: fc.integer({ min: -12, max: 4 }),
    pending: fc.boolean(),
    isRefund: fc.boolean(),
  }).map(
    ({ offset, pending, isRefund }, ) =>
      ({
        id: "x",
        store: "Store",
        amount: isRefund ? -5 : 5,
        date: iso(todayDay + offset),
        category: "dining",
        isRefund,
        needsCategory: false,
        pending,
        account: "••42",
      }) as unknown as Purchase,
  );

describe("Feature: getting-started, Property 7", () => {
  it("counts non-pending, non-refund purchases dated today-6..today; singular only at 1", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1500 }).chain((d) =>
          fc.tuple(fc.constant(d), fc.array(purchaseArb(BASE + d), { maxLength: 30 })),
        ),
        ([d, purchases]) => {
          const todayDay = BASE + d;
          const expected = purchases.filter((p) => {
            const day = Date.parse(p.date) / DAY_MS;
            return !p.pending && !p.isRefund && day >= todayDay - 6 && day <= todayDay;
          }).length;
          const count = lastWeekCount(purchases, iso(todayDay));
          expect(count).toBe(expected);
          const heading = lastWeekHeading(count);
          expect(heading.startsWith("1 purchase last week")).toBe(count === 1);
          expect(/\bpurchases\b/.test(heading)).toBe(count !== 1);
        },
      ),
      { numRuns: 200 },
    );
  });
});
