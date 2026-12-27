/**
 * Which date the app counts as "today". The browser sends its local date in
 * `X-Client-Date`. It is used when it is a real calendar date within one day of
 * the server's UTC date. Otherwise today is the server's UTC date.
 */
const DAY_MS = 86_400_000;
const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

/** The time of a strict, real `YYYY-MM-DD` date at 00:00 UTC, or null. */
function dayStart(value: unknown): number | null {
  if (typeof value !== "string" || !DATE_SHAPE.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString().slice(0, 10) === value ? time : null;
}

export function chooseToday(clientDate: unknown, serverNow: Date): string {
  const utcToday = serverNow.toISOString().slice(0, 10);
  const client = dayStart(clientDate);
  const server = dayStart(utcToday);
  if (client === null || server === null) return utcToday;
  return Math.abs(client - server) <= DAY_MS ? (clientDate as string) : utcToday;
}
