import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { introReducer, STEP_LOCK_MS, type IntroScreenId, type IntroState } from "./introReducer";

// Feature: welcome-and-introduction, Property 4: Taps inside the lock window are ignored, and taps after it are accepted
describe("Feature: welcome-and-introduction, Property 4: Taps inside the lock window are ignored, and taps after it are accepted", () => {
  it("ignores taps before t + STEP_LOCK_MS and treats later taps as new events", () => {
    // **Validates: Requirements 7.4**
    const nav = fc.constantFrom("forward", "back") as fc.Arbitrary<"forward" | "back">;
    fc.assert(
      fc.property(
        fc.constantFrom<IntroScreenId>("1.1", "1.2", "1.3"),
        fc.boolean(),
        fc.boolean(),
        fc.integer({ min: 0, max: 1_000_000 }),
        nav,
        nav,
        fc.integer({ min: 0, max: STEP_LOCK_MS - 1 }),
        fc.integer({ min: 0, max: 5000 }),
        fc.boolean(),
        (screen, still, paused, t, first, second, insideGap, extraGap, reduced) => {
          const ctx = { reduced };
          const start: IntroState = { screen, still, phase: "idle", lockedUntil: 0, paused };
          const accepted = introReducer(start, { t: first, now: t }, ctx).state;
          // Only moves that set the lock count as accepted events.
          fc.pre(accepted.lockedUntil === t + STEP_LOCK_MS);

          // Inside the window: nothing changes, for either event kind.
          const inside = introReducer(accepted, { t: second, now: t + insideGap }, ctx);
          expect(inside.state).toEqual(accepted);
          expect(inside.effects).toEqual([]);

          // At or after the window: handled like the same event on an unlocked state.
          const afterNow = t + STEP_LOCK_MS + extraGap;
          const after = introReducer(accepted, { t: second, now: afterNow }, ctx);
          const fresh = introReducer({ ...accepted, lockedUntil: 0 }, { t: second, now: afterNow }, ctx);
          // The lock time itself is bookkeeping, so compare everything else.
          const { lockedUntil: _a, ...afterRest } = after.state;
          const { lockedUntil: _f, ...freshRest } = fresh.state;
          expect(afterRest).toEqual(freshRest);
          expect(after.effects).toEqual(fresh.effects);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("accepts a tap exactly at t + STEP_LOCK_MS", () => {
    const s: IntroState = { screen: "1.2", still: false, phase: "idle", lockedUntil: 0, paused: false };
    const a = introReducer(s, { t: "forward", now: 1000 }, { reduced: false }).state;
    expect(a.screen).toBe("1.3");
    const b = introReducer(a, { t: "back", now: 1000 + STEP_LOCK_MS }, { reduced: false }).state;
    expect(b.screen).toBe("1.2");
  });
});
