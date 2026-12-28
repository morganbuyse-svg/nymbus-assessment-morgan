/**
 * Everything the Dashboard shows, worked out in one place. Pure: no React, no storage, no network, no `Date`.
 * Money is whole cents. The rate uses `percentOf`, so the screen and the tests round the same way.
 */
import { categoryLabel } from "./categories";
import { eligiblePurchases } from "./selectReviewSet";
import type { Purchase, Ratings } from "./types";

export interface DashboardInput {
  purchases: readonly Purchase[];
  ratings: Ratings;
  /** Purchase ids, most recent first. */
  ratingOrder: readonly string[];
  /** Picked spending types. */
  discretionary: ReadonlySet<string>;
  /** "YYYY-MM-DD" from /api/purchases. */
  today: string;
}

/** One total the Ring draws. Cents are whole numbers. */
export interface CategoryTotal {
  /** "everything-else" for the last piece. */
  category: string;
  label: string;
  worthCents: number;
  notWorthCents: number;
}

export interface DashboardModel {
  /** Any Counted_Purchase. The rate is `percentOf(worthCents, ratedCents)` when true. */
  hasRatings: boolean;
  ratedCents: number;
  worthCents: number;
  notWorthCents: number;
  /** Counted_Purchases. */
  ratingCount: number;
  /** At most eight: the Ring_Categories, then Everything else. */
  ringTotals: CategoryTotal[];
  /** Every category with a Counted_Purchase. */
  categoryCount: number;
  /** Up to five categories with purchases waiting to be rated. */
  waitingCategories: string[];
  /** At most four. */
  recentIds: string[];
  readyCount: number;
  bannerLabel: "Start rating" | "Keep rating" | null;
  /** Purchases in the month of Today, not pending and not refunds. */
  monthCount: number;
  /** "December", from Today's text. Empty when Today is malformed. */
  monthName: string;
}

const EVERYTHING_ELSE = "everything-else";
const MAX_RING_CATEGORIES = 7;
const MAX_WAITING = 5;
const MAX_RECENT = 4;
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const rated = (t: CategoryTotal) => t.worthCents + t.notWorthCents;

/**
 * Caps the category totals for the Ring: the seven biggest categories other than Everything else
 * (largest first, ties by id), then one last Everything else total holding every other category
 * and the Everything else category itself. That last total is dropped when it is zero.
 */
export function ringTotals(totals: CategoryTotal[]): CategoryTotal[] {
  const others = totals
    .filter((t) => t.category !== EVERYTHING_ELSE)
    .sort((a, b) => rated(b) - rated(a) || (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));
  const kept = others.slice(0, MAX_RING_CATEGORIES);
  const rest = [...others.slice(MAX_RING_CATEGORIES), ...totals.filter((t) => t.category === EVERYTHING_ELSE)];
  const merged: CategoryTotal = {
    category: EVERYTHING_ELSE,
    label: categoryLabel(EVERYTHING_ELSE),
    worthCents: rest.reduce((s, t) => s + t.worthCents, 0),
    notWorthCents: rest.reduce((s, t) => s + t.notWorthCents, 0),
  };
  return rated(merged) === 0 ? kept : [...kept, merged];
}

/** The month number (1 to 12) in "YYYY-MM-DD" text, or null when the text is not in that shape. */
function monthOf(today: string): number | null {
  const m = /^\d{4}-(\d{2})-\d{2}/.exec(today);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 12 ? n : null;
}

export function buildDashboard(input: DashboardInput): DashboardModel {
  const { purchases, ratings, ratingOrder, discretionary, today } = input;

  // Counted_Purchases: in the list, not pending, not a refund, rated Worth it or Not worth it.
  const counted = purchases.filter(
    (p) => !p.pending && !p.isRefund && (ratings[p.id] === "worth-it" || ratings[p.id] === "not-worth-it"),
  );

  let worthCents = 0;
  let notWorthCents = 0;
  const byCategory = new Map<string, CategoryTotal>();
  for (const p of counted) {
    const cents = Math.round(p.amount * 100);
    const category = p.category === "" ? EVERYTHING_ELSE : p.category;
    let t = byCategory.get(category);
    if (!t) {
      t = { category, label: categoryLabel(category), worthCents: 0, notWorthCents: 0 };
      byCategory.set(category, t);
    }
    if (ratings[p.id] === "worth-it") {
      worthCents += cents;
      t.worthCents += cents;
    } else {
      notWorthCents += cents;
      t.notWorthCents += cents;
    }
  }

  const eligible = eligiblePurchases(purchases, ratings, discretionary);
  const waitingCategories: string[] = [];
  for (const p of eligible) {
    if (waitingCategories.length === MAX_WAITING) break;
    if (!waitingCategories.includes(p.category)) waitingCategories.push(p.category);
  }

  // Recent_List: ordered ids first, then the other ratings by date, newest first, list order for equal dates.
  const countedIds = new Set(counted.map((p) => p.id));
  const ordered: string[] = [];
  for (const id of ratingOrder) if (countedIds.has(id) && !ordered.includes(id)) ordered.push(id);
  const orderedSet = new Set(ordered);
  const unordered = counted
    .filter((p) => !orderedSet.has(p.id))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .map((p) => p.id);
  const recentIds = [...ordered, ...unordered.filter((id, i) => unordered.indexOf(id) === i)].slice(0, MAX_RECENT);

  const month = monthOf(today);
  const monthPrefix = today.slice(0, 7);
  const monthCount =
    month === null ? 0 : purchases.filter((p) => !p.pending && !p.isRefund && p.date.slice(0, 7) === monthPrefix).length;

  const readyCount = eligible.length;
  return {
    hasRatings: counted.length > 0,
    ratedCents: worthCents + notWorthCents,
    worthCents,
    notWorthCents,
    ratingCount: counted.length,
    ringTotals: ringTotals([...byCategory.values()]),
    categoryCount: byCategory.size,
    waitingCategories,
    recentIds,
    readyCount,
    bannerLabel: readyCount === 0 ? null : counted.length > 0 ? "Keep rating" : "Start rating",
    monthCount,
    monthName: month === null ? "" : MONTH_NAMES[month - 1],
  };
}
