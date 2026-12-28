import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { classifyDrag } from "./drag";

// Feature: review-and-dashboard, Property 2: Drag classification
// **Validates: Requirements 3.1, 3.2, 3.3, 5.2**

const edge = [-1000, -91, -90, -89, -81, -80, -79, -1, 0, 1, 79, 80, 81, 89, 90, 91, 1000];
const dist = fc.oneof(
  fc.integer({ min: -400, max: 400 }),
  fc.double({ min: -400, max: 400, noNaN: true }),
  fc.constantFrom(...edge),
);

function expected(dx: number, dy: number) {
  if (dy > 90 && dy > Math.abs(dx)) return "left-out";
  if (dx > 80) return "worth-it";
  if (dx < -80) return "not-worth-it";
  return null;
}

describe("Feature: review-and-dashboard, Property 2: Drag classification", () => {
  it("matches the rule for any dx and dy", () => {
    fc.assert(
      fc.property(dist, dist, (dx, dy) => {
        expect(classifyDrag(dx, dy)).toBe(expected(dx, dy));
      }),
      { numRuns: 500 },
    );
  });

  it("returns no rating for 80px or less sideways and 90px or less down", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -80, max: 80, noNaN: true }),
        fc.double({ min: -400, max: 90, noNaN: true }),
        (dx, dy) => {
          expect(classifyDrag(dx, dy)).toBeNull();
        },
      ),
      { numRuns: 200 },
    );
  });

  it("handles boundary values", () => {
    expect(classifyDrag(80, 0)).toBeNull();
    expect(classifyDrag(-80, 0)).toBeNull();
    expect(classifyDrag(81, 0)).toBe("worth-it");
    expect(classifyDrag(-81, 0)).toBe("not-worth-it");
    expect(classifyDrag(0, 90)).toBeNull();
    expect(classifyDrag(0, 91)).toBe("left-out");
    // dy == |dx| is not "longer than its sideways distance"
    expect(classifyDrag(100, 100)).toBe("worth-it");
    expect(classifyDrag(-100, 100)).toBe("not-worth-it");
    expect(classifyDrag(95, 94)).toBe("worth-it");
    expect(classifyDrag(95, 96)).toBe("left-out");
    expect(classifyDrag(0, 90.5)).toBe("left-out");
  });
});

// Feature: reviews, Property 20: A tile's pull follows the drag
// **Validates: Requirements 5.9**
import { pullToward } from "./drag";
describe("pullToward", () => {
  it("Property 20: pull is 0..1, 0 away or down, never smaller moving toward a tile, and 1 at 80px", () => {
    fc.assert(
      fc.property(dist, dist, fc.double({ min: 0, max: 300, noNaN: true }), (dx, dy, more) => {
        const p = pullToward(dx, dy);
        for (const v of [p.worthIt, p.notWorthIt]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
        if (dx <= 0) expect(p.worthIt).toBe(0);
        if (dx >= 0) expect(p.notWorthIt).toBe(0);
        if (classifyDrag(dx, dy) === "left-out") expect(p).toEqual({ worthIt: 0, notWorthIt: 0 });
        expect(pullToward(dx + more, dy).worthIt).toBeGreaterThanOrEqual(p.worthIt);
        expect(pullToward(dx - more, dy).notWorthIt).toBeGreaterThanOrEqual(p.notWorthIt);
        if (dy <= 90) {
          expect(pullToward(80, dy).worthIt).toBe(1);
          expect(pullToward(-80, dy).notWorthIt).toBe(1);
        }
      }),
      { numRuns: 200 },
    );
  });
});
