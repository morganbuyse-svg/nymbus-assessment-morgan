import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { monthLine, sessionFill, sessionWords, stepFills, stepWords } from "./reviewPosition";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

describe("reviewPosition", () => {
  // Feature: reviews, Property 15: Progress fills match the position
  // **Validates: Requirements 4.4, 12.2**
  it("Property 15: step fills are 1 before, 0.5 at and 0 after the position, and sum to position - 0.5", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 40 }).chain((t) => fc.tuple(fc.integer({ min: 1, max: t }), fc.constant(t))), ([pos, total]) => {
        const fills = stepFills(pos, total);
        expect(fills).toHaveLength(total);
        fills.forEach((f, i) => expect(f).toBe(i < pos - 1 ? 1 : i === pos - 1 ? 0.5 : 0));
        expect(fills.reduce((a, b) => a + b, 0)).toBeCloseTo(pos - 0.5, 10);
        expect(stepWords(pos, total)).toBe(`Purchase ${pos} of ${total}`);
      }),
      { numRuns: 100 },
    );
  });

  it("Property 15: session fill is (reviewed + 0.5) / total, in 0..1, and never shrinks", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 500 }), fc.integer({ min: 1, max: 500 }), (reviewed, total) => {
        const f = sessionFill(reviewed, total);
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThanOrEqual(1);
        expect(f).toBeCloseTo(Math.min(1, (reviewed + 0.5) / total), 10);
        expect(sessionFill(reviewed + 1, total)).toBeGreaterThanOrEqual(f);
        expect(sessionWords(reviewed, total)).toBe(`${reviewed} of ${total} reviewed`);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: reviews, Property 16: The month line does not depend on the time zone
  // **Validates: Requirements 12.3, 12.5**
  // Run this file with TZ set to far-apart zones (Pacific/Kiritimati, Pacific/Pago_Pago, UTC) in separate runs.
  it("Property 16: the month line names the month written in the text", () => {
    const dateText = fc
      .tuple(fc.integer({ min: 2000, max: 2099 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
      .map(([y, m, d]) => ({ text: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, month: m }));
    fc.assert(
      fc.property(dateText, fc.integer({ min: 1, max: 99 }), fc.integer({ min: 1, max: 99 }), ({ text, month }, pos, total) => {
        expect(monthLine(text, pos, total)).toBe(`${MONTHS[month - 1]} · ${pos} of ${total}`);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the examples from the design", () => {
    expect(monthLine("2026-12-01", 1, 17)).toBe("December · 1 of 17");
    expect(monthLine("2026-01-01", 2, 3)).toBe("January · 2 of 3");
    expect(stepFills(2, 3)).toEqual([1, 0.5, 0]);
    expect(sessionWords(2, 17)).toBe("2 of 17 reviewed");
  });
});
