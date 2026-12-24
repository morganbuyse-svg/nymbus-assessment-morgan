/**
 * Saving and loading review state. Pure: it turns state into a string and back.
 * Reading and writing `localStorage` is done by the caller.
 */
import type { Rating, Ratings, Review, ReviewState } from "./types";

export const STORAGE_KEY = "worth-it/review";
export const STORAGE_VERSION = 1;

/** The empty state: nothing rated, no review started. */
export function initialState(): ReviewState {
  return { firstReviewDone: false, ratings: {}, review: null, niceJobPending: false, selectedId: null };
}

/**
 * Turn state into the string that is stored.
 * The open details sheet (`selectedId`) is left out: it is a view choice, not a judgment to keep.
 */
export function serialize(state: ReviewState): string {
  return JSON.stringify({
    version: STORAGE_VERSION,
    firstReviewDone: state.firstReviewDone,
    ratings: state.ratings,
    review: state.review,
    niceJobPending: state.niceJobPending,
    ...(state.paused ? { paused: true } : {}),
  });
}

const RATINGS: readonly string[] = ["worth-it", "not-worth-it", "left-out"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRatings(value: unknown): Ratings | null {
  if (!isRecord(value)) return null;
  const entries = Object.entries(value);
  if (!entries.every(([, rating]) => typeof rating === "string" && RATINGS.includes(rating))) return null;
  return Object.fromEntries(entries) as Record<string, Rating>;
}

function parseReview(value: unknown): Review | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const { ids, kind, cursor } = value;
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return undefined;
  if (kind !== "first" && kind !== "later") return undefined;
  if (typeof cursor !== "number" || !Number.isInteger(cursor) || cursor < 0 || cursor > ids.length) return undefined;
  const { rated } = value;
  if (rated !== undefined && (!Array.isArray(rated) || !rated.every((id) => typeof id === "string"))) return undefined;
  const history = (rated as string[] | undefined) ?? [];
  return {
    ids: [...(ids as string[])],
    kind,
    cursor,
    ...(history.length > 0 ? { rated: [...history] } : {}),
  };
}

/**
 * Read stored text. Any problem (missing, not JSON, unknown version, a field
 * of the wrong type or out of range) gives a clean `initialState()`.
 */
export function deserialize(text: string | null | undefined): ReviewState {
  if (typeof text !== "string") return initialState();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return initialState();
  }
  if (!isRecord(data) || data.version !== STORAGE_VERSION) return initialState();
  if (typeof data.firstReviewDone !== "boolean" || typeof data.niceJobPending !== "boolean") return initialState();
  const ratings = parseRatings(data.ratings);
  if (ratings === null) return initialState();
  const review = parseReview(data.review);
  if (review === undefined) return initialState();
  return {
    firstReviewDone: data.firstReviewDone,
    ratings,
    review,
    niceJobPending: data.niceJobPending,
    ...(data.paused === true ? { paused: true as const } : {}),
    selectedId: null,
  };
}
