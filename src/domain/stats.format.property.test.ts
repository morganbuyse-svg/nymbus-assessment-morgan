import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatDollars, formatMoney } from "./money";

// Feature: design-system, Property 5: Dollar formats have the right number of decimals
// **Validates: Requirements 12.2**

const amountArb = fc.double({ min: -1_000_000, max: 1_000_000, noNaN: true, noDefaultInfinity: true });

function readBack(text: string): number {
  return Number(text.replace(/[^0-9.\-]/g, ""));
}

describe("Feature: design-system, Property 5: Dollar formats have the right number of decimals", () => {
  it("whole-dollar format has no decimal point and reads back within 0.5", () => {
    fc.assert(
      fc.property(amountArb, (amount) => {
        const text = formatDollars(amount);
        expect(text).not.toContain(".");
        expect(Math.abs(readBack(text) - amount)).toBeLessThanOrEqual(0.5 + 1e-9);
      }),
      { numRuns: 100 },
    );
  });

  it("cents format has exactly two digits after the decimal point and reads back within half a cent", () => {
    fc.assert(
      fc.property(amountArb, (amount) => {
        const text = formatMoney(amount);
        expect(text).toMatch(/\.\d{2}$/);
        expect(text.match(/\./g)).toHaveLength(1);
        expect(Math.abs(readBack(text) - amount)).toBeLessThanOrEqual(0.005 + 1e-9);
      }),
      { numRuns: 100 },
    );
  });
});
