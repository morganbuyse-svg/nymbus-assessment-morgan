import { describe, expect, it } from "vitest";
import { plaidToSource, storeName } from "./adapter";
import { maskPurchase } from "../mask";

const txn = {
  merchant_name: null,
  name: "SQ *BLUE BOTTLE 123456 SF",
  amount: 5.5,
  date: "2026-12-20",
  pending: false,
  personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_COFFEE", confidence_level: "HIGH" },
};

describe("plaidToSource", () => {
  it("drops digit-heavy tokens and prefers the merchant name", () => {
    expect(storeName(txn)).toBe("SQ *BLUE BOTTLE SF");
    expect(storeName({ ...txn, merchant_name: "Blue Bottle" })).toBe("Blue Bottle");
  });
  it("limits store to 40 characters and falls back to Purchase", () => {
    expect(storeName({ name: "a".repeat(60) })).toHaveLength(40);
    expect(storeName({ name: "123456 9999" })).toBe("Purchase");
  });
  it("returns null for transfers", () => {
    const t = { ...txn, personal_finance_category: { primary: "TRANSFER_OUT", confidence_level: "HIGH" } };
    expect(plaidToSource(t, "42", "p_3f1c2a9e-0000-4000-8000-000000000001")).toBeNull();
  });
  it("feeds the gate, with an empty account when the mask is missing", () => {
    expect(maskPurchase(plaidToSource(txn, "0042", "p_3f1c2a9e-0000-4000-8000-000000000001"))).toMatchObject({ id: "p_3f1c2a9e-0000-4000-8000-000000000001", category: "coffee", account: "••42" });
    expect(maskPurchase(plaidToSource(txn, null, "p_3f1c2a9e-0000-4000-8000-000000000001"))?.account).toBe("");
  });
});
