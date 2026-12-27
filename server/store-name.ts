export const STORE_MAX = 40;
export const STORE_FALLBACK = "Purchase";

/** Drops every whitespace-separated token with a run of four or more digits, cuts to 40 characters, and falls back to a plain name. */
export function cleanStoreName(raw: string): string {
  const cleaned = raw
    .split(/\s+/)
    .filter((token) => token !== "" && !/\d{4,}/.test(token))
    .join(" ")
    .slice(0, STORE_MAX)
    .trim();
  return cleaned === "" ? STORE_FALLBACK : cleaned;
}
