import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createReviewReducer } from "./reducer";
import { ensureFirstReview, reviewButton } from "./screen";
import { selectReviewSet } from "./selectReviewSet";
import { initialState } from "./storage";
import type { Action, Purchase, Rating, ReviewState } from "./types";

// Feature: review-and-dashboard, Property 11: Review button state
// **Validates: Requirements 9.5, 13.1, 13.4, 13.5, 13.6**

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
  | { kind: "undo" | "back" | "continue" | "finish" | "later" | "close" };
const stepArb: fc.Arbitrary<Step> = fc.oneof(
  { weight: 6, arbitrary: ratingArb.map((rating): Step => ({ kind: "rate", rating })) },
  {
    weight: 4,
    arbitrary: fc.constantFrom<Step["kind"]>("undo", "back", "continue", "finish", "later", "close").map(
      (kind) => ({ kind }) as Step,
    ),
  },
);

const complete = (s: ReviewState): boolean =>
  s.review !== null && s.review.ids.every((id) => Object.prototype.hasOwnProperty.call(s.ratings, id));

/** The rule from the design, written independently of the implementation. */
function check(s: ReviewState, purchases: Purchase[], disc: Set<string>): void {
  const eligible = selectReviewSet(purchases, s.ratings, disc, "later", 1).length > 0;
  const result = reviewButton(s, purchases, disc);
  if (!s.firstReviewDone && s.review === null && !eligible) {
    expect(result.disabled).toBe(true);
    expect(result.message).toBeUndefined();
  } else if (s.review?.kind === "later" && !complete(s)) {
    expect(result).toEqual({ label: "Continue review", disabled: false });
  } else if (eligible) {
    expect(result).toEqual({ label: "Review 5 more", disabled: false });
  } else {
    expect(result).toEqual({ label: "Review 5 more", disabled: true, message: "You're all caught up." });
  }
  // Continue is only ever offered enabled; a message only accompanies the caught-up state.
  if (result.label === "Continue review") expect(result.disabled).toBe(false);
  if (result.message !== undefined) expect(result.disabled).toBe(true);
}

describe("Feature: review-and-dashboard, Property 11: Review button state", () => {
  it("matches the rule in every reachable state", () => {
    fc.assert(
      fc.property(
        fc.record({
          purchases: purchasesArb,
          discretionary: fc.subarray(CATEGORIES),
          steps: fc.array(stepArb, { minLength: 1, maxLength: 40 }),
        }),
        ({ purchases, discretionary, steps }) => {
          const disc = new Set(discretionary);
          const reducer = createReviewReducer(purchases);
          const settle = (s: ReviewState): ReviewState => {
            const start = ensureFirstReview(s, purchases, disc);
            return start ? reducer(s, start) : s;
          };
          let state = settle(initialState());
          check(state, purchases, disc);
          for (const step of steps) {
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
            }
            if (action) state = settle(reducer(state, action));
            check(state, purchases, disc);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it("matches the rule for directly generated states", () => {
    const stateArb = fc
      .tuple(purchasesArb, fc.subarray(CATEGORIES))
      .chain(([purchases, discretionary]) =>
        fc
          .record({
            firstReviewDone: fc.boolean(),
            ratedIds: fc.subarray(purchases.map((p) => p.id)),
            ratings: fc.array(ratingArb, { minLength: 14, maxLength: 14 }),
            reviewKind: fc.constantFrom("none", "first", "later"),
            reviewIds: fc.subarray(purchases.map((p) => p.id)),
            cursor: fc.nat(14),
          })
          .map((r) => {
            const ratings: Record<string, Rating> = {};
            r.ratedIds.forEach((id, i) => (ratings[id] = r.ratings[i]));
            const state: ReviewState = {
              firstReviewDone: r.firstReviewDone,
              ratings,
              review:
                r.reviewKind === "none" || r.reviewIds.length === 0
                  ? null
                  : { ids: r.reviewIds, kind: r.reviewKind as "first" | "later", cursor: Math.min(r.cursor, r.reviewIds.length) },
              niceJobPending: false,
              selectedId: null,
            };
            return { state, purchases, disc: new Set(discretionary) };
          }),
      );
    fc.assert(
      fc.property(stateArb, ({ state, purchases, disc }) => check(state, purchases, disc)),
      { numRuns: 200 },
    );
  });
});
