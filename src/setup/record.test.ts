import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { deserializeSetup, serializeSetup, emptySetup, type SetupRecord } from "./record";

const recordArb: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(1 as const),
  introDone: fc.boolean(),
  values: fc.uniqueArray(fc.string(), { maxLength: 5 }),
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
        expect(rec.values.length).toBeLessThanOrEqual(5);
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
