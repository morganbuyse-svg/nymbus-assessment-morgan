/** Where a person is in a Review: the fills for the progress bars, their spoken words, and the month line. */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** First review: one fill per step. Finished steps 1, the current step 0.5, the rest 0. `position` counts from 1. */
export function stepFills(position: number, total: number): number[] {
  const count = Math.max(0, Math.floor(total));
  const current = Math.min(Math.max(1, Math.floor(position)), Math.max(1, count));
  return Array.from({ length: count }, (_, i) => (i < current - 1 ? 1 : i === current - 1 ? 0.5 : 0));
}

/** Later review: the reviewed count plus a half, over the total, between 0 and 1. */
export function sessionFill(reviewed: number, total: number): number {
  if (!(total > 0)) return 0;
  return clamp01((Math.max(0, reviewed) + 0.5) / total);
}

/** Spoken words for the step bar, such as "Purchase 2 of 5". */
export function stepWords(position: number, total: number): string {
  return `Purchase ${position} of ${total}`;
}

/** Spoken words for the continuous bar, such as "2 of 17 reviewed". */
export function sessionWords(reviewed: number, total: number): string {
  return `${reviewed} of ${total} reviewed`;
}

/**
 * The line under the heading in a Later review, such as "December · 1 of 17".
 * The month is read from the `YYYY-MM-DD` text, never from a Date, so the time zone cannot change it.
 */
export function monthLine(date: string, position: number, total: number): string {
  const month = MONTHS[Number(date.slice(5, 7)) - 1] ?? "";
  return `${month} · ${position} of ${total}`;
}
