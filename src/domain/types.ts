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

/** Which kind of review a set belongs to. The first review has its own selection rule. */
export type ReviewKind = "first" | "later";

/** The set of purchases chosen for one review, saved when the review starts. */
export interface Review {
  /** Purchase ids in review order, newest first. Saved at start and never changed by a new purchase list. */
  ids: string[];
  kind: ReviewKind;
  /** Index into `ids` of the card being shown. Equals `ids.length` once every card has been gone through. */
  cursor: number;
  /**
   * Ids rated in this review, oldest first, so back removes the right rating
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
  /**
   * Purchase ids with a Rating, most recently rated or changed first.
   * Absent when empty, so fresh states stay equal to saved ones.
   */
  ratingOrder?: string[];
  /** The review in progress or just finished, or null when none has started. */
  review: Review | null;
  /** True once the Swipe_Hint has played or been stopped. Saved. Absent when not set. */
  hintSeen?: true;
  /**
   * Set when a Review has just been finished (or stopped with Done), while its ending plays.
   * Never saved, so a reload goes to the dashboard and the ending does not replay.
   */
  ending?: ReviewKind;
  /** The purchase open in the details sheet, or null when it is closed. */
  selectedId: string | null;
}

/** Which screen to show. See `currentScreen`. */
export type Screen = "review" | "dashboard";

/** Actions the reducer accepts. */
export type Action =
  /** Rate the current card, and move on to the next. */
  | { type: "rate"; rating: Rating }
  /** Take back the last rating in this review, or throw the review away when it has none. Ignored during an ending. */
  | { type: "back" }
  /** Stop a later review: keep what was rated and end it, or throw it away when nothing was rated. */
  | { type: "done" }
  /** The ending has finished or was skipped. */
  | { type: "endEnding" }
  /** The swipe hint has played or been stopped. */
  | { type: "hintSeen" }
  /** Start a review with the given set of ids. Selection happens outside the reducer. */
  | { type: "startReview"; ids: string[]; kind: ReviewKind }
  /** Set or flip the rating of one purchase from the details sheet. Works on a purchase with no rating or a Left out one. */
  | { type: "changeRating"; id: string; rating: Rating }
  /** Remove the rating of one purchase, so it waits for review again. */
  | { type: "clearRating"; id: string }
  /** Set one purchase to Left out from the details screen. It leaves every total and the recent list. */
  | { type: "leaveOut"; id: string }
  /** Open the details sheet for one purchase. */
  | { type: "select"; id: string }
  /** Close the details sheet. */
  | { type: "close" }
  /** Forget every rating and the review, so the first review starts again. Keeps only `hintSeen`. */
  | { type: "startOver" };
