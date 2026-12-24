import type { Purchase, Ratings, ReviewKind } from "./types";

/**
 * Choose the purchases for one review. Returns purchase ids, newest first.
 *
 * Eligible: not pending, not a refund, a non-empty category in `discretionary`, and no rating yet.
 * Same-date purchases stay in input order.
 * First review: the newest eligible purchase of each category, the `limit` categories whose newest
 * purchase is most recent, then any free places filled with the next most recent eligible purchases.
 * Later review: the most recent eligible purchases.
 */
export function selectReviewSet(
  purchases: readonly Purchase[],
  ratings: Ratings,
  discretionary: ReadonlySet<string>,
  kind: ReviewKind,
  limit = 5,
): string[] {
  // Array.prototype.sort is stable, so equal dates keep input order.
  const eligible = purchases
    .filter(
      (p) =>
        !p.pending &&
        !p.isRefund &&
        p.category !== "" &&
        discretionary.has(p.category) &&
        ratings[p.id] === undefined,
    )
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  let chosen: Purchase[];
  if (kind === "later") {
    chosen = eligible.slice(0, limit);
  } else {
    const seen = new Set<string>();
    const newestPerCategory: Purchase[] = [];
    for (const p of eligible) {
      if (!seen.has(p.category)) {
        seen.add(p.category);
        newestPerCategory.push(p);
      }
    }
    chosen = newestPerCategory.slice(0, limit);
    if (chosen.length < limit) {
      const taken = new Set(chosen);
      for (const p of eligible) {
        if (chosen.length >= limit) break;
        if (!taken.has(p)) chosen.push(p);
      }
    }
    // Restore newest-first order (ties: input order, which `eligible` order already reflects).
    const position = new Map(eligible.map((p, i) => [p, i]));
    chosen.sort((a, b) => position.get(a)! - position.get(b)!);
  }
  return chosen.map((p) => p.id);
}
