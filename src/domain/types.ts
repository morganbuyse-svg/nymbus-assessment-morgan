/**
 * Shared types for the review and dashboard domain layer.
 * Everything in `src/domain/` is pure: no React, no storage, no network.
 */
import type { Purchase } from "../../shared/purchase";

export type { Purchase };

/**
 * How a person rated one purchase.
 * `left-out` means "not part of my picture": it counts as reviewed, but is in no stat.
 */
export type Rating = "worth-it" | "not-worth-it" | "left-out";

/** Ratings keyed by the stable, opaque purchase `id`. */
export type Ratings = Record<string, Rating>;

/** Which kind of review a set belongs to. The first review has its own selection rule and a nice job screen. */
export type ReviewKind = "first" | "later";

/** The set of purchases chosen for one review, saved when the review starts. */
export interface Review {
  /** Purchase ids in review order, newest first. Saved at start and never changed by a new purchase list. */
  ids: string[];
  kind: ReviewKind;
  /** Index into `ids` of the card being shown. Equals `ids.length` once every card has been gone through. */
  cursor: number;
  /**
   * Ids rated in this review, oldest first, so undo removes the right rating
   * even when saved ids carry earlier ratings or are missing from the list.
   * Absent when empty, so fresh states stay equal to saved ones.
   */
  rated?: string[];
}

/** Everything the app remembers. The reducer is the only writer. */
export interface ReviewState {
  /** True once the first review has been finished and left. */
  firstReviewDone: boolean;
  ratings: Ratings;
  /** The review in progress or just finished, or null when none has started. */
  review: Review | null;
  /**
   * True while the nice job screen is showing: the first review's last card
   * has been gone through and the person hasn't left that screen yet.
   * Set once per first review, so the nice job screen is reached only once.
   */
  niceJobPending: boolean;
  /**
   * True while a later review is open but the person has gone back to the dashboard.
   * Absent (not false) when not paused, so older saved states and fixtures stay equal.
   */
  paused?: true;
  /** The purchase open in the details sheet, or null when it is closed. */
  selectedId: string | null;
}

/** Which screen to show. See `currentScreen`. */
export type Screen = "review" | "nice-job" | "dashboard";

/** Actions the reducer accepts. */
export type Action =
  /** Rate the current card, and move on to the next. */
  | { type: "rate"; rating: Rating }
  /** Take back the last rating in the current review. Unavailable when it has none. */
  | { type: "undo" }
  /** Back from the nice job screen. Gives the same state as `undo`. */
  | { type: "back" }
  /** Start a review with the given set of ids. Selection happens outside the reducer. */
  | { type: "startReview"; ids: string[]; kind: ReviewKind }
  /** Return to the unfinished later review. */
  | { type: "continueReview" }
  /** Change the rating of one purchase from the details sheet. */
  | { type: "changeRating"; id: string; rating: Rating }
  /** Leave the nice job screen for the dashboard. */
  | { type: "finishNiceJob" }
  /** Open the details sheet for one purchase. */
  | { type: "select"; id: string }
  /** Close the details sheet. */
  | { type: "close" };
