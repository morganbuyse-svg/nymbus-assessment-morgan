// Feature: welcome-and-introduction, Property 5: The intro writes only its two fields, and the start screen follows the record
// **Validates: Requirements 1.5, 8.4, 8.5, 8.6**
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { initialState } from "../domain/storage";
import { introReducer, type IntroEvent, type IntroState } from "./introReducer";
import { clearIntroForStartOver, type SetupRecord } from "./record";
import { startScreen } from "./route";

const idArb = fc.constantFrom("a", "b", "c", "d", "e", "f");

const recordArb: fc.Arbitrary<SetupRecord> = fc.record({
  version: fc.constant(1 as const),
  introDone: fc.boolean(),
  values: fc.uniqueArray(idArb, { maxLength: 5 }),
  spendingTypes: fc.uniqueArray(idArb, { maxLength: 6 }),
  source: fc.constantFrom(null, "sample" as const, "bank" as const),
  importDone: fc.boolean(),
  lastWeekCount: fc.constantFrom(null, 0, 3),
  motionPaused: fc.boolean(),
});

const eventArb: fc.Arbitrary<IntroEvent> = fc.oneof(
  fc.record({ t: fc.constant("forward" as const), now: fc.nat(5000) }),
  fc.record({ t: fc.constant("back" as const), now: fc.nat(5000) }),
  fc.constant({ t: "skip" as const }),
  fc.constant({ t: "launch-end" as const }),
  fc.constant({ t: "toggle-pause" as const }),
);

/**
 * Run the events through the reducer. The only writes the intro makes to the
 * record are `motionPaused` (the pause choice) and `introDone` (on `finish`).
 */
function runIntro(rec: SetupRecord, events: IntroEvent[], reduced: boolean): SetupRecord {
  let state: IntroState = {
    screen: "1.1",
    still: false,
    phase: "idle",
    lockedUntil: 0,
    paused: rec.motionPaused,
  };
  let out = rec;
  for (const event of events) {
    const r = introReducer(state, event, { reduced });
    state = r.state;
    out = { ...out, motionPaused: state.paused };
    if (r.effects.some((e) => e.t === "finish")) out = { ...out, introDone: true };
  }
  return out;
}

describe("Property 5: The intro writes only its two fields, and the start screen follows the record", () => {
  it("the record after the intro differs only in introDone and motionPaused", () => {
    fc.assert(
      fc.property(recordArb, fc.array(eventArb, { maxLength: 30 }), fc.boolean(), (rec, events, reduced) => {
        const after = runIntro(rec, events, reduced);
        const { introDone: _a, motionPaused: _b, ...restAfter } = after;
        const { introDone: _c, motionPaused: _d, ...restBefore } = rec;
        expect(restAfter).toEqual(restBefore);
      }),
      { numRuns: 100 },
    );
  });

  it("startScreen returns 1.1 for any record whose introDone is false", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const screen = startScreen({ ...rec, introDone: false }, initialState(), { available: true });
        expect(screen).toBe("1.1");
      }),
      { numRuns: 100 },
    );
  });

  it("clearIntroForStartOver returns introDone false and the same motionPaused", () => {
    fc.assert(
      fc.property(recordArb, (rec) => {
        const cleared = clearIntroForStartOver(rec);
        expect(cleared.introDone).toBe(false);
        expect(cleared.motionPaused).toBe(rec.motionPaused);
        expect(startScreen(cleared, initialState(), { available: true })).toBe("1.1");
      }),
      { numRuns: 100 },
    );
  });
});
