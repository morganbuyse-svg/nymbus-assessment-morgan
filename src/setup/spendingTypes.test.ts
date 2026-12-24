import { beforeEach, describe, expect, it } from "vitest";
import { DISCRETIONARY } from "../domain/categories";
import { clearSetupMemory, emptySetup, saveSetup } from "./record";
import { discretionaryFromSetup, savedDiscretionary } from "./spendingTypes";

describe("spending types as the review set", () => {
  beforeEach(() => {
    localStorage.clear();
    clearSetupMemory();
  });

  it("uses the saved spending types", () => {
    saveSetup({ ...emptySetup(), spendingTypes: ["coffee", "health"] });
    expect([...savedDiscretionary()].sort()).toEqual(["coffee", "health"]);
  });

  it("falls back to the old list when nothing is saved", () => {
    expect(savedDiscretionary()).toBe(DISCRETIONARY);
    expect(discretionaryFromSetup(emptySetup())).toBe(DISCRETIONARY);
  });
});
