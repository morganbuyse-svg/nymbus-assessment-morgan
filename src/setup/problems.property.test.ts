import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { importReducer, initialImportState, type ImportEvent, type ImportState, type ProblemKind } from "./importMachine";
import { problemContent } from "./problems";

// Feature: getting-started, Property 9: No raw error text reaches the screen
// **Validates: Requirements 12.6, 12.14, 12.16**

const KINDS: ProblemKind[] = ["closed", "error", "slow", "no-recent", "server-down"];
const SAMPLE_SCREENS = ["3.2", "3.3", "3.4", "3.5"];

const rawText = fc.string({ minLength: 6, maxLength: 40 });

const eventArb: fc.Arbitrary<ImportEvent> = fc.oneof(
  fc.constant<ImportEvent>({ t: "choose-bank" }),
  fc.integer({ min: 0, max: 100_000 }).map<ImportEvent>((now) => ({ t: "choose-sample", now })),
  fc.constant<ImportEvent>({ t: "token-ok" }),
  fc.constant<ImportEvent>({ t: "link-success" }),
  fc.boolean().map<ImportEvent>((hadError) => ({ t: "link-exit", hadError })),
  fc.constant<ImportEvent>({ t: "link-load-failed" }),
  fc.integer({ min: 0, max: 100_000 }).map<ImportEvent>((now) => ({ t: "exchange-ok", now })),
  fc
    .tuple(
      fc.oneof(
        fc.constant<"waiting" | "failed">("waiting"),
        fc.constant<"waiting" | "failed">("failed"),
        fc.integer({ min: 0, max: 20 }).map((ready) => ({ ready })),
      ),
      fc.integer({ min: 0, max: 100_000 }),
    )
    .map<ImportEvent>(([result, now]) => ({ t: "check", result, now })),
  fc.constantFrom<"reason" | "unreachable">("reason", "unreachable").map<ImportEvent>((kind) => ({ t: "failure", kind })),
  fc.integer({ min: 0, max: 100_000 }).map<ImportEvent>((now) => ({ t: "tick", now })),
  fc.integer({ min: 0, max: 100_000 }).map<ImportEvent>((now) => ({ t: "retry", now })),
);

/** Events with raw error text, code and body smuggled in as extra fields. */
const dirtyEventArb = fc
  .tuple(eventArb, rawText, rawText, rawText)
  .map(([e, message, code, body]) => ({ ...e, message, error_code: code, body, error: { message } }) as ImportEvent & {
    message: string;
    error_code: string;
    body: string;
    error: { message: string };
  });

describe("Property 9: No raw error text reaches the screen", () => {
  it("problem content never contains raw text, and comes from the fixed table", () => {
    fc.assert(
      fc.property(fc.array(dirtyEventArb, { maxLength: 30 }), (events) => {
        let state: ImportState = initialImportState;
        for (const e of events) {
          state = importReducer(state, e).state;
          if (state.tag !== "problem") continue;
          const content = problemContent(state.kind);
          const shown = [content.heading, content.body, ...content.buttons.map((b) => b.label)].join("\n");
          for (const raw of [e.message, e.error_code, e.body]) {
            expect(shown.includes(raw)).toBe(false);
          }
          // Same content as the fixed table gives for the kind alone.
          expect(content).toEqual(problemContent(state.kind));
        }
      }),
      { numRuns: 200 },
    );
  });

  it("problemContent ignores extra arguments carrying raw text", () => {
    fc.assert(
      fc.property(fc.constantFrom(...KINDS), rawText, (kind, raw) => {
        const fn = problemContent as unknown as (k: ProblemKind, extra: string) => ReturnType<typeof problemContent>;
        const content = fn(kind, raw);
        expect(content).toEqual(problemContent(kind));
        expect([content.heading, content.body, ...content.buttons.map((b) => b.label)].join("\n")).not.toContain(raw);
      }),
      { numRuns: 200 },
    );
  });

  it("'Try sample data' appears on screens 3.2, 3.3, 3.4 and 3.5 only, and every problem has a forward button", () => {
    fc.assert(
      fc.property(fc.constantFrom(...KINDS), (kind) => {
        const content = problemContent(kind);
        const hasSample = content.buttons.some((b) => b.id === "try-sample" || b.label === "Try sample data");
        expect(hasSample).toBe(SAMPLE_SCREENS.includes(content.screen));
        expect(content.buttons.length).toBeGreaterThanOrEqual(1);
      }),
      { numRuns: 100 },
    );
  });
});
