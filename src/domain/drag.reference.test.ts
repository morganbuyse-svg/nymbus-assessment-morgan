import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { classifyDrag, shapeTransform } from "./drag";

/**
 * Feature: reviews, Property 8: Drags are classified as the reference says
 * **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.8**
 */
const helpersPath = "../../design-reference/helpers.js";
const edge = [-1000, -91, -90, -89, -81, -80, -79, 0, 79, 80, 81, 89, 90, 91, 1000];
const dist = fc.oneof(fc.integer({ min: -400, max: 400 }), fc.double({ min: -400, max: 400, noNaN: true }), fc.constantFrom(...edge));

describe("Feature: reviews, Property 8: Drags are classified as the reference says", () => {
  it("classifyDrag gives what ratingFromDrag gives in design-reference/helpers.js", async () => {
    const reference = await import(/* @vite-ignore */ helpersPath);
    fc.assert(
      fc.property(dist, dist, (dx, dy) => {
        expect(classifyDrag(dx, dy)).toBe(reference.ratingFromDrag(dx, dy));
      }),
      { numRuns: 300 },
    );
  });

  it("shapeTransform gives what shapeTransform gives in design-reference/helpers.js", async () => {
    const reference = await import(/* @vite-ignore */ helpersPath);
    fc.assert(
      fc.property(dist, dist, (dx, dy) => {
        expect(shapeTransform(dx, dy)).toBe(reference.shapeTransform(dx, dy));
      }),
      { numRuns: 300 },
    );
  });

  it("reads the limits: past 80px sideways or 90px down, and nothing shorter", () => {
    expect(classifyDrag(81, 0)).toBe("worth-it");
    expect(classifyDrag(-81, 0)).toBe("not-worth-it");
    expect(classifyDrag(0, 91)).toBe("left-out");
    expect(classifyDrag(80, 90)).toBeNull();
  });
});
