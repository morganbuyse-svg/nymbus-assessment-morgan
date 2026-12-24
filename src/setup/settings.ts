/**
 * Settings rules: saving spending types and changing the source.
 * Pure: no React, no storage, no network.
 */
import { reviewReducer } from "../domain/reducer";
import { selectReviewSet } from "../domain/selectReviewSet";
import type { Purchase, ReviewState } from "../domain/types";
import type { SetupRecord } from "./record";

/** "First review started" means a review exists or the first review is done. */
export function firstReviewStarted(review: ReviewState): boolean {
  return review.review !== null || review.firstReviewDone;
}

/**
 * Save new spending types. Ratings and the saved review ids are never touched.
 * If the first review hasn't started and an eligible purchase now exists
 * (under the new types), the first review starts.
 */
export function applySpendingTypes(
  rec: SetupRecord,
  review: ReviewState,
  types: readonly string[],
  purchases: readonly Purchase[] = [],
): { rec: SetupRecord; review: ReviewState } {
  const nextRec: SetupRecord = { ...rec, spendingTypes: [...types] };
  if (firstReviewStarted(review)) return { rec: nextRec, review };
  const ids = selectReviewSet(purchases, review.ratings, new Set(types), "first");
  if (ids.length === 0) return { rec: nextRec, review };
  return { rec: nextRec, review: reviewReducer(review, { type: "startReview", ids, kind: "first" }) };
}

/**
 * The source can change only before the first review starts, or when the
 * connection is gone and no bank is offered. Start over is separate.
 */
export function canChangeSource(
  _rec: SetupRecord,
  review: ReviewState,
  bankAvailable: boolean,
  connectionGone: boolean,
): boolean {
  return !firstReviewStarted(review) || (connectionGone && !bankAvailable);
}
