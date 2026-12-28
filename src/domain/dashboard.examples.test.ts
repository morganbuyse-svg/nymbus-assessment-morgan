import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import type { DashboardInput } from "./dashboard";
import { formatMoney, percentOf } from "./money";
import type { Purchase, Rating } from "./types";

// Hand-worked examples for buildDashboard. Requirements 2.2, 2.3, 2.4, 2.5, 2.9, 5.8.

const buy = (id: string, amount: number, category: string, extra: Partial<Purchase> = {}): Purchase => ({
  id,
  store: `Store ${id}`,
  amount,
  date: "2025-12-10",
  category,
  isRefund: false,
  needsCategory: category === "",
  pending: false,
  account: "••42",
  ...extra,
});

const run = (purchases: Purchase[], ratings: Record<string, Rating>, over: Partial<DashboardInput> = {}) =>
  buildDashboard({
    purchases,
    ratings,
    ratingOrder: [],
    discretionary: new Set<string>(),
    today: "2025-12-27",
    ...over,
  });

const dollars = (cents: number) => formatMoney(cents / 100);
const rate = (m: ReturnType<typeof run>) => percentOf(m.worthCents, m.ratedCents);

describe("buildDashboard hand-worked examples", () => {
  it("one $12.50 Worth it rating: 100%, Worth it $12.50, Not worth it $0.00", () => {
    // 1250 cents worth, 0 not worth, rated 1250. Rate = 1250 / 1250 = 100%.
    const m = run([buy("a", 12.5, "dining")], { a: "worth-it" });
    expect(m.hasRatings).toBe(true);
    expect(`${rate(m)}%`).toBe("100%");
    expect(dollars(m.worthCents)).toBe("$12.50");
    expect(dollars(m.notWorthCents)).toBe("$0.00");
  });

  it("Shopping $248 worth + $64 not worth, Dining $10 not worth: 77%, Shopping 79%, shares 97% and 3%", () => {
    const m = run(
      [buy("s1", 248, "shopping"), buy("s2", 64, "shopping"), buy("d1", 10, "dining")],
      { s1: "worth-it", s2: "not-worth-it", d1: "not-worth-it" },
    );
    // Rated = 24800 + 6400 + 1000 = 32200. Worth = 24800.
    expect(m.ratedCents).toBe(32200);
    // Rate = 248 / 322 = 77.02%, so 77%.
    expect(rate(m)).toBe(77);
    const shopping = m.ringTotals.find((t) => t.category === "shopping")!;
    const dining = m.ringTotals.find((t) => t.category === "dining")!;
    // Shopping rate = 248 / (248 + 64) = 248 / 312 = 79.49%, so 79%.
    expect(percentOf(shopping.worthCents, shopping.worthCents + shopping.notWorthCents)).toBe(79);
    // Shares of the Ring: Shopping 312 / 322 = 96.89%, so 97%. Dining 10 / 322 = 3.11%, so 3%.
    expect(percentOf(shopping.worthCents + shopping.notWorthCents, m.ratedCents)).toBe(97);
    expect(percentOf(dining.worthCents + dining.notWorthCents, m.ratedCents)).toBe(3);
    // Largest first.
    expect(m.ringTotals.map((t) => t.category)).toEqual(["shopping", "dining"]);
  });

  it("1 of 8 rounds half up to 13%", () => {
    // 1 / 8 = 12.5%, a tie, which rounds up to 13%.
    expect(percentOf(1, 8)).toBe(13);
    // Same through the model: $1.00 worth it, $7.00 not worth it. 100 / 800 = 12.5%.
    const m = run([buy("a", 1, "coffee"), buy("b", 7, "coffee")], { a: "worth-it", b: "not-worth-it" });
    expect(rate(m)).toBe(13);
  });

  it("five ratings give $546.70 across 5 categories", () => {
    // 120.00 + 89.50 + 45.20 + 250.00 + 42.00 = 546.70
    const ps = [
      buy("a", 120, "dining"),
      buy("b", 89.5, "shopping"),
      buy("c", 45.2, "coffee"),
      buy("d", 250, "rides"),
      buy("e", 42, "subscriptions"),
    ];
    const m = run(ps, { a: "worth-it", b: "not-worth-it", c: "worth-it", d: "worth-it", e: "not-worth-it" });
    expect(m.ratedCents).toBe(54670);
    expect(dollars(m.ratedCents)).toBe("$546.70");
    expect(m.categoryCount).toBe(5);
    expect(m.ringTotals).toHaveLength(5);
    expect(m.ratingCount).toBe(5);
    // Worth = 120.00 + 45.20 + 250.00 = 415.20. Not worth = 89.50 + 42.00 = 131.50.
    expect(dollars(m.worthCents)).toBe("$415.20");
    expect(dollars(m.notWorthCents)).toBe("$131.50");
  });

  it("pending, refund, Left out, unrated and missing purchases change no figure", () => {
    const base = [buy("a", 30, "dining"), buy("b", 10, "dining")];
    const baseRatings: Record<string, Rating> = { a: "worth-it", b: "not-worth-it" };
    const before = run(base, baseRatings);
    // Rated = 4000, worth = 3000, rate = 30 / 40 = 75%.
    expect(before.ratedCents).toBe(4000);
    expect(rate(before)).toBe(75);

    const extras = [
      buy("pend", 99, "dining", { pending: true }),
      buy("ref", 55, "dining", { isRefund: true }),
      buy("left", 77, "shopping"),
      buy("none", 66, "coffee"),
    ];
    const after = run([...base, ...extras], {
      ...baseRatings,
      pend: "worth-it",
      ref: "not-worth-it",
      left: "left-out",
      ghost: "worth-it", // rated, but not in the purchase list
    });
    expect(after.ratedCents).toBe(before.ratedCents);
    expect(after.worthCents).toBe(before.worthCents);
    expect(after.notWorthCents).toBe(before.notWorthCents);
    expect(after.ratingCount).toBe(2);
    expect(after.categoryCount).toBe(1);
    expect(after.ringTotals).toEqual(before.ringTotals);
    expect(rate(after)).toBe(75);
    expect(after.recentIds).not.toContain("ghost");
    expect(after.recentIds).not.toContain("left");
    expect(after.recentIds).not.toContain("pend");
    expect(after.recentIds).not.toContain("ref");
  });

  it("a rated Worth it $0.00 gives 0% and $0.00", () => {
    // Rated = 0 cents, but there is a Counted_Purchase, so there are ratings.
    const m = run([buy("z", 0, "dining")], { z: "worth-it" });
    expect(m.hasRatings).toBe(true);
    expect(m.ratingCount).toBe(1);
    expect(m.ratedCents).toBe(0);
    expect(dollars(m.ratedCents)).toBe("$0.00");
    expect(dollars(m.worthCents)).toBe("$0.00");
    expect(dollars(m.notWorthCents)).toBe("$0.00");
    // percentOf guards a whole of 0, so the zero-money rate is "0%".
    expect(percentOf(m.worthCents, m.ratedCents)).toBe(0);
    expect(`${rate(m)}%`).toBe("0%");
  });
});
