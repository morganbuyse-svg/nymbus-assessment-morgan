import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { noSourceNotice, resolveNoSource } from "./noSource";
import { emptySetup, type SetupRecord } from "./record";

/** Property 11: A forgotten bank connection keeps picks and ratings. */
const recordArb: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(emptySetup().version),
  introDone: fc.boolean(),
  values: fc.array(fc.string({ maxLength: 8 }), { maxLength: 6 }),
  spendingTypes: fc.array(fc.string({ maxLength: 8 }), { maxLength: 6 }),
  source: fc.constantFrom("sample", "bank", null),
  importDone: fc.boolean(),
  lastWeekCount: fc.option(fc.nat(500), { nil: null }),
  motionPaused: fc.boolean(),
}) as fc.Arbitrary<SetupRecord>;

describe("Property 11: a forgotten bank connection keeps picks and ratings", () => {
  /** **Validates: Requirements 11.1, 11.2, 11.4** */
  it("resumes a Sample source untouched, and clears only source and importDone otherwise", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const out = resolveNoSource(rec);
        if (rec.source === "sample") {
          expect(out).toEqual({ action: "resume-sample" });
        } else {
          expect(out.action).toBe("go-to-setup");
          if (out.action !== "go-to-setup") return;
          expect(out.record).toEqual({ ...rec, source: null, importDone: false });
        }
      }),
    );
  });
  /** **Validates: Requirements 11.1, 11.3** */
  it("always uses the fixed words, and hides sample data only when review started and a bank is offered", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (reviewStarted, bankAvailable) => {
        const n = noSourceNotice({ reviewStarted, bankAvailable });
        expect(n.text).toBe("Your bank connection ended, so you'll need to connect and rate again. Your picks are safe.");
        expect(n.showSample).toBe(!(reviewStarted && bankAvailable));
      }),
    );
  });
});
