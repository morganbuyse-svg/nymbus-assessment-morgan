import { describe, expect, it } from "vitest";
import { isKnownCategory } from "../domain/categories";
import { canAdvance, SPENDING_TYPES, togglePick, VALUE_TILES } from "./picks";

describe("picks", () => {
  it("has 12 value tiles and 13 spending types with known category ids", () => {
    expect(VALUE_TILES).toHaveLength(12);
    expect(SPENDING_TYPES).toHaveLength(13);
    expect(SPENDING_TYPES.every((t) => isKnownCategory(t.id))).toBe(true);
  });

  it("adds and removes a pick", () => {
    expect(togglePick([], "home", 5)).toEqual(["home"]);
    expect(togglePick(["home"], "home", 5)).toEqual([]);
  });

  it("ignores a sixth value but still allows turning one off", () => {
    const five = ["a", "b", "c", "d", "e"];
    expect(togglePick(five, "f", 5)).toEqual(five);
    expect(togglePick(five, "e", 5)).toEqual(["a", "b", "c", "d"]);
  });

  it("has no limit when max is null", () => {
    const ids = SPENDING_TYPES.map((t) => t.id);
    expect(ids.reduce<string[]>((p, id) => togglePick(p, id, null), [])).toEqual(ids);
  });

  it("canAdvance needs at least one pick", () => {
    expect(canAdvance([])).toBe(false);
    expect(canAdvance(["home"])).toBe(true);
  });
});
