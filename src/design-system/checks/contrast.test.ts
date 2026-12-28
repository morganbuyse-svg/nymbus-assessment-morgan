import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";

const MIN_RATIO = 4.5;
const passes = (a: string, b: string) => contrast(a, b) >= MIN_RATIO;

const hexColor = fc
  .tuple(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }))
  .map(([r, g, b]) => `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase()}`);

describe("contrast", () => {
  // Feature: design-system, Property 2: Contrast is symmetric, bounded and decides pass or fail correctly
  // **Validates: Requirements 3.1, 3.3**
  it("Feature: design-system, Property 2: symmetric, bounded 1..21, 1 for identical colors, pass exactly at >= 4.5", () => {
    fc.assert(
      fc.property(hexColor, hexColor, (a, b) => {
        const ratio = contrast(a, b);
        expect(ratio).toBeCloseTo(contrast(b, a), 10);
        expect(ratio).toBeGreaterThanOrEqual(1);
        expect(ratio).toBeLessThanOrEqual(21 + 1e-9);
        expect(contrast(a, a)).toBe(1);
        expect(passes(a, b)).toBe(ratio >= MIN_RATIO);
        expect(passes(a, b)).toBe(passes(b, a));
      }),
      { numRuns: 200 },
    );
  });

  it("covers the extremes and the 4.5 boundary", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 10);
    expect(passes("#767676", "#FFFFFF")).toBe(true); // 4.54
    expect(passes("#777777", "#FFFFFF")).toBe(false); // 4.48
  });
});
