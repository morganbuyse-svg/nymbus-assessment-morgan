import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createReviewReducer } from "./reducer";
import { progress } from "./progress";
import type { Rating, ReviewKind, ReviewState } from "./types";

// Feature: review-and-dashboard, Property 6: Undo round trip
// **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 8.9**

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");

/**
 * A saved review set where some ids are missing from the purchase list, and
 * some ids (missing or present, before or after the first open card) already
 * carry a saved rating.
 */
const scenarioArb = fc
  .uniqueArray(
    fc.string({ minLength: 1, maxLength: 6 }).filter((s) => s !== "__proto__"),
    { minLength: 1, maxLength: 12 },
  )
  .chain((ids) =>
    fc.record({
      ids: fc.constant(ids),
      present: fc.array(fc.boolean(), { minLength: ids.length, maxLength: ids.length }),
      rated: fc.array(fc.option(ratingArb, { nil: undefined }), {
        minLength: ids.length,
        maxLength: ids.length,
      }),
      kind: fc.constantFrom<ReviewKind>("first", "later"),
      ratingsToMake: fc.array(ratingArb, { minLength: 1, maxLength: 15 }),
      useList: fc.boolean(),
    }),
  )
  .map((s) => {
    const purchases = s.ids.filter((_, i) => s.present[i]).map((id) => ({ id }));
    const ratings: Record<string, Rating> = {};
    s.ids.forEach((id, i) => {
      const r = s.rated[i];
      if (r) ratings[id] = r;
    });
    // Without a list every id counts as present.
    const reducer = createReviewReducer(s.useList ? purchases : undefined);
    const empty: ReviewState = {
      firstReviewDone: false,
      ratings,
      review: null,
      niceJobPending: false,
      selectedId: null,
    };
    const start = reducer(empty, { type: "startReview", ids: s.ids, kind: s.kind });
    return { reducer, start, ids: s.ids, purchases: s.useList ? purchases : s.ids.map((id) => ({ id })), ratingsToMake: s.ratingsToMake };
  });

const runs = { numRuns: 200 };

describe("Feature: review-and-dashboard, Property 6: Undo round trip", () => {
  it("rate then undo returns the earlier state", () => {
    fc.assert(
      fc.property(scenarioArb, ({ reducer, start, purchases, ratingsToMake }) => {
        let state = start;
        for (const rating of ratingsToMake) {
          if (progress(state.review!, purchases, state.ratings).complete) break;
          const after = reducer(state, { type: "rate", rating });
          expect(after).not.toEqual(state);
          expect(reducer(after, { type: "undo" })).toEqual(state);
          state = after;
        }
      }),
      runs,
    );
  });

  it("undo once per rating returns the start state, cursor at the first present card", () => {
    fc.assert(
      fc.property(scenarioArb, ({ reducer, start, purchases, ratingsToMake }) => {
        let state = start;
        let made = 0;
        for (const rating of ratingsToMake) {
          const next = reducer(state, { type: "rate", rating });
          if (next === state) break;
          state = next;
          made++;
        }
        for (let i = 0; i < made; i++) state = reducer(state, { type: "undo" });
        expect(state).toEqual(start);
        const { current } = progress(state.review!, purchases, state.ratings);
        expect(state.review!.cursor).toBe(current === null ? state.review!.ids.length : state.review!.ids.indexOf(current));
      }),
      runs,
    );
  });

  it("back from the nice job screen equals undo", () => {
    fc.assert(
      fc.property(scenarioArb, ({ reducer, start, ids, purchases }) => {
        // Rate every open card in a first review until the nice job screen shows.
        let state: ReviewState = {
          ...start,
          review: { ...start.review!, kind: "first" },
        };
        while (!progress(state.review!, purchases, state.ratings).complete) {
          state = reducer(state, { type: "rate", rating: "worth-it" });
        }
        if (!state.niceJobPending) return; // no card was rated in this run
        expect(ids.length).toBeGreaterThan(0);
        expect(reducer(state, { type: "back" })).toEqual(reducer(state, { type: "undo" }));
        expect(reducer(state, { type: "back" }).niceJobPending).toBe(false);
      }),
      runs,
    );
  });

  it("undo with no ratings made in this review is a no-op", () => {
    fc.assert(
      fc.property(scenarioArb, ({ reducer, start }) => {
        // Saved ratings from before this review are not undoable.
        expect(reducer(start, { type: "undo" })).toBe(start);
      }),
      runs,
    );
  });
});
