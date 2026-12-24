import { describe, expect, it } from "vitest";
import { classifyDrag, shapeTransform } from "./drag";

describe("classifyDrag", () => {
  it("rates a long right drag worth it", () => {
    expect(classifyDrag(81, 0)).toBe("worth-it");
  });
  it("rates a long left drag not worth it", () => {
    expect(classifyDrag(-81, 10)).toBe("not-worth-it");
  });
  it("leaves out a long drag down that is longer than sideways", () => {
    expect(classifyDrag(20, 91)).toBe("left-out");
  });
  it("prefers sideways when it is longer than the downward drag", () => {
    expect(classifyDrag(120, 100)).toBe("worth-it");
  });
  it("springs back on short drags", () => {
    expect(classifyDrag(80, 90)).toBeNull();
    expect(classifyDrag(-80, 0)).toBeNull();
  });
});

describe("shapeTransform", () => {
  it("returns no rotation and scale 1 at rest", () => {
    expect(shapeTransform(0, 0)).toBe("rotate(0.0deg) scale(1.000)");
  });
  it("clamps scale between 0.8 and 1.2", () => {
    expect(shapeTransform(500, 0)).toBe("rotate(100.0deg) scale(1.200)");
    expect(shapeTransform(0, 700)).toBe("rotate(0.0deg) scale(0.800)");
  });
});
