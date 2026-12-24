/**
 * Which screen to show, and the dashboard's review button. Pure functions of saved state.
 * See Properties 5 and 11 in the design.
 */
import { progress } from "./progress";
import { selectReviewSet } from "./selectReviewSet";
import type { Action, Purchase, ReviewState, Screen } from "./types";

type Discretionary = ReadonlySet<string>;

const hasEligible = (state: ReviewState, purchases: readonly Purchase[], discretionary: Discretionary) =>
  selectReviewSet(purchases, state.ratings, discretionary, "later", 1).length > 0;

const reviewIsOpen = (state: ReviewState, purchases: readonly Purchase[]) =>
  state.review !== null && !progress(state.review, purchases, state.ratings).complete;

/** True when the first review hasn't started and eligible purchases exist, so the app should start it. */
export function needsFirstReview(
  state: ReviewState,
  purchases: readonly Purchase[],
  discretionary: Discretionary,
): boolean {
  return !state.firstReviewDone && !state.niceJobPending && state.review === null && hasEligible(state, purchases, discretionary);
}

/** The `startReview` action to dispatch when `needsFirstReview` is true, otherwise null. */
export function ensureFirstReview(
  state: ReviewState,
  purchases: readonly Purchase[],
  discretionary: Discretionary,
): Extract<Action, { type: "startReview" }> | null {
  if (!needsFirstReview(state, purchases, discretionary)) return null;
  return { type: "startReview", ids: selectReviewSet(purchases, state.ratings, discretionary, "first"), kind: "first" };
}

export function currentScreen(
  state: ReviewState,
  purchases: readonly Purchase[],
  discretionary: Discretionary,
): Screen {
  if (state.niceJobPending) return "nice-job";
  if (!state.firstReviewDone) {
    if (state.review === null) return hasEligible(state, purchases, discretionary) ? "review" : "dashboard";
    return state.review.kind === "first" && reviewIsOpen(state, purchases) ? "review" : "dashboard";
  }
  if (state.review && state.review.kind === "later" && !state.paused && reviewIsOpen(state, purchases)) return "review";
  return "dashboard";
}

/** "empty" when the first review is pending and nothing is eligible; otherwise "review". */
export function dashboardMode(
  state: ReviewState,
  purchases: readonly Purchase[],
  discretionary: Discretionary,
): "empty" | "review" {
  return !state.firstReviewDone && state.review === null && !hasEligible(state, purchases, discretionary)
    ? "empty"
    : "review";
}

export interface ReviewButton {
  label: "Review 5 more" | "Continue review";
  disabled: boolean;
  message?: "You're all caught up.";
}

export function reviewButton(
  state: ReviewState,
  purchases: readonly Purchase[],
  discretionary: Discretionary,
): ReviewButton {
  if (dashboardMode(state, purchases, discretionary) === "empty") return { label: "Review 5 more", disabled: true };
  if (state.review?.kind === "later" && reviewIsOpen(state, purchases)) {
    return { label: "Continue review", disabled: false };
  }
  if (hasEligible(state, purchases, discretionary)) return { label: "Review 5 more", disabled: false };
  return { label: "Review 5 more", disabled: true, message: "You're all caught up." };
}
