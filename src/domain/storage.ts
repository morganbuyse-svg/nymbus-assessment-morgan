/**
 * Saving and loading review state. Pure: it turns state into a string and back.
 * Reading and writing `localStorage` is done by the caller.
 */
import type { Rating, Ratings, Review, ReviewState } from "./types";

export const STORAGE_KEY = "worth-it/review";
export const STORAGE_VERSION = 1;

/** The empty state: nothing rated, no review started. */
export function initialState(): ReviewState {
  return { firstReviewDone: false, ratings: {}, review: null, selectedId: null };
}

/**
 * Turn state into the string that is stored.
 * The open details sheet (`selectedId`) and the `ending` are left out: they are view state, not judgments to keep.
 */
export function serialize(state: ReviewState): string {
  return JSON.stringify({
    version: STORAGE_VERSION,
    firstReviewDone: state.firstReviewDone,
    ratings: state.ratings,
    ...(state.ratingOrder && state.ratingOrder.length > 0 ? { ratingOrder: state.ratingOrder } : {}),
    review: state.review,
    ...(state.hintSeen ? { hintSeen: true } : {}),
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

/** A missing or malformed order reads as empty. Ids with no Rating, and repeats, are dropped. */
function parseOrder(value: unknown, ratings: Ratings): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const id of value) {
    if (typeof id === "string" && Object.prototype.hasOwnProperty.call(ratings, id)) seen.add(id);
  }
  return [...seen];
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
  if (typeof data.firstReviewDone !== "boolean") return initialState();
  const ratings = parseRatings(data.ratings);
  if (ratings === null) return initialState();
  const review = parseReview(data.review);
  if (review === undefined) return initialState();
  // Earlier versions: a pending nice job is a finished first review, a paused review is dropped.
  const legacyNiceJob = data.niceJobPending === true;
  const legacyPaused = data.paused === true;
  const ratingOrder = parseOrder(data.ratingOrder, ratings);
  return {
    firstReviewDone: data.firstReviewDone || legacyNiceJob,
    ratings,
    ...(ratingOrder.length > 0 ? { ratingOrder } : {}),
    review: legacyPaused ? null : review,
    ...(data.hintSeen === true ? { hintSeen: true as const } : {}),
    selectedId: null,
  };
}
