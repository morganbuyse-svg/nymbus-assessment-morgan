import { describe, expect, it } from "vitest";
import { canAdvance, togglePick } from "./picks";
describe("picks", () => {
  it("adds and removes a pick", () => {
    expect(togglePick([], "home", 5)).toEqual(["home"]);
    expect(togglePick(["home"], "home", 5)).toEqual([]);
  });
  it("with a limit, ignores one more but still allows turning one off", () => {
    const five = ["a", "b", "c", "d", "e"];
    expect(togglePick(five, "f", 5)).toEqual(five);
    expect(togglePick(five, "e", 5)).toEqual(["a", "b", "c", "d"]);
  });
  it("has no limit when max is null", () => {
    const ids = Array.from({ length: 30 }, (_, i) => `id${i}`);
    expect(ids.reduce<string[]>((p, id) => togglePick(p, id, null), [])).toEqual(ids);
  });
  it("canAdvance needs at least one pick", () => {
    expect(canAdvance([])).toBe(false);
    expect(canAdvance(["home"])).toBe(true);
  });
});
