import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  importReducer,
  INTRO_HOLD_MS,
  type Effect,
  type ImportState,
  type ProblemKind,
} from "./importMachine";
import { serializeSetup, type SetupRecord } from "./record";

// Feature: getting-started, Property 10: Retries keep ratings and picks
// **Validates: Requirements 13.9**

const failedEffect = fc.constantFrom<Effect>(
  "request-token",
  "open-link",
  "exchange",
  "set-sample",
  "check-after-3s",
);

const problemState: fc.Arbitrary<Extract<ImportState, { tag: "problem" }>> = fc.oneof(
  fc.constantFrom<ProblemKind>("closed", "error").map((kind) => ({
    tag: "problem" as const,
    kind,
    retry: "bank" as const,
  })),
  fc.constantFrom<ProblemKind>("slow", "no-recent").map((kind) => ({
    tag: "problem" as const,
    kind,
    retry: "check" as const,
  })),
  failedEffect.map((failed) => ({
    tag: "problem" as const,
    kind: "server-down" as const,
    retry: "action" as const,
    failed,
  })),
);

const setupRecord: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(1 as const),
  introDone: fc.boolean(),
  values: fc.uniqueArray(fc.string({ minLength: 1 }), { maxLength: 5 }),
  spendingTypes: fc.uniqueArray(fc.string({ minLength: 1 }), { maxLength: 12 }),
  source: fc.constantFrom("sample" as const, "bank" as const, null),
  importDone: fc.boolean(),
  lastWeekCount: fc.option(fc.nat(), { nil: null }),
  motionPaused: fc.boolean(),
});

const ratings = fc.dictionary(
  fc.string({ minLength: 1 }),
  fc.constantFrom("worth-it", "not-worth-it", "left-out"),
);

describe("Feature: getting-started, Property 10: retries keep ratings and picks", () => {
  it("retry leaves ratings and picks alone and gives the right effect", () => {
    fc.assert(
      fc.property(
        problemState,
        fc.integer({ min: 0, max: 2_000_000_000 }),
        setupRecord,
        ratings,
        fc.integer({ min: 1, max: 4 }),
        (start, now, record, savedRatings, times) => {
          const recordBefore = serializeSetup(record);
          const ratingsBefore = JSON.stringify(savedRatings);

          let state: ImportState = start;
          for (let i = 0; i < times; i++) {
            const current = state;
            const out = importReducer(current, { t: "retry", now });
            state = out.state;
            if (current.tag === "problem") {
              if (current.kind === "closed" || current.kind === "error") {
                expect(out.effects).toEqual(["request-token"]);
              } else if (current.kind === "slow" || current.kind === "no-recent") {
                expect(out.state).toMatchObject({ tag: "importing", waitingSince: now });
                expect(out.state).toMatchObject({ holdUntil: now + INTRO_HOLD_MS });
                expect(out.effects).toEqual(["check-after-3s"]);
              } else {
                // server-down: repeats the failed effect
                const failed = current.failed!;
                expect(out.effects[0]).toBe(failed);
                if (failed === "set-sample") {
                  expect(out.state).toMatchObject({ tag: "importing", holdUntil: now + INTRO_HOLD_MS });
                }
              }
            } else {
              expect(out.effects).toEqual([]);
            }
          }

          expect(serializeSetup(record)).toBe(recordBefore);
          expect(JSON.stringify(savedRatings)).toBe(ratingsBefore);
        },
      ),
      { numRuns: 200 },
    );
  });
});
