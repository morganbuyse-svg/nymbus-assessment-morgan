/**
 * Money helpers shared by the stats and the dashboard. Pure: no React, no storage.
 */

/** Whole percent of `part` in `whole`, rounded half up, in integer maths. A `whole` of 0 or less gives 0%. */
export function percentOf(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.floor((200 * part + whole) / (2 * whole));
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
