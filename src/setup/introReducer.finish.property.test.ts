import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { introReducer, type IntroEvent, type IntroScreenId, type IntroState } from "./introReducer";

// Feature: welcome-and-introduction, Property 2: Finishing happens exactly once, and nothing after it counts
// **Validates: Requirements 1.6, 2.2, 2.3, 6.3, 7.2, 7.3**

const time = fc.integer({ min: 0, max: 20_000 });
const eventArb: fc.Arbitrary<IntroEvent> = fc.oneof(
  time.map<IntroEvent>((now) => ({ t: "forward", now })),
  time.map<IntroEvent>((now) => ({ t: "back", now })),
  fc.constant<IntroEvent>({ t: "skip" }),
  fc.constant<IntroEvent>({ t: "launch-end" }),
);
const eventsArb = fc.array(eventArb, { maxLength: 40 });
const screenArb = fc.constantFrom<IntroScreenId>("1.1", "1.2", "1.3");

const startArb: fc.Arbitrary<IntroState> = fc.record({
  screen: screenArb,
  still: fc.boolean(),
  phase: fc.constant<IntroState["phase"]>("idle"),
  lockedUntil: time,
  paused: fc.boolean(),
});

describe("Property 2: Finishing happens exactly once, and nothing after it counts", () => {
  it("returns at most one finish, and nothing changes after it", () => {
    fc.assert(
      fc.property(startArb, eventsArb, fc.boolean(), (start, events, reduced) => {
        let state = start;
        let finishes = 0;
        let finished = false;
        for (const event of events) {
          const out = introReducer(state, event, { reduced });
          if (finished) {
            expect(out.state).toEqual(state);
            expect(out.effects).toEqual([]);
          }
          finishes += out.effects.filter((e) => e.t === "finish").length;
          if (out.effects.length > 0) finished = true;
          state = out.state;
        }
        expect(finishes).toBeLessThanOrEqual(1);
        if (finishes === 1) expect(state.phase).toBe("done");
      }),
      { numRuns: 200 },
    );
  });

  it("with reduced motion, forward from 1.3 finishes at once and never launches", () => {
    fc.assert(
      fc.property(startArb, eventsArb, (start, events) => {
        let state = start;
        for (const event of events) {
          const out = introReducer(state, event, { reduced: true });
          expect(out.state.phase).not.toBe("launching");
          if (event.t === "forward" && state.phase === "idle" && state.screen === "1.3" && event.now >= state.lockedUntil) {
            expect(out.state.phase).toBe("done");
            expect(out.effects).toEqual([{ t: "finish" }]);
          }
          state = out.state;
        }
      }),
      { numRuns: 200 },
    );
  });

  it("without reduced motion, forward from 1.3 enters launching and taps during it change nothing", () => {
    fc.assert(
      fc.property(
        startArb,
        time,
        fc.array(fc.oneof(
          time.map<IntroEvent>((now) => ({ t: "forward", now })),
          time.map<IntroEvent>((now) => ({ t: "back", now })),
          fc.constant<IntroEvent>({ t: "skip" }),
        ), { maxLength: 20 }),
        (start, now, taps) => {
          const atEnd: IntroState = { ...start, screen: "1.3", lockedUntil: 0 };
          const launched = introReducer(atEnd, { t: "forward", now }, { reduced: false });
          expect(launched.state.phase).toBe("launching");
          expect(launched.effects).toEqual([]);
          for (const tap of taps) {
            const out = introReducer(launched.state, tap, { reduced: false });
            expect(out.state).toEqual(launched.state);
            expect(out.effects).toEqual([]);
          }
          const end = introReducer(launched.state, { t: "launch-end" }, { reduced: false });
          expect(end.state.phase).toBe("done");
          expect(end.effects).toEqual([{ t: "finish" }]);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("skip from idle finishes straight away, with no launch", () => {
    fc.assert(
      fc.property(startArb, fc.boolean(), (start, reduced) => {
        const out = introReducer(start, { t: "skip" }, { reduced });
        expect(out.state.phase).toBe("done");
        expect(out.effects).toEqual([{ t: "finish" }]);
      }),
      { numRuns: 100 },
    );
  });
});
