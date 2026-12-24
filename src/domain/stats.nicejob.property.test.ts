import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeStats, niceJobCopy } from "./stats";
import type { Purchase, Rating, Ratings } from "./types";
// Feature: review-and-dashboard, Property 10: Nice job copy
// **Validates: Requirements 8.2, 8.3, 8.4, 8.5, 8.6**

const RATINGS: Rating[] = ["worth-it", "not-worth-it", "left-out"];

interface Item {
  cents: number;
  rating: Rating;
}

const itemsArb = fc.array(
  fc.record({
    cents: fc.integer({ min: 1, max: 5_000_000 }),
    rating: fc.constantFrom(...RATINGS),
  }),
  { minLength: 1, maxLength: 30 },
);

// Only left-out items: covers the "every purchase left out" case (8.6) often.
const allLeftOutArb = fc.array(
  fc.record({ cents: fc.integer({ min: 1, max: 5_000_000 }), rating: fc.constant<Rating>("left-out") }),
  { minLength: 1, maxLength: 30 },
);

function build(items: Item[]) {
  const ratings: Ratings = {};
  const purchases: Purchase[] = items.map((it, i) => {
    const id = `p${i}`;
    ratings[id] = it.rating;
    return {
      id,
      store: `Store ${i}`,
      amount: it.cents / 100,
      date: "2025-01-01",
      category: "dining",
      isRefund: false,
      needsCategory: false,
      pending: false,
      account: "••42",
    };
  });
  return { purchases, ratings };
}

function dollars(cents: number): string {
  const whole = Math.floor((cents + 50) / 100);
  return `$${whole.toLocaleString("en-US")}`;
}

function check(items: Item[]) {
  const { purchases, ratings } = build(items);
  const copy = niceJobCopy(computeStats(purchases, ratings), items.length);
  const worth = items.filter((i) => i.rating === "worth-it");
  if (worth.length >= 1) {
    const n = worth.length;
    const cents = worth.reduce((s, i) => s + i.cents, 0);
    expect(copy.badge).toBe(`${n} ${n === 1 ? "purchase" : "purchases"} worth it to you`);
    expect(copy.badgeNumber).toBe(n);
    expect(copy.heading).toBe(`Nice job! ${dollars(cents)} went to things you value.`);
  } else {
    const n = items.length;
    expect(copy.badge).toBe(`${n} ${n === 1 ? "purchase" : "purchases"} reviewed`);
    expect(copy.badgeNumber).toBe(n);
    expect(copy.heading).toBe("Nice job! You're getting clear on what's worth it to you.");
  }
}

describe("Feature: review-and-dashboard, Property 10: Nice job copy", () => {
  it("follows the badge and heading rules for any first review result", () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        check(items);
      }),
      { numRuns: 200 },
    );
  });

  it("uses the reviewed copy when every purchase was left out", () => {
    fc.assert(
      fc.property(allLeftOutArb, (items) => {
        check(items);
        const { purchases, ratings } = build(items);
        const copy = niceJobCopy(computeStats(purchases, ratings), items.length);
        expect(copy.badge).toBe(`${items.length} ${items.length === 1 ? "purchase" : "purchases"} reviewed`);
      }),
      { numRuns: 100 },
    );
  });
});
