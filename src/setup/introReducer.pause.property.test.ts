import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { introReducer, type IntroEvent, type IntroState, type IntroEffect } from "./introReducer";

// Feature: welcome-and-introduction, Property 3: The pause choice depends only on how many times it was toggled
// **Validates: Requirements 4.5, 4.6, 4.8**

const screen = fc.constantFrom("1.1", "1.2", "1.3" as const);
const stateArb: fc.Arbitrary<IntroState> = fc.record({
  screen: screen as fc.Arbitrary<IntroState["screen"]>,
  still: fc.boolean(),
  phase: fc.constantFrom("idle", "launching", "done") as fc.Arbitrary<IntroState["phase"]>,
  lockedUntil: fc.integer({ min: 0, max: 5000 }),
  paused: fc.boolean(),
});
const eventArb: fc.Arbitrary<IntroEvent> = fc.oneof(
  fc.integer({ min: 0, max: 6000 }).map((now) => ({ t: "forward", now }) as const),
  fc.integer({ min: 0, max: 6000 }).map((now) => ({ t: "back", now }) as const),
  fc.constant({ t: "skip" } as const),
  fc.constant({ t: "launch-end" } as const),
  fc.constant({ t: "toggle-pause" } as const),
);

function run(start: IntroState, events: IntroEvent[], reduced: boolean) {
  let state = start;
  const effects: IntroEffect[][] = [];
  for (const e of events) {
    const r = introReducer(state, e, { reduced });
    state = r.state;
    effects.push(r.effects);
  }
  return { state, effects };
}
const withoutPaused = ({ paused: _x, ...r }: IntroState) => r;

describe("Property 3: pause choice depends only on toggle count", () => {
  it("paused flips once per toggle, and other events behave as with pause off", () => {
    fc.assert(
      fc.property(stateArb, fc.array(eventArb, { maxLength: 30 }), fc.boolean(), (start, events, reduced) => {
        const toggles = events.filter((e) => e.t === "toggle-pause").length;
        const result = run(start, events, reduced);
        expect(result.state.paused).toBe(toggles % 2 === 1 ? !start.paused : start.paused);

        // Same sequence with pause off and no toggles: everything else is identical.
        const baseline = run(
          { ...start, paused: false },
          events.filter((e) => e.t !== "toggle-pause"),
          reduced,
        );
        expect(withoutPaused(result.state)).toEqual(withoutPaused(baseline.state));
        const flat = (x: IntroEffect[][]) => x.flat();
        expect(flat(result.effects)).toEqual(flat(baseline.effects));
      }),
      { numRuns: 200 },
    );
  });
});
