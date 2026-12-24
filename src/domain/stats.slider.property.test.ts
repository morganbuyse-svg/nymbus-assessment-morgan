import * as fc from "fast-check";
import { describe, it } from "vitest";
import { sliderLabel } from "./stats";
import type { Purchase, Rating } from "./types";

// Feature: review-and-dashboard, Property 12: Gauge spoken value
// **Validates: Requirements 12.9**

const WORDS: Record<Rating, string> = {
  "worth-it": "worth it",
  "not-worth-it": "not worth it",
  "left-out": "left out",
};

const withCommas = (n: number): string => {
  const [whole, cents] = n.toFixed(2).split(".");
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
};

describe("Feature: review-and-dashboard, Property 12", () => {
  it("sliderLabel has the store, the amount as $x.xx and the rating in words", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 30 }),
        fc.integer({ min: 1, max: 10_000_000 }),
        fc.constantFrom<Rating>("worth-it", "not-worth-it", "left-out"),
        (store, cents, rating) => {
          const p: Purchase = {
            id: "a",
            store,
            amount: cents / 100,
            date: "2025-01-01",
            category: "dining",
            isRefund: false,
            needsCategory: false,
            pending: false,
            account: "••42",
          };
          const label = sliderLabel(p, rating);
          return (
            label.includes(store) &&
            label.includes(withCommas(p.amount)) &&
            /\$[\d,]+\.\d{2}/.test(label) &&
            label.endsWith(WORDS[rating])
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
