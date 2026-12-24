/**
 * The one reducer that owns all review state. Every input (swipe, button,
 * arrow key, undo, Back) becomes one of these actions, so each path gives the same result.
 * Pure: no React, no storage, no network.
 */
import { progress } from "./progress";
import type { Action, Purchase, Rating, ReviewState } from "./types";

type HasId = Pick<Purchase, "id">;

const has = (ratings: object, id: string) => Object.prototype.hasOwnProperty.call(ratings, id);

/** Drop `paused` rather than set it false, so unpaused states stay equal to saved ones. */
function withoutPaused(state: ReviewState): ReviewState {
  const { paused: _paused, ...rest } = state;
  return rest;
}

/** Index of the first card still to show, or `ids.length` when every card has been gone through. */
function cursorFor(ids: string[], current: string | null): number {
  return current === null ? ids.length : ids.indexOf(current);
}

/**
 * Build a reducer that knows which purchases exist, so a saved id that is
 * missing from the list is skipped (it counts as done, as `progress` decides).
 * Without a list, every id is treated as present.
 */
export function createReviewReducer(purchases?: readonly HasId[]) {
  const listFor = (ids: string[]): readonly HasId[] => purchases ?? ids.map((id) => ({ id }));

  return function reducer(state: ReviewState, action: Action): ReviewState {
    switch (action.type) {
      case "rate": {
        const { review } = state;
        if (!review) return state;
        const now = progress(review, listFor(review.ids), state.ratings);
        if (now.current === null) return state;
        const ratings = { ...state.ratings, [now.current]: action.rating };
        const next = progress(review, listFor(review.ids), ratings);
        const firstJustFinished = next.complete && review.kind === "first" && !state.firstReviewDone;
        return {
          ...state,
          ratings,
          review: {
            ...review,
            cursor: cursorFor(review.ids, next.current),
            rated: [...(review.rated ?? []), now.current],
          },
          niceJobPending: state.niceJobPending || firstJustFinished,
        };
      }

      case "undo":
      case "back": {
        const { review } = state;
        // Back from the nice job screen is the same as undo.
        // Back during a later review leaves it open and shows the dashboard.
        if (action.type === "back" && !state.niceJobPending) {
          if (!review || review.kind !== "later" || state.paused) return state;
          if (progress(review, listFor(review.ids), state.ratings).complete) return state;
          return { ...state, paused: true };
        }
        if (!review) return state;
        // Undo takes back the last rating made in this review, found in its history.
        const history = review.rated ?? [];
        if (history.length === 0) return state;
        const lastId = history[history.length - 1];
        const { [lastId]: _removed, ...ratings } = state.ratings;
        const { rated: _rated, ...reviewRest } = review;
        const rest = history.slice(0, -1);
        const cursor = cursorFor(review.ids, progress(review, listFor(review.ids), ratings).current);
        return {
          ...state,
          ratings,
          review: { ...reviewRest, cursor, ...(rest.length > 0 ? { rated: rest } : {}) },
          niceJobPending: false,
        };
      }

      case "startReview": {
        if (action.ids.length === 0) return state;
        const review = { ids: [...action.ids], kind: action.kind, cursor: 0 };
        const { current } = progress(review, listFor(review.ids), state.ratings);
        review.cursor = cursorFor(review.ids, current);
        return { ...withoutPaused(state), review, niceJobPending: false, selectedId: null };
      }

      case "continueReview":
        return state.paused ? withoutPaused(state) : state;

      case "changeRating": {
        const flips: Rating[] = ["worth-it", "not-worth-it"];
        const old = state.ratings[action.id];
        if (!has(state.ratings, action.id) || !flips.includes(old) || !flips.includes(action.rating)) return state;
        if (old === action.rating) return state;
        return { ...state, ratings: { ...state.ratings, [action.id]: action.rating } };
      }

      case "finishNiceJob":
        if (!state.niceJobPending) return state;
        return { ...state, niceJobPending: false, firstReviewDone: true };

      case "select":
        return { ...state, selectedId: action.id };

      case "close":
        return state.selectedId === null ? state : { ...state, selectedId: null };
    }
  };
}

/** The reducer with every saved id treated as present. */
export const reviewReducer = createReviewReducer();
