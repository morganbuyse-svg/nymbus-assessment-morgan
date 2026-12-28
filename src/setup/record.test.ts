import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { deserializeSetup, serializeSetup, emptySetup, startOverIfUnfinished, type SetupRecord } from "./record";
import { startScreen } from "./route";
import { initialState } from "../domain/storage";

const recordArb: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(1 as const),
  introDone: fc.boolean(),
  values: fc.uniqueArray(fc.string(), { maxLength: 12 }),
  spendingTypes: fc.uniqueArray(fc.string()),
  source: fc.constantFrom("sample" as const, "bank" as const, null),
  importDone: fc.boolean(),
  lastWeekCount: fc.option(fc.nat(), { nil: null }),
  motionPaused: fc.boolean(),
});

const KEYS = [
  "version",
  "introDone",
  "values",
  "spendingTypes",
  "source",
  "importDone",
  "lastWeekCount",
  "motionPaused",
].sort();

describe("Feature: onboarding, Property 7: A setup record round-trips, including 0 to 12 values", () => {
  /** **Validates: Requirements 10.3, 10.4** */
  it("round trips a record with 0 to 12 values and any spending types", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        expect(rec.values.length).toBeLessThanOrEqual(12);
        expect(deserializeSetup(serializeSetup(rec))).toEqual(rec);
      }),
      { numRuns: 100 },
    );
  });
  it("loads a record saved with five values and the original 13 ids unchanged", () => {
    const saved = {
      version: 1,
      introDone: true,
      values: ["home", "good-food", "health", "travel", "savings"],
      spendingTypes: [
        "dining", "shopping", "going-out", "rides", "coffee", "subscriptions", "health",
        "travel", "housing", "groceries", "utilities", "transit", "everything-else",
      ],
      source: "sample",
      importDone: false,
      lastWeekCount: null,
      motionPaused: true,
    };
    expect(deserializeSetup(JSON.stringify(saved))).toEqual(saved);
  });
  it("accepts 12 values and refuses 13", () => {
    const base = { ...emptySetup() };
    const twelve = Array.from({ length: 12 }, (_, i) => `v${i}`);
    expect(deserializeSetup(serializeSetup({ ...base, values: twelve })).values).toEqual(twelve);
    expect(deserializeSetup(JSON.stringify({ ...base, values: [...twelve, "v12"] }))).toEqual(emptySetup());
  });
});
describe("Feature: getting-started, Property 2: Setup record round trip and robustness", () => {
  /** **Validates: Requirements 1.7, 3.8, 3.9, 4.3, 4.7, 5.1, 5.4** */
  it("round trips any record", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        expect(deserializeSetup(serializeSetup(rec))).toEqual(rec);
      }),
      { numRuns: 100 },
    );
  });

  it("serialized text has only the record's own keys", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const parsed = JSON.parse(serializeSetup({ ...rec, extra: "x" } as SetupRecord));
        expect(Object.keys(parsed).sort()).toEqual(KEYS);
      }),
      { numRuns: 100 },
    );
  });

  it("never throws on any string or null, and always returns a valid record", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json(), fc.constant(null)), (text) => {
        const rec = deserializeSetup(text);
        expect(rec.version).toBe(1);
        expect(rec.values.length).toBeLessThanOrEqual(12);
        expect(deserializeSetup(serializeSetup(rec))).toEqual(rec);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the empty record for damaged text or an unknown version", () => {
    fc.assert(
      fc.property(
        recordArb,
        fc.integer().filter((v) => v !== 1),
        (rec, version) => {
          const bad = JSON.stringify({ ...JSON.parse(serializeSetup(rec)), version });
          expect(deserializeSetup(bad)).toEqual(emptySetup());
          const cut = serializeSetup(rec).slice(0, -1);
          expect(deserializeSetup(cut)).toEqual(emptySetup());
        },
      ),
      { numRuns: 100 },
    );
    expect(deserializeSetup(null)).toEqual(emptySetup());
  });
});
describe("Feature: onboarding, Property 9: An unfinished onboarding starts over, and a finished one is left alone", () => {
  /** **Validates: Requirements 10.6, 10.7** */
  it("leaves a finished record alone and clears an unfinished one, keeping everything else", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const out = startOverIfUnfinished(rec);
        if (rec.spendingTypes.length > 0 && rec.values.length > 0) {
          expect(out).toEqual(rec);
        } else {
          expect(out).toEqual({ ...rec, introDone: false, spendingTypes: [], values: [] });
          expect(out.motionPaused).toBe(rec.motionPaused);
          expect(startScreen(out, initialState(), { available: false })).toBe("1.1");
        }
        expect(startOverIfUnfinished(out)).toEqual(out);
      }),
      { numRuns: 100 },
    );
  });
});
