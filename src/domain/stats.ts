/**
 * Dashboard figures and the copy that goes with them. Pure: no React, no storage.
 *
 * Money is added in whole cents, so sums and rounding never drift on floating point.
 * A purchase counts only when it is in the list and rated `worth-it` or `not-worth-it`.
 * Left-out, unrated and missing purchases contribute nothing.
 */
import { categoryLabel } from "./categories";
import type { Purchase, Rating, Ratings } from "./types";

/** Ratings needed before the rate and gauge show. */
export const RATINGS_NEEDED = 5;

export interface CategoryRow {
  /** Category id. Empty when the purchase had none. */
  category: string;
  /** Display name, such as "Dining out". */
  label: string;
  /** Share of this category's rated money that was worth it, whole percent. */
  percent: number;
}

export interface GaugePiece {
  id: string;
  /** Start and end of the piece along the gauge, in percent. The last piece ends at exactly 100. */
  start: number;
  end: number;
  rating: "worth-it" | "not-worth-it";
}

export interface Stats {
  ratedCount: number;
  worthItCount: number;
  /** Dollars. */
  ratedAmount: number;
  /** Dollars. */
  worthItAmount: number;
  /** Worth-it share by amount, whole percent. Null when nothing is rated. */
  rate: number | null;
  /** True when the rate and gauge may be shown (five or more rated). */
  showRate: boolean;
  /** Worth-it amount in whole dollars, rounded half up. */
  total: number;
  /** Ratings still needed before the rate shows. Zero once there are five. */
  ratingsLeft: number;
  /** One row per category with a rated purchase, largest rated amount first. */
  rows: CategoryRow[];
  /** Pieces in gauge order. Widths sum to 100 when anything is rated. */
  gauge: GaugePiece[];
}

interface RatedItem {
  id: string;
  category: string;
  cents: number;
  rating: "worth-it" | "not-worth-it";
}

const toCents = (dollars: number): number => Math.round(dollars * 100);

/** Whole percent of `part` in `whole`, rounded half up, in integer maths. `whole` must be above 0. */
function percentOf(part: number, whole: number): number {
  return Math.floor((200 * part + whole) / (2 * whole));
}

function ratedItems(purchases: Purchase[], ratings: Ratings): RatedItem[] {
  const items: RatedItem[] = [];
  for (const p of purchases) {
    // Pending purchases and refunds are in no figure, even if they carry a rating.
    if (p.pending || p.isRefund) continue;
    const rating = ratings[p.id];
    if (rating === "worth-it" || rating === "not-worth-it") {
      items.push({ id: p.id, category: p.category, cents: toCents(p.amount), rating });
    }
  }
  return items;
}

/** Worth-it pieces first, then not-worth-it, each largest first. Ties keep input order. */
function ordered(items: RatedItem[]): RatedItem[] {
  const group = (r: RatedItem["rating"]) =>
    items.filter((i) => i.rating === r).sort((a, b) => b.cents - a.cents); // sort is stable
  return [...group("worth-it"), ...group("not-worth-it")];
}

/** Purchase ids of every rated purchase in gauge order. */
export function gaugeOrder(purchases: Purchase[], ratings: Ratings): string[] {
  return ordered(ratedItems(purchases, ratings)).map((i) => i.id);
}

export function computeStats(purchases: Purchase[], ratings: Ratings): Stats {
  const items = ratedItems(purchases, ratings);
  const sorted = ordered(items);

  const ratedCents = items.reduce((s, i) => s + i.cents, 0);
  const worthCents = items.reduce((s, i) => s + (i.rating === "worth-it" ? i.cents : 0), 0);
  const worthItCount = items.filter((i) => i.rating === "worth-it").length;

  const rate = items.length > 0 && ratedCents > 0 ? percentOf(worthCents, ratedCents) : null;

  // Category rows, in order of first appearance, then sorted by rated amount.
  const byCategory = new Map<string, { rated: number; worth: number }>();
  for (const i of items) {
    const c = byCategory.get(i.category) ?? { rated: 0, worth: 0 };
    c.rated += i.cents;
    if (i.rating === "worth-it") c.worth += i.cents;
    byCategory.set(i.category, c);
  }
  const rows: CategoryRow[] = [...byCategory.entries()]
    .sort((a, b) => b[1].rated - a[1].rated)
    .map(([category, c]) => ({
      category,
      label: categoryLabel(category),
      percent: c.rated > 0 ? percentOf(c.worth, c.rated) : 0,
    }));

  // Gauge pieces: cumulative edges, so pieces touch and the last one ends at 100.
  const gauge: GaugePiece[] = [];
  let running = 0;
  sorted.forEach((i, index) => {
    const start = ratedCents > 0 ? (running / ratedCents) * 100 : 0;
    running += i.cents;
    const last = index === sorted.length - 1;
    const end = last ? 100 : ratedCents > 0 ? (running / ratedCents) * 100 : 0;
    gauge.push({ id: i.id, start, end, rating: i.rating });
  });

  return {
    ratedCount: items.length,
    worthItCount,
    ratedAmount: ratedCents / 100,
    worthItAmount: worthCents / 100,
    rate,
    showRate: items.length >= RATINGS_NEEDED,
    total: Math.floor((worthCents + 50) / 100),
    ratingsLeft: Math.max(0, RATINGS_NEEDED - items.length),
    rows,
    gauge,
  };
}

const wholeFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const centsFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "$1,234" for headline numbers. */
export function formatDollars(amount: number): string {
  return wholeFormat.format(amount);
}

/** "$248.00" for lists and spoken values. */
export function formatMoney(amount: number): string {
  return centsFormat.format(amount);
}

export const NOTHING_WORTH_IT_TEXT = "Nothing felt worth it this time, and that's useful to know.";
export const HAPPILY_SPEND_TEXT = "you'd happily spend again";

/**
 * The total card. The amount is null only when something is rated and nothing is worth it.
 * With nothing rated at all, the card shows "$0".
 */
export function totalCopy(stats: Stats): { amount: string | null; text: string } {
  if (stats.worthItCount === 0 && stats.ratedCount >= 1) {
    return { amount: null, text: NOTHING_WORTH_IT_TEXT };
  }
  return { amount: formatDollars(stats.total), text: HAPPILY_SPEND_TEXT };
}

export interface NiceJobCopy {
  /** Full badge text, such as "3 purchases worth it to you". */
  badge: string;
  /** The number on the badge. */
  badgeNumber: number;
  /** The words after the number, such as "purchases worth it to you". */
  badgeWords: string;
  heading: string;
}

/** Copy for the nice job screen. `reviewedCount` is the size of the review set. */
export function niceJobCopy(stats: Stats, reviewedCount: number): NiceJobCopy {
  if (stats.worthItCount >= 1) {
    const badgeNumber = stats.worthItCount;
    const badgeWords = badgeNumber === 1 ? "purchase worth it to you" : "purchases worth it to you";
    return {
      badge: `${badgeNumber} ${badgeWords}`,
      badgeNumber,
      badgeWords,
      heading: `Nice job! ${formatDollars(stats.total)} went to things you value.`,
    };
  }
  const badgeWords = reviewedCount === 1 ? "purchase reviewed" : "purchases reviewed";
  return {
    badge: `${reviewedCount} ${badgeWords}`,
    badgeNumber: reviewedCount,
    badgeWords,
    heading: "Nice job! You're getting clear on what's worth it to you.",
  };
}

const RATING_WORDS: Record<Rating, string> = {
  "worth-it": "worth it",
  "not-worth-it": "not worth it",
  "left-out": "left out",
};

/** Spoken value for a gauge piece, such as "Field Study Coats, $248.00, not worth it". */
export function sliderLabel(p: Purchase, r: Rating): string {
  return `${p.store}, ${formatMoney(p.amount)}, ${RATING_WORDS[r]}`;
}
