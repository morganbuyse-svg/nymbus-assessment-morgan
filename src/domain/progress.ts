import type { Purchase, Ratings, Review } from "./types";

export interface Progress {
  /** Ids gone through, in saved order: rated (any rating) or missing from the purchase list. */
  done: string[];
  /** First id in saved order that is present and unrated, or null when none. */
  current: string | null;
  complete: boolean;
  /** 1-based N for "N of M". Equals `total` once complete. */
  position: number;
  /** M: the size of the saved review set. */
  total: number;
  /** Count of done ids, including missing ones. */
  reviewedCount: number;
}

/** Decides what is done in a review. A saved id missing from `purchases` counts as done and is never current. */
export function progress(
  review: Pick<Review, "ids">,
  purchases: readonly Pick<Purchase, "id">[],
  ratings: Ratings,
): Progress {
  const present = new Set(purchases.map((p) => p.id));
  const done: string[] = [];
  let current: string | null = null;
  let currentIndex = -1;
  review.ids.forEach((id, index) => {
    const isDone = !present.has(id) || Object.prototype.hasOwnProperty.call(ratings, id);
    if (isDone) {
      done.push(id);
    } else if (current === null) {
      current = id;
      currentIndex = index;
    }
  });
  const total = review.ids.length;
  const complete = current === null;
  return {
    done,
    current,
    complete,
    position: complete ? total : currentIndex + 1,
    total,
    reviewedCount: done.length,
  };
}
