/**
 * What an ending says and which steps it plays. Pure: no React, no storage.
 *
 * Every number comes from the ids rated in this Review (`review.rated`), never from all ratings.
 * Money is added in whole cents. Missing, pending and refund purchases are in no number.
 */
import { formatMoney } from "./money";
import type { Purchase, Ratings, Review, ReviewKind } from "./types";

export interface EndingSummary {
  /** Purchases rated in this Review that are present, not pending and not refunds. Left out counts. */
  reviewed: number;
  /** Of those, how many were rated Worth it. */
  worthIt: number;
  /** Sum of the Worth it amounts, in whole cents. */
  cents: number;
  /** Categories with Worth it money in this Review, largest amount first. Ties keep first-seen order. */
  categories: string[];
}

export type EndingStep = "first" | "count" | "worth" | "stats";

export interface EndingCopy {
  /** "Nice job!" where the page shows it. */
  heading?: string;
  /** The big text on the badge. */
  number: string;
  /** The words under it. */
  words: string;
  /** What a screen reader hears for this step. */
  spoken: string;
}

const toCents = (dollars: number): number => Math.round(dollars * 100);

/** Count only this Review: its `rated` ids, and only purchases that are in the list and are real spending. */
export function endingSummary(
  review: Review | null,
  ratings: Ratings,
  purchases: readonly Purchase[],
): EndingSummary {
  const byId = new Map(purchases.map((p) => [p.id, p]));
  let reviewed = 0;
  let worthIt = 0;
  let cents = 0;
  const perCategory = new Map<string, number>();
  for (const id of new Set(review?.rated ?? [])) {
    const p = byId.get(id);
    if (!p || p.pending || p.isRefund) continue;
    reviewed += 1;
    if (ratings[id] !== "worth-it") continue;
    worthIt += 1;
    const c = toCents(p.amount);
    cents += c;
    if (p.category) perCategory.set(p.category, (perCategory.get(p.category) ?? 0) + c);
  }
  const categories = [...perCategory.entries()].sort((a, b) => b[1] - a[1]).map(([category]) => category);
  return { reviewed, worthIt, cents, categories };
}

/** The First review has one step. A Later review has "count", and when something was worth it, "worth" and "stats". */
export function endingSteps(kind: ReviewKind, summary: EndingSummary): EndingStep[] {
  if (kind === "first") return ["first"];
  return summary.worthIt > 0 ? ["count", "worth", "stats"] : ["count"];
}

const reviewedWords = (n: number): string => (n === 1 ? "purchase reviewed" : "purchases reviewed");
const worthWords = (n: number): string => (n === 1 ? "was worth it" : "were worth it");

/** The words for one step, as the pages show them. */
export function endingCopy(step: EndingStep, summary: EndingSummary): EndingCopy {
  const { reviewed, worthIt, cents } = summary;
  const make = (heading: string | undefined, number: string, words: string): EndingCopy => ({
    heading,
    number,
    words,
    spoken: `${heading ? `${heading.replace(/!$/, ".")} ` : ""}${number} ${words}`,
  });
  switch (step) {
    case "first":
      return worthIt > 0
        ? make("Nice job!", String(worthIt), `of ${reviewed} ${worthWords(worthIt)}`)
        : make("Nice job!", String(reviewed), reviewedWords(reviewed));
    case "count":
      return make(undefined, String(reviewed), reviewedWords(reviewed));
    case "worth":
      return make("Nice job!", String(worthIt), worthWords(worthIt));
    case "stats":
      return make("Nice job!", formatMoney(cents / 100), "was well spent");
  }
}

/** Font size in px for the dollar amount: 60, then 52 and 46 for longer text, so it fits the badge. */
export function amountFontSize(text: string): 60 | 52 | 46 {
  if (text.length <= 7) return 60;
  if (text.length <= 9) return 52;
  return 46;
}

/** The whole result in one go, for Reduced_Motion. Leaves out the parts that do not apply. */
export function endingAnnouncement(kind: ReviewKind, summary: EndingSummary): string {
  const tail = "This is your dashboard.";
  if (kind === "first") {
    const c = endingCopy("first", summary);
    return `Nice job. ${c.number} ${c.words}. ${tail}`;
  }
  const parts = endingSteps("later", summary).map((step) => {
    const c = endingCopy(step, summary);
    return `${c.number} ${c.words}.`;
  });
  return [...parts, tail].join(" ");
}
