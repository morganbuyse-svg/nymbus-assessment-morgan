import { describe, expect, it } from "vitest";
import { computeStats, gaugeOrder, niceJobCopy, sliderLabel, totalCopy } from "./stats";
import type { Purchase, Ratings } from "./types";

function p(id: string, amount: number, category = "dining", store = id): Purchase {
  return {
    id,
    store,
    amount,
    date: "2025-01-01",
    category,
    isRefund: false,
    needsCategory: false,
    pending: false,
    account: "••42",
  };
}

describe("computeStats", () => {
  const purchases = [p("a", 10.5, "dining"), p("b", 20, "dining"), p("c", 30, "shopping"), p("d", 5, "coffee"), p("e", 1, "rides")];

  it("is empty with no ratings", () => {
    const s = computeStats(purchases, {});
    expect(s).toMatchObject({ ratedCount: 0, rate: null, showRate: false, total: 0, ratingsLeft: 5, rows: [], gauge: [] });
  });

  it("works by amount and ignores left-out and missing purchases", () => {
    const ratings: Ratings = { a: "worth-it", b: "not-worth-it", c: "left-out", gone: "worth-it" };
    const s = computeStats(purchases, ratings);
    expect(s.ratedCount).toBe(2);
    expect(s.worthItCount).toBe(1);
    expect(s.ratedAmount).toBe(30.5);
    expect(s.worthItAmount).toBe(10.5);
    expect(s.rate).toBe(34); // 10.5 / 30.5
    expect(s.total).toBe(11); // 10.5 rounds half up
    expect(s.rows).toEqual([{ category: "dining", label: "Dining out", percent: 34 }]);
  });

  it("ignores pending purchases and refunds even when they have a rating", () => {
    const list = [p("a", 10), { ...p("b", 20), pending: true }, { ...p("c", 30), isRefund: true }];
    const s = computeStats(list, { a: "worth-it", b: "worth-it", c: "not-worth-it" });
    expect(s.ratedCount).toBe(1);
    expect(s.ratedAmount).toBe(10);
    expect(s.gauge.map((g) => g.id)).toEqual(["a"]);
  });

  it("shows the rate only from five ratings", () => {
    const four: Ratings = { a: "worth-it", b: "worth-it", c: "worth-it", d: "worth-it" };
    expect(computeStats(purchases, four)).toMatchObject({ showRate: false, ratingsLeft: 1 });
    const five = { ...four, e: "not-worth-it" } as Ratings;
    expect(computeStats(purchases, five)).toMatchObject({ showRate: true, ratingsLeft: 0 });
  });

  it("orders category rows by rated amount and gauge pieces sum to 100", () => {
    const ratings: Ratings = { a: "worth-it", b: "not-worth-it", c: "worth-it", d: "not-worth-it", e: "worth-it" };
    const s = computeStats(purchases, ratings);
    expect(s.rows.map((r) => r.category)).toEqual(["dining", "shopping", "coffee", "rides"]);
    expect(s.gauge.map((g) => g.id)).toEqual(["c", "a", "e", "b", "d"]);
    expect(s.gauge[0].start).toBe(0);
    expect(s.gauge[4].end).toBe(100);
    const sum = s.gauge.reduce((t, g) => t + (g.end - g.start), 0);
    expect(sum).toBeCloseTo(100, 9);
  });
});

describe("gaugeOrder", () => {
  it("puts worth it first, largest first, ties in input order", () => {
    const list = [p("a", 5), p("b", 5), p("c", 9), p("d", 7)];
    const ratings: Ratings = { a: "not-worth-it", b: "worth-it", c: "not-worth-it", d: "worth-it" };
    expect(gaugeOrder(list, ratings)).toEqual(["d", "b", "c", "a"]);
  });
});

describe("totalCopy", () => {
  const list = [p("a", 12.4), p("b", 3)];
  it("shows the amount when something is worth it", () => {
    const s = computeStats(list, { a: "worth-it" });
    expect(totalCopy(s)).toEqual({ amount: "$12", text: "you'd happily spend again" });
  });
  it("shows the kind sentence and no number when nothing is worth it", () => {
    const s = computeStats(list, { a: "not-worth-it" });
    expect(totalCopy(s)).toEqual({
      amount: null,
      text: "Nothing felt worth it this time, and that's useful to know.",
    });
  });
  it("shows $0 when nothing is rated", () => {
    expect(totalCopy(computeStats(list, { a: "left-out" })).amount).toBe("$0");
  });
});

describe("niceJobCopy", () => {
  const list = [p("a", 247.6), p("b", 3)];
  it("uses worth-it count and total, singular for 1", () => {
    const one = niceJobCopy(computeStats(list, { a: "worth-it", b: "not-worth-it" }), 5);
    expect(one.badge).toBe("1 purchase worth it to you");
    expect(one.heading).toBe("Nice job! $248 went to things you value.");
    const two = niceJobCopy(computeStats(list, { a: "worth-it", b: "worth-it" }), 5);
    expect(two.badge).toBe("2 purchases worth it to you");
    expect(two.badgeNumber).toBe(2);
  });
  it("falls back to the reviewed count when nothing is worth it", () => {
    const s = computeStats(list, { a: "left-out", b: "not-worth-it" });
    expect(niceJobCopy(s, 5)).toMatchObject({
      badge: "5 purchases reviewed",
      heading: "Nice job! You're getting clear on what's worth it to you.",
    });
    expect(niceJobCopy(s, 1).badge).toBe("1 purchase reviewed");
  });
});

describe("sliderLabel", () => {
  it("names store, amount with cents and rating in words", () => {
    expect(sliderLabel(p("x", 248, "shopping", "Field Study Coats"), "not-worth-it")).toBe(
      "Field Study Coats, $248.00, not worth it",
    );
    expect(sliderLabel(p("y", 1234.5, "dining", "Cafe"), "worth-it")).toBe("Cafe, $1,234.50, worth it");
  });
});
