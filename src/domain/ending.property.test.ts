import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  amountFontSize,
  endingAnnouncement,
  endingCopy,
  endingSteps,
  endingSummary,
} from "./ending";
import { badgeOffset, ringMiddleY } from "./endingTarget";
import type { Purchase, Rating, Ratings, Review } from "./types";

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");

const purchaseArb = (id: string): fc.Arbitrary<Purchase> =>
  fc.record({
    id: fc.constant(id),
    store: fc.constant("Store"),
    amount: fc.integer({ min: 1, max: 2_000_000 }).map((c) => c / 100),
    date: fc.constant("2026-12-01"),
    category: fc.constantFrom("dining", "coffee", "shopping", "rides", ""),
    isRefund: fc.boolean(),
    needsCategory: fc.constant(false),
    pending: fc.boolean(),
    account: fc.constant("••42"),
  });

/** A purchase list, ratings for some of it, and a Review whose `rated` may name missing purchases. */
const scenarioArb = fc
  .integer({ min: 0, max: 12 })
  .chain((n) =>
    fc.tuple(
      fc.tuple(...Array.from({ length: n }, (_, i) => purchaseArb(`p${i}`))),
      fc.array(fc.option(ratingArb, { nil: undefined }), { minLength: n, maxLength: n }),
      fc.array(fc.integer({ min: 0, max: n + 2 }), { maxLength: 12 }),
    ),
  )
  .map(([purchases, rs, ratedIdx]) => {
    const ratings: Ratings = {};
    rs.forEach((r, i) => {
      if (r) ratings[`p${i}`] = r;
    });
    const rated = [...new Set(ratedIdx)].map((i) => `p${i}`);
    const review: Review = { ids: rated, kind: "later", cursor: rated.length, rated };
    return { purchases: purchases as Purchase[], ratings, review };
  });

const summaryArb = fc.record({
  reviewed: fc.integer({ min: 0, max: 500 }),
  worthIt: fc.integer({ min: 0, max: 500 }),
  cents: fc.integer({ min: 0, max: 99_999_999 }),
  categories: fc.constant([] as string[]),
});

// Feature: reviews, Property 12: An ending counts only this session
// **Validates: Requirements 6.5, 9.9, 10.4, 13.9, 13.10, 13.11**
describe("Feature: reviews, Property 12: An ending counts only this session", () => {
  it("counts rated ids that are present, not pending and not refunds, and adds Worth it cents", () => {
    fc.assert(
      fc.property(scenarioArb, ({ purchases, ratings, review }) => {
        const s = endingSummary(review, ratings, purchases);
        const counted = (review.rated ?? [])
          .map((id) => purchases.find((p) => p.id === id))
          .filter((p): p is Purchase => Boolean(p) && !p!.pending && !p!.isRefund);
        const worth = counted.filter((p) => ratings[p.id] === "worth-it");
        expect(s.reviewed).toBe(counted.length);
        expect(s.worthIt).toBe(worth.length);
        expect(s.worthIt).toBeLessThanOrEqual(s.reviewed);
        expect(s.cents).toBe(worth.reduce((sum, p) => sum + Math.round(p.amount * 100), 0));
      }),
      { numRuns: 100 },
    );
  });

  it("ignores any rating made outside the Review", () => {
    fc.assert(
      fc.property(scenarioArb, ratingArb, ({ purchases, ratings, review }, other) => {
        const outside = purchases.filter((p) => !(review.rated ?? []).includes(p.id));
        const changed: Ratings = { ...ratings };
        for (const p of outside) changed[p.id] = other;
        expect(endingSummary(review, changed, purchases)).toEqual(endingSummary(review, ratings, purchases));
      }),
      { numRuns: 100 },
    );
  });

  it("gives zeros with no Review", () => {
    expect(endingSummary(null, {}, [])).toEqual({ reviewed: 0, worthIt: 0, cents: 0, categories: [] });
  });
});

// Feature: reviews, Property 13: Ending steps follow the summary
// **Validates: Requirements 13.4, 13.7**
describe("Feature: reviews, Property 13: Ending steps follow the summary", () => {
  it("First has one step. Later has count alone, or count, worth and stats", () => {
    fc.assert(
      fc.property(summaryArb, (s) => {
        expect(endingSteps("first", s)).toEqual(["first"]);
        expect(endingSteps("later", s)).toEqual(s.worthIt > 0 ? ["count", "worth", "stats"] : ["count"]);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: reviews, Property 14: Ending words, dollars and the spoken result agree
// **Validates: Requirements 10.2, 10.3, 10.11, 10.13, 13.2, 13.5, 13.6, 13.14, 13.16**
describe("Feature: reviews, Property 14: Ending words, dollars and the spoken result agree", () => {
  it("uses the singular and plural words the pages show", () => {
    fc.assert(
      fc.property(summaryArb, (s) => {
        expect(endingCopy("count", s).words).toBe(s.reviewed === 1 ? "purchase reviewed" : "purchases reviewed");
        expect(endingCopy("worth", s).words).toBe(s.worthIt === 1 ? "was worth it" : "were worth it");
        const first = endingCopy("first", s);
        if (s.worthIt > 0) {
          expect(first.number).toBe(String(s.worthIt));
          expect(first.words).toBe(`of ${s.reviewed} ${s.worthIt === 1 ? "was" : "were"} worth it`);
        } else {
          expect(first.words).toBe(s.reviewed === 1 ? "purchase reviewed" : "purchases reviewed");
        }
      }),
      { numRuns: 100 },
    );
  });

  it("shows dollars with two decimals, and the font never grows as the text gets longer", () => {
    fc.assert(
      fc.property(summaryArb, (s) => {
        const copy = endingCopy("stats", s);
        expect(copy.number).toMatch(/^\$[\d,]+\.\d{2}$/);
        expect([60, 52, 46]).toContain(amountFontSize(copy.number));
        expect(amountFontSize(copy.number + "0")).toBeLessThanOrEqual(amountFontSize(copy.number));
      }),
      { numRuns: 100 },
    );
  });

  it("speaks the same words as the steps, leaving out steps that do not apply", () => {
    fc.assert(
      fc.property(summaryArb, (s) => {
        const later = endingAnnouncement("later", s);
        for (const step of endingSteps("later", s)) {
          const c = endingCopy(step, s);
          expect(later).toContain(`${c.number} ${c.words}.`);
        }
        expect(later.endsWith("This is your dashboard.")).toBe(true);
        if (s.worthIt === 0) expect(later).not.toContain("well spent");
        const first = endingAnnouncement("first", s);
        const c = endingCopy("first", s);
        expect(first).toBe(`Nice job. ${c.number} ${c.words}. This is your dashboard.`);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: reviews, Property 19: The ending lands on the measured middle
// **Validates: Requirements 14.3, 14.4, 14.5**
describe("Feature: reviews, Property 19: The ending lands on the measured middle", () => {
  it("is the rectangle's middle, and moves with it", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 900 }),
        fc.integer({ min: 1, max: 600 }),
        fc.integer({ min: -200, max: 200 }),
        fc.integer({ min: 300, max: 1200 }),
        fc.integer({ min: 0, max: 900 }),
        (top, height, d, vh, badgeMiddle) => {
          const mid = ringMiddleY({ top, height }, vh);
          expect(mid).toBe(top + height / 2);
          expect(ringMiddleY({ top: top + d, height }, vh)).toBe(mid + d);
          expect(badgeOffset(ringMiddleY({ top: top + d, height }, vh), badgeMiddle)).toBe(
            badgeOffset(mid, badgeMiddle) + d,
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it("falls back to 34% of the screen height with no rectangle", () => {
    fc.assert(
      fc.property(fc.integer({ min: 300, max: 1400 }), (vh) => {
        expect(ringMiddleY(null, vh)).toBeCloseTo(vh * 0.34, 6);
      }),
      { numRuns: 100 },
    );
  });
});
