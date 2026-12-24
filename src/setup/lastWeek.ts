/**
 * Last week count and heading for screen 09.
 * Pure: no React, no storage, no network. Dates are `YYYY-MM-DD` strings.
 */
import type { Purchase } from "../domain/types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days since the epoch for a `YYYY-MM-DD` date, or NaN when it isn't one. */
function dayNumber(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return NaN;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  // Reject dates that roll over, such as 2024-02-31.
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return NaN;
  return ms / DAY_MS;
}

/**
 * Counts purchases dated from `today - 6` to `today`, both included,
 * that are not pending and not refunds.
 */
export function lastWeekCount(purchases: Purchase[], today: string): number {
  const end = dayNumber(today);
  if (Number.isNaN(end)) return 0;
  const start = end - 6;
  let count = 0;
  for (const p of purchases) {
    if (p.pending || p.isRefund) continue;
    const day = dayNumber(p.date);
    if (day >= start && day <= end) count += 1;
  }
  return count;
}

/** "N purchases in the last week", or "1 purchase in the last week" when N is 1. */
export function lastWeekHeading(count: number): string {
  return `${count} ${count === 1 ? "purchase" : "purchases"} in the last week`;
}
