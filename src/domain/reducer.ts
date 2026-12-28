/**
 * The one reducer that owns all review state. Every input (swipe, button,
 * arrow key, Back) becomes one of these actions, so each path gives the same result.
 * Pure: no React, no storage, no network.
 */
import { progress } from "./progress";
import type { Action, Purchase, Rating, ReviewState } from "./types";

type HasId = Pick<Purchase, "id">;

const has = (ratings: object, id: string) => Object.prototype.hasOwnProperty.call(ratings, id);

/** Drop `ending` rather than set it undefined, so states stay equal to saved ones. */
function withoutEnding(state: ReviewState): ReviewState {
  const { ending: _ending, ...rest } = state;
  return rest;
}

/** The order with `id` removed, and put first when `front` is set. Absent when empty. */
function reorder(state: ReviewState, id: string, front: boolean): Pick<ReviewState, "ratingOrder"> {
  const rest = (state.ratingOrder ?? []).filter((x) => x !== id);
  const order = front ? [id, ...rest] : rest;
  return order.length > 0 ? { ratingOrder: order } : {};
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
        if (!review || state.ending) return state;
        const now = progress(review, listFor(review.ids), state.ratings);
        if (now.current === null) return state;
        const ratings = { ...state.ratings, [now.current]: action.rating };
        const next = progress(review, listFor(review.ids), ratings);
        const { ratingOrder: _o, ...base } = state;
        return {
          ...base,
          ...reorder(state, now.current, true),
          ratings,
          review: {
            ...review,
            cursor: cursorFor(review.ids, next.current),
            rated: [...(review.rated ?? []), now.current],
          },
          ...(next.complete ? { ending: review.kind } : {}),
          ...(next.complete && review.kind === "first" ? { firstReviewDone: true } : {}),
        };
      }
      case "back": {
        const { review } = state;
        if (!review || state.ending) return state;
        const ids = listFor(review.ids);
        if (progress(review, ids, state.ratings).complete) return state;
        const history = review.rated ?? [];
        // First card: throw the review away, so the next start picks again.
        if (history.length === 0) return { ...state, review: null };
        // Otherwise take back the last rating made in this review.
        const lastId = history[history.length - 1];
        const { [lastId]: _removed, ...ratings } = state.ratings;
        const { rated: _rated, ...reviewRest } = review;
        const rest = history.slice(0, -1);
        const cursor = cursorFor(review.ids, progress(review, ids, ratings).current);
        const { ratingOrder: _o, ...base } = state;
        return {
          ...base,
          ...reorder(state, lastId, false),
          ratings,
          review: { ...reviewRest, cursor, ...(rest.length > 0 ? { rated: rest } : {}) },
        };
      }
      case "done": {
        const { review } = state;
        if (!review || review.kind !== "later" || state.ending) return state;
        if (progress(review, listFor(review.ids), state.ratings).complete) return state;
        const history = review.rated ?? [];
        if (history.length === 0) return { ...state, review: null };
        const kept = new Set(history);
        const ids = review.ids.filter((id) => kept.has(id));
        return { ...state, review: { ...review, ids, cursor: ids.length }, ending: "later" };
      }
      case "endEnding":
        return state.ending ? withoutEnding(state) : state;
      case "hintSeen":
        return state.hintSeen ? state : { ...state, hintSeen: true };
      case "startReview": {
        if (action.ids.length === 0) return state;
        const review = { ids: [...action.ids], kind: action.kind, cursor: 0 };
        const { current } = progress(review, listFor(review.ids), state.ratings);
        review.cursor = cursorFor(review.ids, current);
        return { ...withoutEnding(state), review, selectedId: null };
      }
      case "changeRating": {
        const flips: Rating[] = ["worth-it", "not-worth-it"];
        if (!flips.includes(action.rating)) return state;
        const old = has(state.ratings, action.id) ? state.ratings[action.id] : undefined;
        if (old === action.rating) return state;
        const { ratingOrder: _o, ...base } = state;
        return {
          ...base,
          ...reorder(state, action.id, true),
          ratings: { ...state.ratings, [action.id]: action.rating },
        };
      }
      case "clearRating": {
        if (!has(state.ratings, action.id)) return state;
        const { [action.id]: _removed, ...ratings } = state.ratings;
        const { ratingOrder: _o, ...base } = state;
        return { ...base, ...reorder(state, action.id, false), ratings };
      }
      case "leaveOut": {
        if (state.ratings[action.id] === "left-out" && has(state.ratings, action.id)) return state;
        const { ratingOrder: _o, ...base } = state;
        return { ...base, ...reorder(state, action.id, false), ratings: { ...state.ratings, [action.id]: "left-out" } };
      }
      case "select":
        return { ...state, selectedId: action.id };

      case "close":
        return state.selectedId === null ? state : { ...state, selectedId: null };
      case "startOver":
        return { firstReviewDone: false, ratings: {}, review: null, selectedId: null, ...(state.hintSeen ? { hintSeen: true as const } : {}) };
    }
  };
}

/** The reducer with every saved id treated as present. */
export const reviewReducer = createReviewReducer();
