import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { maskPurchase } from "../../server/mask";
import { DISCRETIONARY } from "./categories";
import { chooseFirstReview, eligiblePurchases, selectReviewSet } from "./selectReviewSet";
import type { Purchase } from "./types";

function p(id: string, category: string, date: string, extra: Partial<Purchase> = {}): Purchase {
  return {
    id, store: id, amount: 10, date, category,
    isRefund: false, needsCategory: false, pending: false, account: "••42", ...extra,
  };
}

describe("selectReviewSet", () => {
  it("first review prefers new stores and at most two per category, newest first", () => {
    const list = [
      p("a1", "dining", "2026-12-20"),
      p("a2", "dining", "2026-12-23"),
      p("a3", "dining", "2026-12-21"),
      p("b1", "shopping", "2026-12-22"),
      p("c1", "coffee", "2026-12-10"),
      p("d1", "rides", "2026-12-09"),
    ];
    // The third dining purchase (a1) waits: five fit without it.
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toEqual(["a2", "b1", "a3", "c1", "d1"]);
  });

  it("allows a third from a category when five stores cannot be filled otherwise", () => {
    const list = [
      p("a1", "dining", "2026-12-23"),
      p("a2", "dining", "2026-12-22"),
      p("a3", "dining", "2026-12-21"),
      p("b1", "shopping", "2026-12-20"),
      p("b2", "shopping", "2026-12-19"),
    ];
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toEqual(["a1", "a2", "a3", "b1", "b2"]);
  });

  it("uses Subscriptions only when fewer than five others fit", () => {
    const list = [
      p("s1", "subscriptions", "2026-12-24"),
      p("a1", "dining", "2026-12-23"),
      p("b1", "shopping", "2026-12-22"),
    ];
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toEqual(["s1", "a1", "b1"]);
    const only = [p("s1", "subscriptions", "2026-12-24"), p("s2", "subscriptions", "2026-12-23")];
    expect(selectReviewSet(only, {}, DISCRETIONARY, "first")).toEqual(["s1", "s2"]);
    const many = ["a", "b", "c", "d", "e"].map((x, i) => p(x, ["dining", "shopping", "coffee", "rides", "going-out"][i], `2026-12-0${i + 1}`));
    expect(selectReviewSet([p("s1", "subscriptions", "2026-12-24"), ...many], {}, DISCRETIONARY, "first")).not.toContain("s1");
  });

  it("treats stores that differ only by case and spaces as one store, and repeats one last", () => {
    const list = [
      p("h1", "dining", "2026-12-24", { store: "Hulu" }),
      p("h2", "shopping", "2026-12-23", { store: " hulu " }),
      p("x1", "coffee", "2026-12-22", { store: "Cafe" }),
    ];
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toEqual(["h1", "h2", "x1"]);
    expect(chooseFirstReview(list, 3).map((x) => x.id)).toEqual(["h1", "x1"]);
  });

  it("later review holds every eligible purchase with no limit, same-date ties in input order", () => {
    const list = [
      p("x", "dining", "2026-12-20"),
      p("y", "dining", "2026-12-20"),
      p("z", "dining", "2026-12-21"),
      ...Array.from({ length: 10 }, (_, i) => p(`old${i}`, "coffee", "2026-10-01")),
    ];
    const ids = selectReviewSet(list, {}, DISCRETIONARY, "later");
    expect(ids.slice(0, 3)).toEqual(["z", "x", "y"]);
    expect(ids).toHaveLength(13);
  });

  it("skips pending, refunds, uncategorized, non-discretionary and rated purchases", () => {
    const list = [
      p("pending", "dining", "2026-12-24", { pending: true }),
      p("refund", "dining", "2026-12-24", { isRefund: true, amount: -5 }),
      p("none", "", "2026-12-24", { needsCategory: true }),
      p("groc", "groceries", "2026-12-24"),
      p("rated", "dining", "2026-12-24"),
      p("ok", "dining", "2026-12-01"),
    ];
    expect(selectReviewSet(list, { rated: "worth-it" }, DISCRETIONARY, "later")).toEqual(["ok"]);
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toContain("rated");
  });

  it("eligiblePurchases lists newest first without choosing", () => {
    const list = [p("a", "dining", "2026-12-01"), p("b", "dining", "2026-12-02"), p("g", "groceries", "2026-12-03")];
    expect(eligiblePurchases(list, {}, DISCRETIONARY).map((x) => x.id)).toEqual(["b", "a"]);
  });

  it("returns all eligible purchases when fewer than five exist", () => {
    expect(selectReviewSet([p("only", "coffee", "2026-12-01")], {}, DISCRETIONARY, "first")).toEqual(["only"]);
    expect(selectReviewSet([], {}, DISCRETIONARY, "first")).toEqual([]);
  });

  it("gives five purchases from the sample data for the first review", () => {
    const raw = JSON.parse(readFileSync("data/sample-transactions.json", "utf8")).purchases as unknown[];
    const purchases = raw.map(maskPurchase).filter((x): x is Purchase => x !== null);
    const ids = selectReviewSet(purchases, {}, DISCRETIONARY, "first");
    expect(ids).toHaveLength(5);
    expect(new Set(ids.map((id) => purchases.find((x) => x.id === id)!.store.toLowerCase())).size).toBe(5);
  });
});
