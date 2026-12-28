import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { introReducer, STEP_LOCK_MS, type IntroScreenId, type IntroState } from "./introReducer";

const ORDER: IntroScreenId[] = ["1.1", "1.2", "1.3"];

type Nav = { dir: "forward" | "back"; gap: number };

// Gaps mix taps inside the lock window with taps well after it.
const navArb = fc.record({
  dir: fc.constantFrom<"forward" | "back">("forward", "back"),
  gap: fc.oneof(fc.integer({ min: 0, max: STEP_LOCK_MS - 1 }), fc.integer({ min: STEP_LOCK_MS, max: 2000 })),
});

const startArb = fc.record({
  screen: fc.constantFrom(...ORDER),
  start: fc.integer({ min: 0, max: 10_000 }),
  reduced: fc.boolean(),
  paused: fc.boolean(),
});

describe("introReducer navigation", () => {
  it("Feature: welcome-and-introduction, Property 1: Navigation stays on the three screens, one step at a time", () => {
    // **Validates: Requirements 1.3, 5.2**
    fc.assert(
      fc.property(startArb, fc.array(navArb, { maxLength: 40 }), (init, events: Nav[]) => {
        let state: IntroState = {
          screen: init.screen,
          still: false,
          phase: "idle",
          lockedUntil: 0,
          paused: init.paused,
        };
        let now = init.start;
        for (const ev of events) {
          now += ev.gap;
          const before = state;
          const result = introReducer(before, { t: ev.dir, now }, { reduced: init.reduced });
          state = result.state;

          // Always one of the three screens.
          expect(ORDER).toContain(state.screen);

          const delta = ORDER.indexOf(state.screen) - ORDER.indexOf(before.screen);
          // Never more than one step, and only toward the side that was asked for.
          expect([0, ev.dir === "forward" ? 1 : -1]).toContain(delta);

          // Back on 1.1 changes nothing at all.
          if (ev.dir === "back" && before.screen === "1.1") {
            expect(state).toEqual(before);
          }
          // Forward on 1.3 leaves the screen where it is.
          if (ev.dir === "forward" && before.screen === "1.3") {
            expect(state.screen).toBe("1.3");
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
