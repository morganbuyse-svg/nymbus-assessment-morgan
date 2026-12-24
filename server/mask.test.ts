import { describe, expect, it } from "vitest";
import { maskPurchase } from "./mask";

const base = {
  id: "s1", store: "MTA", category: "transit", plaidCategory: "TRANSPORTATION_PUBLIC_TRANSIT",
  amount: 2.9, date: "2026-12-24", status: "pending", accountMask: "39",
};

describe("maskPurchase", () => {
  it("outputs only the approved fields", () => {
    expect(maskPurchase(base)).toEqual({
      id: "s1", store: "MTA", amount: 2.9, date: "2026-12-24", category: "transit",
      isRefund: false, needsCategory: false, pending: true, account: "••39",
    });
  });
  it("gives an empty account, not null, when the mask is missing or too short", () => {
    expect(maskPurchase({ ...base, accountMask: undefined })?.account).toBe("");
    expect(maskPurchase({ ...base, accountMask: "7" })?.account).toBe("");
  });
  it("keeps only the last two digits of a long account number", () => {
    expect(maskPurchase({ ...base, accountMask: undefined, account: { mask: "0000123442" } })?.account).toBe("••42");
  });
  it("flags refunds and missing categories, with category empty", () => {
    const p = maskPurchase({ ...base, amount: -5, category: null, status: "posted" });
    expect(p).toMatchObject({ isRefund: true, needsCategory: true, category: "", pending: false });
  });
  it("returns null for missing or wrongly typed required values", () => {
    expect(maskPurchase({ ...base, amount: "2.9" })).toBeNull();
    expect(maskPurchase({ ...base, store: undefined })).toBeNull();
        expect(maskPurchase(null)).toBeNull();
  });
});
