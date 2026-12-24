import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  importReducer,
  initialImportState,
  SAMPLE_HOLD_MS,
  SLOW_LIMIT_MS,
  type ImportEvent,
  type ImportState,
} from "./importMachine";

// Feature: getting-started, Property 8: Import outcomes map to the right screen
// **Validates: Requirements 11.3, 12.1, 12.2, 12.3, 12.4, 12.5**

type RawEvent =
  | { t: "choose-bank" }
  | { t: "choose-sample" }
  | { t: "token-ok" }
  | { t: "link-success" }
  | { t: "link-exit"; hadError: boolean }
  | { t: "link-load-failed" }
  | { t: "exchange-ok" }
  | { t: "check"; result: "waiting" | "failed" | { ready: number } }
  | { t: "failure"; kind: "reason" | "unreachable" }
  | { t: "tick" }
  | { t: "retry" };

const rawEvent: fc.Arbitrary<RawEvent> = fc.oneof(
  { weight: 2, arbitrary: fc.constant({ t: "choose-bank" } as const) },
  { weight: 2, arbitrary: fc.constant({ t: "choose-sample" } as const) },
  { weight: 4, arbitrary: fc.constant({ t: "token-ok" } as const) },
  { weight: 4, arbitrary: fc.constant({ t: "link-success" } as const) },
  { weight: 2, arbitrary: fc.boolean().map((hadError) => ({ t: "link-exit", hadError }) as const) },
  { weight: 1, arbitrary: fc.constant({ t: "link-load-failed" } as const) },
  { weight: 4, arbitrary: fc.constant({ t: "exchange-ok" } as const) },
  {
    weight: 6,
    arbitrary: fc
      .oneof(
        fc.constant("waiting" as const),
        fc.constant("failed" as const),
        fc.integer({ min: 0, max: 20 }).map((ready) => ({ ready })),
      )
      .map((result) => ({ t: "check", result }) as const),
  },
  {
    weight: 2,
    arbitrary: fc
      .constantFrom("reason" as const, "unreachable" as const)
      .map((kind) => ({ t: "failure", kind }) as const),
  },
  { weight: 4, arbitrary: fc.constant({ t: "tick" } as const) },
  { weight: 3, arbitrary: fc.constant({ t: "retry" } as const) },
);

const timeline = fc.array(
  fc.tuple(rawEvent, fc.integer({ min: 0, max: 12_000 })),
  { maxLength: 40 },
);

describe("Feature: getting-started, Property 8: import outcomes", () => {
  it("each problem kind is reached only through its matching event", () => {
    fc.assert(
      fc.property(timeline, (steps) => {
        let state: ImportState = initialImportState;
        let now = 0;
        let sampleHoldEnd: number | null = null;

        for (const [raw, delta] of steps) {
          now += delta;
          const event = (
            "now" in raw ? raw : ["choose-sample", "exchange-ok", "check", "tick", "retry"].includes(raw.t) ? { ...raw, now } : raw
          ) as ImportEvent;
          const prev = state;
          const next = importReducer(prev, event).state;

          // A repeated choose-sample while already importing is ignored by the machine, so it starts no new hold.
          if (event.t === "choose-sample" && next.tag === "importing" && prev.tag !== "importing") {
            sampleHoldEnd = now + SAMPLE_HOLD_MS;
          } else if (
            (event.t === "choose-bank" || event.t === "exchange-ok") &&
            next.tag !== prev.tag
          ) {
            sampleHoldEnd = null;
          } else if (event.t === "retry" && next.tag === "importing") {
            sampleHoldEnd = next.holdUntil > now ? next.holdUntil : null;
          }

          if (next.tag === "problem" && prev.tag !== "problem") {
            switch (next.kind) {
              case "closed":
                expect(prev.tag).toBe("link-open");
                expect(event).toEqual({ t: "link-exit", hadError: false });
                break;
              case "error":
                expect(
                  (event.t === "link-exit" && event.hadError) ||
                    event.t === "link-load-failed" ||
                    (event.t === "failure" && event.kind === "reason") ||
                    (event.t === "check" && event.result === "failed"),
                ).toBe(true);
                break;
              case "slow":
                expect(event.t === "check" || event.t === "tick").toBe(true);
                if (event.t === "check") expect(event.result).toBe("waiting");
                expect(prev.tag).toBe("importing");
                if (prev.tag === "importing") {
                  expect(prev.ready).toBeUndefined();
                  expect(now - prev.waitingSince).toBeGreaterThanOrEqual(SLOW_LIMIT_MS);
                }
                break;
              case "no-recent":
                expect(event.t).toBe("check");
                expect(event.t === "check" && typeof event.result === "object" && event.result.ready).toBe(0);
                break;
              case "server-down":
                expect(event).toEqual({ t: "failure", kind: "unreachable" });
                break;
            }
          }

          // A ready check with count >= 1 never gives a problem.
          if (prev.tag === "importing" && event.t === "check" && typeof event.result === "object" && event.result.ready >= 1) {
            expect(next.tag).not.toBe("problem");
          }

          // A sample import is never done before the hold ends.
          if (next.tag === "done" && prev.tag !== "done" && sampleHoldEnd !== null) {
            expect(now).toBeGreaterThanOrEqual(sampleHoldEnd);
          }

          state = next;
        }
      }),
      { numRuns: 200 },
    );
  });
});
