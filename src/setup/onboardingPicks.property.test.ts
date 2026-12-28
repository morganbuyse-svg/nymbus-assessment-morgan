import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  DEFAULT_TYPE_IDS,
  REWARDS,
  SPENDING_TYPES,
  mainButton,
  onboardingFinished,
  pickLine,
  startingPicks,
  togglePicks,
  writePicks,
  type OnboardingScreenId,
} from "./onboardingPicks";
import { emptySetup, type SetupRecord } from "./record";
const RUNS = { numRuns: 100 };
const screenArb = fc.constantFrom<OnboardingScreenId>("2.1", "2.2");
const idsOf = (screen: OnboardingScreenId) => (screen === "2.1" ? SPENDING_TYPES : REWARDS).map((t) => t.id);
const recordArb: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(1 as const),
  introDone: fc.boolean(),
  values: fc.uniqueArray(fc.oneof(fc.constantFrom(...REWARDS.map((t) => t.id)), fc.string()), { maxLength: 12 }),
  spendingTypes: fc.uniqueArray(fc.oneof(fc.constantFrom(...SPENDING_TYPES.map((t) => t.id)), fc.string())),
  source: fc.constantFrom("sample" as const, "bank" as const, null),
  importDone: fc.boolean(),
  lastWeekCount: fc.option(fc.nat(), { nil: null }),
  motionPaused: fc.boolean(),
});
describe("the tile lists", () => {
  it("has 24 spending types with the first 12 as defaults, and 12 rewards", () => {
    expect(SPENDING_TYPES).toHaveLength(24);
    expect(DEFAULT_TYPE_IDS).toEqual(SPENDING_TYPES.slice(0, 12).map((t) => t.id));
    expect(REWARDS).toHaveLength(12);
    expect(new Set(SPENDING_TYPES.map((t) => t.id)).size).toBe(24);
  });
});
describe("Feature: onboarding, Property 1: Toggling flips one id, with no limit and no duplicates", () => {
  /** **Validates: Requirements 1.6, 3.1, 3.2, 3.3, 3.4** */
  it("flips exactly one id and leaves the rest", () => {
    fc.assert(
      fc.property(screenArb, fc.nat(), fc.array(fc.boolean(), { minLength: 24, maxLength: 24 }), (screen, pick, flags) => {
        const all = idsOf(screen);
        const picked = all.filter((_, i) => flags[i]);
        const id = all[pick % all.length];
        const next = togglePicks(picked, id);
        expect(new Set(next).size).toBe(next.length);
        expect(next.includes(id)).toBe(!picked.includes(id));
        expect(next.filter((x) => x !== id).sort()).toEqual(picked.filter((x) => x !== id).sort());
      }),
      RUNS,
    );
  });
  it("is never refused, even with every tile picked", () => {
    for (const screen of ["2.1", "2.2"] as const) {
      const all = idsOf(screen);
      expect(togglePicks(all.slice(1), all[0])).toHaveLength(all.length);
      expect(togglePicks(all, all[0])).toHaveLength(all.length - 1);
    }
  });
});
describe("Feature: onboarding, Property 2: A screen starts with the saved picks, or the defaults", () => {
  /** **Validates: Requirements 1.4, 1.5, 2.3, 2.4, 5.8** */
  it("2.1 uses the record's known types, else the 12 defaults", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const got = startingPicks(rec, "2.1");
        const known = new Set(idsOf("2.1"));
        expect(new Set(got).size).toBe(got.length);
        expect(got.every((id) => known.has(id))).toBe(true);
        const saved = rec.spendingTypes.filter((id) => known.has(id));
        expect(got).toEqual(saved.length > 0 ? saved : [...DEFAULT_TYPE_IDS]);
      }),
      RUNS,
    );
  });
  it("2.2 uses the record's known rewards, else none", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const known = new Set(idsOf("2.2"));
        expect(startingPicks(rec, "2.2")).toEqual(rec.values.filter((id) => known.has(id)));
      }),
      RUNS,
    );
  });
  it("uses the visit picks in place of the record's, filtered the same way", () => {
    fc.assert(
      fc.property(recordArb, screenArb, fc.array(fc.oneof(fc.string(), fc.constantFrom(...idsOf("2.1")))), (rec, screen, visit) => {
        const got = startingPicks(rec, screen, visit);
        const known = new Set(idsOf(screen));
        expect(got).toEqual([...new Set(visit)].filter((id) => known.has(id)));
      }),
      RUNS,
    );
  });
  it("equals the saved picks when they are all valid", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.constantFrom(...idsOf("2.2")), { minLength: 1 }), (values) => {
        expect(startingPicks({ ...emptySetup(), values }, "2.2")).toEqual(values);
      }),
      RUNS,
    );
  });
});
describe("Feature: onboarding, Property 3: The line above the button follows the count", () => {
  /** **Validates: Requirements 4.5, 4.6** */
  it("says how many are picked, or invites picking", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 12 }), (n) => {
        expect(pickLine(n)).toBe(n === 0 ? "Pick as many as you like" : `${n} picked`);
      }),
      RUNS,
    );
  });
});
describe("Feature: onboarding, Property 4: The main button stays with no picks and advances with any", () => {
  /** **Validates: Requirements 4.1, 5.4, 5.5** */
  it("stays when empty, advances with the same picks otherwise", () => {
    fc.assert(
      fc.property(fc.array(fc.string()), (picks) => {
        const r = mainButton(picks);
        if (picks.length === 0) expect(r).toEqual({ kind: "stay" });
        else expect(r).toEqual({ kind: "advance", picks });
      }),
      RUNS,
    );
  });
});
describe("Feature: onboarding, Property 5: Writing picks changes only the screen's own field", () => {
  /** **Validates: Requirements 10.2** */
  it("changes only spendingTypes on 2.1 and only values on 2.2", () => {
    fc.assert(
      fc.property(recordArb, screenArb, fc.uniqueArray(fc.string()), (rec, screen, picks) => {
        const next = writePicks(rec, screen, picks);
        const field = screen === "2.1" ? "spendingTypes" : "values";
        expect(next[field]).toEqual(picks);
        expect({ ...next, [field]: rec[field] }).toEqual(rec);
      }),
      RUNS,
    );
  });
});
describe("onboardingFinished", () => {
  it("needs both spending types and values", () => {
    const rec = emptySetup();
    expect(onboardingFinished(rec)).toBe(false);
    expect(onboardingFinished({ ...rec, spendingTypes: ["dining"] })).toBe(false);
    expect(onboardingFinished({ ...rec, values: ["home"] })).toBe(false);
    expect(onboardingFinished({ ...rec, spendingTypes: ["dining"], values: ["home"] })).toBe(true);
  });
});
