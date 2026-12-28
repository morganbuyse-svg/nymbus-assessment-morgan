import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import type { Purchase, Rating, Ratings } from "./types";
// The same function src/ui/Ring.tsx draws with (design-reference/helpers.js is checked against it in Ring.test.tsx).
import { ringPieces } from "../ui/ringPieces";

// Feature: dashboard, Property 3: The Ring keeps at most eight ordered pieces for any number of categories
// **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

const RUNS = { numRuns: 100 };
const EE = "everything-else";
const ID_POOL = [...Array.from({ length: 30 }, (_, i) => `cat${String(i).padStart(2, "0")}`), EE, ""];
// Half a pixel of rounding in x and y on a radius-130 circle, as a fraction of the full turn, with room to spare.
const TOLERANCE = 0.001;

const lineArb = fc.record({
  category: fc.constantFrom(...ID_POOL),
  // A mix of tiny and huge amounts, so one category can dwarf the others.
  cents: fc.oneof(fc.integer({ min: 1, max: 500 }), fc.integer({ min: 1, max: 5_000_000 })),
  rating: fc.constantFrom<Rating>("worth-it", "not-worth-it"),
});

const scenarioArb = fc.array(lineArb, { minLength: 0, maxLength: 60 });

const toPurchases = (lines: { category: string; cents: number; rating: Rating }[]) => {
  const ratings: Ratings = {};
  const purchases: Purchase[] = lines.map((l, i) => {
    ratings[`p${i}`] = l.rating;
    return {
      id: `p${i}`,
      store: `Store ${i}`,
      amount: l.cents / 100,
      date: "2025-01-10",
      category: l.category,
      isRefund: false,
      needsCategory: l.category === "",
      pending: false,
      account: "••42",
    };
  });
  return { purchases, ratings };
};

const rated = (t: { worthCents: number; notWorthCents: number }) => t.worthCents + t.notWorthCents;

/** Fraction of the full turn (0 to 1, clockwise from the top) of a point on the Ring. */
const turn = (p: { x: number; y: number }) => {
  const t = Math.atan2(p.x - 148, 148 - p.y) / (2 * Math.PI);
  return t < 0 ? t + 1 : t;
};

describe("Feature: dashboard, Property 3: The Ring keeps at most eight ordered pieces for any number of categories", () => {
  it("returns at most eight ordered totals that sum to Rated_Money, each Ring piece at 5% or more", () => {
    fc.assert(
      fc.property(scenarioArb, (lines) => {
        const { purchases, ratings } = toPurchases(lines);
        const m = buildDashboard({
          purchases,
          ratings,
          ratingOrder: [],
          discretionary: new Set<string>(),
          today: "2025-01-15",
        });

        // Reference: cents per category, with an empty category counting as Everything else.
        const per = new Map<string, number>();
        for (const l of lines) {
          const id = l.category === "" ? EE : l.category;
          per.set(id, (per.get(id) ?? 0) + l.cents);
        }
        const others = [...per.entries()]
          .filter(([id]) => id !== EE)
          .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
        const expectedHead = others.slice(0, 7);
        const expectedRest =
          others.slice(7).reduce((s, [, c]) => s + c, 0) + (per.get(EE) ?? 0);

        const totals = m.ringTotals;
        expect(totals.length).toBeLessThanOrEqual(8);
        expect(totals.length).toBe(expectedHead.length + (expectedRest > 0 ? 1 : 0));

        // Up to seven largest, descending (ties by id), then Everything else last.
        const head = expectedRest > 0 ? totals.slice(0, -1) : totals;
        expect(head.map((t) => [t.category, rated(t)])).toEqual(expectedHead);
        if (expectedRest > 0) {
          const last = totals[totals.length - 1];
          expect(last.category).toBe(EE);
          expect(rated(last)).toBe(expectedRest);
        }
        expect(totals.filter((t) => t.category === EE).length).toBeLessThanOrEqual(1);

        // Cents sum to Rated_Money.
        expect(totals.reduce((s, t) => s + rated(t), 0)).toBe(m.ratedCents);

        // Each piece the Ring draws takes at least 5%, read from consecutive icon positions.
        const pieces = ringPieces(
          totals.map((t) => ({ id: t.category, worthIt: t.worthCents / 100, notWorthIt: t.notWorthCents / 100 })),
        );
        expect(pieces).toHaveLength(totals.length);
        if (pieces.length === 1) return; // One piece is the whole Ring.
        const at = pieces.map((p) => turn(p.icon));
        pieces.forEach((_, i) => {
          const next = i === pieces.length - 1 ? at[0] + 1 : at[i + 1];
          let len = next - at[i];
          if (len < 0) len += 1;
          expect(len).toBeGreaterThanOrEqual(0.05 - TOLERANCE);
        });
      }),
      RUNS,
    );
  });

  it("keeps the 5% floor in the worst case: one huge category and many tiny ones", () => {
    const lines = [
      { category: "cat00", cents: 100_000_000, rating: "worth-it" as Rating },
      ...Array.from({ length: 29 }, (_, i) => ({ category: `cat${String(i + 1).padStart(2, "0")}`, cents: 1, rating: "not-worth-it" as Rating })),
    ];
    const { purchases, ratings } = toPurchases(lines);
    const m = buildDashboard({ purchases, ratings, ratingOrder: [], discretionary: new Set<string>(), today: "2025-01-15" });
    expect(m.ringTotals).toHaveLength(8);
    const pieces = ringPieces(
      m.ringTotals.map((t) => ({ id: t.category, worthIt: t.worthCents / 100, notWorthIt: t.notWorthCents / 100 })),
    );
    const at = pieces.map((p) => turn(p.icon));
    const gaps = at.map((a, i) => (((i === 7 ? at[0] + 1 : at[i + 1]) - a) + 1) % 1);
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(0.05 - TOLERANCE);
  });
});
