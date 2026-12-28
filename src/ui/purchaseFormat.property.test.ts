import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { maskPurchase } from "../../server/mask";
import { formatListAmount } from "./purchaseFormat";
// Feature: design-system, Property 5: Dollar formats have the right number of decimals
// **Validates: Requirements 12.2**
// Whole dollars and cents are covered in src/domain/stats.format.property.test.ts.
// This file covers the list amount (refund plus sign) and the account format.
describe("Feature: design-system, Property 5: list amounts and accounts", () => {
  it("list amounts show two decimals, and refunds start with a plus sign", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.boolean(),
        (magnitude, isRefund) => {
          const amount = isRefund ? -magnitude : magnitude;
          const text = formatListAmount({ amount, isRefund });
          expect(text).toMatch(/^\+?\$\d+\.\d{2}$/);
          expect(text.startsWith("+")).toBe(isRefund);
        },
      ),
      { numRuns: 100 },
    );
  });
  it("accounts that leave the masking gate appear only as ••42 or empty", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9]{1,8}$/), (mask) => {
        const out = maskPurchase({
          id: "x", store: "Shop", amount: 5, date: "2026-12-01", pending: false, accountMask: mask,
        });
        expect(out?.account ?? "").toMatch(/^(••\d{2})?$/u);
      }),
      { numRuns: 100 },
    );
  });
});
