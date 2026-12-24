import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createReviewReducer } from "./reducer";
import { currentScreen, ensureFirstReview } from "./screen";
import { selectReviewSet } from "./selectReviewSet";
import { initialState } from "./storage";
import type { Action, Purchase, Rating, ReviewState } from "./types";

// Feature: review-and-dashboard, Property 5: Screen routing follows state
// **Validates: Requirements 5.6, 7.6, 7.10, 8.1, 8.10, 9.1, 9.2, 9.3, 9.4, 9.6, 13.8**

const CATEGORIES = ["dining", "shopping", "coffee", "rides"];

const purchaseArb = (i: number): fc.Arbitrary<Purchase> =>
  fc.record({
    category: fc.constantFrom("", ...CATEGORIES),
    day: fc.integer({ min: 1, max: 28 }),
    isRefund: fc.boolean(),
    pending: fc.boolean(),
  }).map((r) => ({
    id: `p${i}`,
    store: `Store ${i}`,
    amount: r.isRefund ? -10 : 10,
    date: `2025-01-${String(r.day).padStart(2, "0")}`,
    category: r.category,
    isRefund: r.isRefund,
    needsCategory: r.category === "",
    pending: r.pending,
    account: "••42",
  }));

const purchasesArb = fc
  .integer({ min: 0, max: 14 })
  .chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => purchaseArb(i))) as fc.Arbitrary<Purchase[]>);

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");

type Step =
  | { kind: "rate"; rating: Rating }
  | { kind: "undo" | "back" | "continue" | "finish" | "later" | "close" }
  | { kind: "change"; index: number; rating: Rating }
  | { kind: "select"; index: number };

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  { weight: 6, arbitrary: ratingArb.map((rating): Step => ({ kind: "rate", rating })) },
  {
    weight: 4,
    arbitrary: fc.constantFrom<Step["kind"]>("undo", "back", "continue", "finish", "later", "close").map(
      (kind) => ({ kind }) as Step,
    ),
  },
  { weight: 1, arbitrary: fc.record({ index: fc.nat(20), rating: ratingArb }).map((r): Step => ({ kind: "change", ...r })) },
  { weight: 1, arbitrary: fc.nat(20).map((index): Step => ({ kind: "select", index })) },
);

const scenarioArb = fc.record({
  purchases: purchasesArb,
  discretionary: fc.subarray(CATEGORIES),
  steps: fc.array(stepArb, { minLength: 1, maxLength: 40 }),
});

const complete = (state: ReviewState): boolean =>
  state.review !== null &&
  state.review.ids.every((id) => Object.prototype.hasOwnProperty.call(state.ratings, id));

describe("Feature: review-and-dashboard, Property 5: Screen routing follows state", () => {
  it("routes every reachable state to the right screen", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, discretionary, steps }) => {
        const disc = new Set(discretionary);
        const reducer = createReviewReducer(purchases);
        const eligible = (s: ReviewState) => selectReviewSet(purchases, s.ratings, disc, "later", 1).length > 0;

        const check = (s: ReviewState, wasDone: boolean) => {
          const screen = currentScreen(s, purchases, disc);
          const isComplete = complete(s);

          if (screen === "dashboard") {
            // Only when the first review is done, or it's pending with nothing eligible.
            expect(s.firstReviewDone || (s.review === null && !eligible(s) && !s.niceJobPending)).toBe(true);
          }
          if (screen === "nice-job") {
            expect(s.niceJobPending).toBe(true);
            expect(s.firstReviewDone).toBe(false);
            expect(s.review?.kind).toBe("first");
            expect(isComplete).toBe(true);
          }
          if (s.niceJobPending) expect(screen).toBe("nice-job");
          // An unfinished first review always routes to review.
          if (!s.firstReviewDone && s.review?.kind === "first" && !isComplete && !s.niceJobPending) {
            expect(screen).toBe("review");
          }
          // First review pending with something eligible always shows review.
          if (!s.firstReviewDone && s.review === null && eligible(s)) expect(screen).toBe("review");
          // A completed later review goes to the dashboard, never nice job.
          if (s.review?.kind === "later" && isComplete) expect(screen).toBe("dashboard");
          if (s.review?.kind === "later") expect(screen).not.toBe("nice-job");
          // The nice job screen is reached once: never after the first review is done.
          if (wasDone) {
            expect(s.firstReviewDone).toBe(true);
            expect(s.niceJobPending).toBe(false);
            expect(screen).not.toBe("nice-job");
          }
        };

        let state: ReviewState = initialState();
        const settle = (s: ReviewState): ReviewState => {
          const start = ensureFirstReview(s, purchases, disc);
          return start ? reducer(s, start) : s;
        };
        state = settle(state);
        check(state, false);

        for (const step of steps) {
          const wasDone = state.firstReviewDone;
          let action: Action | null = null;
          switch (step.kind) {
            case "rate": action = { type: "rate", rating: step.rating }; break;
            case "undo": action = { type: "undo" }; break;
            case "back": action = { type: "back" }; break;
            case "continue": action = { type: "continueReview" }; break;
            case "finish": action = { type: "finishNiceJob" }; break;
            case "close": action = { type: "close" }; break;
            case "later": {
              const ids = selectReviewSet(purchases, state.ratings, disc, "later");
              if (state.firstReviewDone && ids.length > 0) action = { type: "startReview", ids, kind: "later" };
              break;
            }
            case "change":
              if (purchases.length > 0) {
                action = { type: "changeRating", id: purchases[step.index % purchases.length].id, rating: step.rating };
              }
              break;
            case "select":
              if (purchases.length > 0) action = { type: "select", id: purchases[step.index % purchases.length].id };
              break;
          }
          if (action) state = settle(reducer(state, action));
          check(state, wasDone);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("completion means every saved id is rated or missing from the list", () => {
    fc.assert(
      fc.property(purchasesArb, fc.array(ratingArb, { maxLength: 8 }), (purchases, ratings) => {
        const disc = new Set(CATEGORIES);
        const reducer = createReviewReducer(purchases);
        let s = settle(reducer, initialState(), purchases, disc);
        for (const rating of ratings) s = reducer(s, { type: "rate", rating });
        if (s.review && !s.firstReviewDone) {
          const expected = s.review.ids.every((id) => id in s.ratings);
          expect(currentScreen(s, purchases, disc) === "review").toBe(!expected && !s.niceJobPending);
        }
      }),
      { numRuns: 100 },
    );
  });
});

function settle(
  reducer: ReturnType<typeof createReviewReducer>,
  s: ReviewState,
  purchases: readonly Purchase[],
  disc: ReadonlySet<string>,
): ReviewState {
  const start = ensureFirstReview(s, purchases, disc);
  return start ? reducer(s, start) : s;
}
