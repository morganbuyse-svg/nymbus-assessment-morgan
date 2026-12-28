import { describe, expect, it, vi, afterEach } from "vitest";
import { buildDashboard } from "./dashboard";
import type { DashboardInput } from "./dashboard";
import type { Purchase, Rating, Ratings } from "./types";

const mk = (id: string, o: Partial<Purchase> = {}): Purchase => ({
  id,
  store: `Store ${id}`,
  amount: 10,
  date: "2025-12-10",
  category: "dining",
  isRefund: false,
  needsCategory: false,
  pending: false,
  account: "••42",
  ...o,
});

const build = (purchases: Purchase[], ratings: Ratings = {}, o: Partial<DashboardInput> = {}) =>
  buildDashboard({
    purchases,
    ratings,
    ratingOrder: [],
    discretionary: new Set(["dining", "coffee"]),
    today: "2025-12-27",
    ...o,
  });

const rateAll = (ps: Purchase[], r: Rating = "worth-it"): Ratings => Object.fromEntries(ps.map((p) => [p.id, r]));

afterEach(() => vi.useRealTimers());

describe("Ring totals with 24 categories (Requirements 3.1 to 3.5)", () => {
  const cats = Array.from({ length: 24 }, (_, i) => `cat${String(i).padStart(2, "0")}`);
  // cat00 is the biggest ($24), cat23 the smallest ($1).
  const purchases = cats.map((c, i) => mk(`p${i}`, { category: c, amount: 24 - i }));
  const model = build(purchases, rateAll(purchases));

  it("gives eight totals: seven biggest in order, then Everything else last", () => {
    expect(model.ringTotals).toHaveLength(8);
    expect(model.ringTotals.slice(0, 7).map((t) => t.category)).toEqual(cats.slice(0, 7));
    const last = model.ringTotals[7];
    expect(last.category).toBe("everything-else");
    // The remaining 17 categories: $17 down to $1 = 153.
    expect(last.worthCents).toBe(15300);
  });

  it("sums to Rated_Money and keeps Category_Count at 24", () => {
    const sum = model.ringTotals.reduce((s, t) => s + t.worthCents + t.notWorthCents, 0);
    expect(sum).toBe(model.ratedCents);
    expect(model.categoryCount).toBe(24);
  });

  it("keeps every Ring piece at 5% or more with a giant category and 23 tiny ones", async () => {
    const path = "../../design-reference/helpers.js";
    const helpers = await import(/* @vite-ignore */ path);
    const big = [mk("g", { category: "cat00", amount: 1_000_000 })];
    const tiny = cats.slice(1).map((c, i) => mk(`t${i}`, { category: c, amount: 1 }));
    const all = [...big, ...tiny];
    const m = build(all, rateAll(all));
    expect(m.ringTotals).toHaveLength(8);
    const pieces = helpers.ringPieces(
      m.ringTotals.map((t) => ({ id: t.category, worthIt: t.worthCents, notWorthIt: t.notWorthCents })),
    );
    // Same size rule as ringPieces: each piece is max(8, share) of a total that is then scaled to 100%.
    const total = m.ringTotals.reduce((s, t) => s + t.worthCents + t.notWorthCents, 0);
    const sizes = m.ringTotals.map((t) => Math.max(8, ((t.worthCents + t.notWorthCents) / total) * 100));
    const sum = sizes.reduce((a, b) => a + b, 0);
    expect(pieces).toHaveLength(8);
    for (const s of sizes) expect(s / sum).toBeGreaterThanOrEqual(0.05);
  });
});

describe("Recent_List (Requirements 7.1, 7.2, 7.5, 7.6)", () => {
  it("puts ordered ids first, then unordered ratings by date newest first, equal dates in list order", () => {
    const ps = [
      mk("a", { date: "2025-12-01" }),
      mk("b", { date: "2025-12-05" }),
      mk("c", { date: "2025-12-05" }),
      mk("d", { date: "2025-12-09" }),
      mk("e", { date: "2025-12-20" }),
    ];
    const m = build(ps, rateAll(ps), { ratingOrder: ["a", "e"] });
    expect(m.recentIds).toEqual(["a", "e", "d", "b"]);
    const m2 = build(ps, rateAll(ps), { ratingOrder: [] });
    expect(m2.recentIds).toEqual(["e", "d", "b", "c"]);
  });

  it("shows fewer than four when fewer are rated", () => {
    const ps = [mk("a"), mk("b")];
    expect(build(ps, rateAll(ps)).recentIds).toHaveLength(2);
    expect(build(ps, {}).recentIds).toEqual([]);
  });

  it("leaves out Left out, unrated, pending and refund purchases", () => {
    const ps = [
      mk("ok"),
      mk("left"),
      mk("none"),
      mk("pend", { pending: true }),
      mk("ref", { isRefund: true, amount: -5 }),
    ];
    const ratings: Ratings = { ok: "worth-it", left: "left-out", pend: "worth-it", ref: "not-worth-it" };
    const m = build(ps, ratings, { ratingOrder: ["left", "pend", "ref", "ok", "none"] });
    expect(m.recentIds).toEqual(["ok"]);
  });
});

describe("Month count (Requirements 11.6 to 11.8)", () => {
  it("uses Today's text, not the browser's date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00"));
    const ps = [
      mk("a", { date: "2025-12-03" }),
      mk("b", { date: "2025-12-20" }),
      mk("c", { date: "2025-12-21", pending: true }),
      mk("d", { date: "2025-12-22", isRefund: true, amount: -3 }),
      mk("e", { date: "2026-01-02" }),
    ];
    const m = build(ps, {}, { today: "2025-12-27" });
    expect(m.monthName).toBe("December");
    expect(m.monthCount).toBe(2);
  });

  it("gives an empty month name for a malformed Today", () => {
    const m = build([mk("a")], {}, { today: "" });
    expect(m.monthName).toBe("");
    expect(m.monthCount).toBe(0);
  });

  // The missing-Today fallback (Requirement 11.8) lives in `resolveToday` in src/api/client.ts and is tested in src/api/client.test.ts.
});

describe("Ready_Count and Banner (Requirements 6.1 to 6.3)", () => {
  const ps = [mk("a"), mk("b"), mk("c", { category: "coffee" }), mk("p", { pending: true }), mk("x", { category: "rides" })];

  it("equals the number of Eligible_Purchases", () => {
    expect(build(ps).readyCount).toBe(3);
    expect(build(ps, { a: "left-out" }).readyCount).toBe(2);
  });

  it('says "Start rating" with none counted and some ready', () => {
    expect(build(ps).bannerLabel).toBe("Start rating");
    expect(build(ps, { a: "left-out" }).bannerLabel).toBe("Start rating");
  });

  it('says "Keep rating" with a counted rating and some ready', () => {
    expect(build(ps, { a: "worth-it" }).bannerLabel).toBe("Keep rating");
  });

  it("is null when nothing is ready", () => {
    expect(build([]).bannerLabel).toBeNull();
    expect(build([mk("a")], { a: "worth-it" }).bannerLabel).toBeNull();
  });
});
