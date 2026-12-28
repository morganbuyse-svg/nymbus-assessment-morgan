import type { Purchase, Ratings, ReviewKind } from "./types";

const FIRST_REVIEW_SIZE = 5;
const CATEGORY_LIMIT = 2;
const SUBSCRIPTIONS = "subscriptions";

/** A store key is the name trimmed and lower-cased, so "Hulu " and "hulu" are one store. */
const storeKey = (p: Purchase) => p.store.trim().toLowerCase();

/**
 * Purchases that can be reviewed: not pending, not a refund, a non-empty category in `discretionary`,
 * and no rating yet. Newest first; same-date purchases keep list order.
 */
export function eligiblePurchases(
  purchases: readonly Purchase[],
  ratings: Ratings,
  discretionary: ReadonlySet<string>,
): Purchase[] {
  // Array.prototype.sort is stable, so equal dates keep input order.
  return purchases
    .filter(
      (p) =>
        !p.pending &&
        !p.isRefund &&
        p.category !== "" &&
        discretionary.has(p.category) &&
        ratings[p.id] === undefined,
    )
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/**
 * First-review choice over an already eligible, newest-first list, using the passes up to `maxPass`:
 * 1 strict (no Subscriptions, new store, at most two per category), 2 allow Subscriptions,
 * 3 allow a third from a category, 4 allow a repeated store. Each pass only adds purchases.
 * Returns the chosen purchases in newest-first order. Exported so tests can check each pass.
 */
export function chooseFirstReview(eligible: readonly Purchase[], maxPass: 1 | 2 | 3 | 4 = 4): Purchase[] {
  const chosen = new Set<Purchase>();
  const stores = new Set<string>();
  const perCategory = new Map<string, number>();
  for (let pass = 1; pass <= maxPass; pass++) {
    for (const p of eligible) {
      if (chosen.size >= FIRST_REVIEW_SIZE) break;
      if (chosen.has(p)) continue;
      if (pass < 2 && p.category === SUBSCRIPTIONS) continue;
      if (pass < 3 && (perCategory.get(p.category) ?? 0) >= CATEGORY_LIMIT) continue;
      if (pass < 4 && stores.has(storeKey(p))) continue;
      chosen.add(p);
      stores.add(storeKey(p));
      perCategory.set(p.category, (perCategory.get(p.category) ?? 0) + 1);
    }
  }
  return eligible.filter((p) => chosen.has(p));
}

/**
 * Choose the purchases for one review. Returns purchase ids, newest first.
 * First review: at most five, chosen by `chooseFirstReview`. Later review: every eligible purchase.
 */
export function selectReviewSet(
  purchases: readonly Purchase[],
  ratings: Ratings,
  discretionary: ReadonlySet<string>,
  kind: ReviewKind,
): string[] {
  const eligible = eligiblePurchases(purchases, ratings, discretionary);
  const chosen = kind === "later" ? eligible : chooseFirstReview(eligible);
  return chosen.map((p) => p.id);
}
