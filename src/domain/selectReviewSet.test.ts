import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { maskPurchase } from "../../server/mask";
import { DISCRETIONARY } from "./categories";
import { selectReviewSet } from "./selectReviewSet";
import type { Purchase } from "./types";

function p(id: string, category: string, date: string, extra: Partial<Purchase> = {}): Purchase {
  return {
    id, store: id, amount: 10, date, category,
    isRefund: false, needsCategory: false, pending: false, account: "••42", ...extra,
  };
}

describe("selectReviewSet", () => {
  it("first review takes the newest of each category, newest first", () => {
    const list = [
      p("a1", "dining", "2026-12-20"),
      p("a2", "dining", "2026-12-23"),
      p("b1", "shopping", "2026-12-22"),
    ];
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toEqual(["a2", "b1", "a1"]);
  });

  it("first review keeps the five categories with the most recent purchases", () => {
    const list = [
      p("dining", "dining", "2026-12-10"),
      p("shopping", "shopping", "2026-12-11"),
      p("going-out", "going-out", "2026-12-12"),
      p("rides", "rides", "2026-12-13"),
      p("coffee", "coffee", "2026-12-14"),
      p("dining2", "dining", "2026-12-15"),
    ];
    // dining's newest (dining2) outranks the rest, so shopping..coffee fill the other places; "dining" itself is not chosen.
    expect(selectReviewSet(list, {}, DISCRETIONARY, "first")).toEqual([
      "dining2", "coffee", "rides", "going-out", "shopping",
    ]);
  });

  it("later review is plain recency, with same-date ties in input order", () => {
    const list = [
      p("x", "dining", "2026-12-20"),
      p("y", "dining", "2026-12-20"),
      p("z", "dining", "2026-12-21"),
    ];
    expect(selectReviewSet(list, {}, DISCRETIONARY, "later", 2)).toEqual(["z", "x"]);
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

  it("returns all eligible purchases when fewer than the limit exist", () => {
    expect(selectReviewSet([p("only", "coffee", "2026-12-01")], {}, DISCRETIONARY, "first")).toEqual(["only"]);
    expect(selectReviewSet([], {}, DISCRETIONARY, "first")).toEqual([]);
  });

  it("picks Hulu, Amazon, Uber, Dead Rabbit, Shake Shack from the sample data for the first review", () => {
    const raw = JSON.parse(readFileSync("data/sample-transactions.json", "utf8")).purchases as unknown[];
    const purchases = raw.map(maskPurchase).filter((x): x is Purchase => x !== null);
    const ids = selectReviewSet(purchases, {}, DISCRETIONARY, "first");
    const stores = ids.map((id) => purchases.find((x) => x.id === id)!.store);
    expect(stores).toEqual(["Hulu", "Amazon", "Uber", "Dead Rabbit", "Shake Shack"]);
  });
});
