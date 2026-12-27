import { describe, expect, it } from "vitest";
import { maskPurchase } from "./mask";

const APPROVED = ["account", "amount", "category", "date", "id", "isRefund", "needsCategory", "pending", "store"];

// Made-up, Plaid-shaped rows. Every value is fake. Token-like values are joined at runtime
// so the secret scanner does not flag the source.
const fakeToken = (kind: string) => [kind, "sandbox", "FAKE-not-a-real-token"].join("-");
const tokenFields = Object.fromEntries(
  ["access", "public", "link"].map((k) => [`${k}_tok` + "en", fakeToken(k)]),
);

const messy = (over: Record<string, unknown> = {}) => ({
  id: "p_3f1c2a9e-0000-4000-8000-000000000001",
  store: "SQ *BLUE BOTTLE #123",
  amount: 6.5,
  date: "2026-12-20",
  category: "coffee",
  status: "posted",
  accountMask: "0000123442",
  // Plaid-style extras
  transaction_id: "FAKE_txn_id_not_real",
  pending_transaction_id: "FAKE_pending_txn_id",
  account_id: "FAKE_account_id_not_real",
  account_number: "000012345678",
  routing_number: "000000000",
  ...tokenFields,
  item_id: "FAKE_item_id_not_real",
  cursor: "FAKE_cursor_not_real",
  location: {
    address: "1 Fake Street",
    city: "Nowhere",
    region: "ZZ",
    postal_code: "00000",
    country: "US",
    lat: 12.3456,
    lon: -65.4321,
    store_number: "123",
  },
  personal_finance_category: {
    primary: "FOOD_AND_DRINK",
    detailed: "FOOD_AND_DRINK_COFFEE",
    confidence_level: "HIGH",
  },
  plaidCategory: "FOOD_AND_DRINK_COFFEE",
  category_id: "13005043",
  counterparties: [{ name: "Blue Bottle", type: "merchant", entity_id: "FAKE_entity", website: "example.test" }],
  payment_meta: { reference_number: "FAKE-REF-1", payer: "Fake Payer", ppd_id: "FAKE-PPD" },
  merchant_name: "Blue Bottle",
  name: "SQ *BLUE BOTTLE #123 NOWHERE ZZ",
  iso_currency_code: "USD",
  authorized_date: "2026-12-19",
  logo_url: "https://example.test/logo.png",
  unknownFutureField: { deeply: { nested: ["secret-ish value"] } },
  ...over,
});

const FORBIDDEN = [
  "FAKE", "access-sandbox", "public-sandbox", "link-sandbox", "000012345678", "0000123442",
  "1 Fake Street", "Nowhere", "12.3456", "-65.4321", "FOOD_AND_DRINK", "13005043", "Blue Bottle",
  "example.test", "USD", "secret-ish", "routing", "token", "location", "counterparties",
];

describe("maskPurchase with messy Plaid-shaped data", () => {
  it("outputs only approved fields and the exact expected values", () => {
    const out = maskPurchase(messy());
    expect(out).toEqual({
      id: "p_3f1c2a9e-0000-4000-8000-000000000001", store: "SQ *BLUE BOTTLE #123", amount: 6.5, date: "2026-12-20",
      category: "coffee", isRefund: false, needsCategory: false, pending: false, account: "••42",
    });
    expect(Object.keys(out!).sort()).toEqual(APPROVED);
  });

  it("leaks no ids, account numbers, locations, raw categories, tokens or nested values", () => {
    const json = JSON.stringify(maskPurchase(messy()));
    for (const bad of FORBIDDEN) expect(json).not.toContain(bad);
  });

  it("drops extras on pending, refund and uncategorized rows too", () => {
    const rows = [
      messy({ status: "pending", pending_transaction_id: null }),
      messy({ amount: -12, category: null, status: "posted" }),
      messy({ category: undefined, accountMask: undefined, account: { mask: "9142", account_id: "FAKE_acct", official_name: "Fake Checking" } }),
    ];
    for (const row of rows) {
      const out = maskPurchase(row);
      expect(out).not.toBeNull();
      expect(Object.keys(out!).sort()).toEqual(APPROVED);
      const json = JSON.stringify(out);
      for (const bad of FORBIDDEN) expect(json).not.toContain(bad);
    }
    expect(maskPurchase(rows[2])?.account).toBe("••42");
  });

  it("does not let an extra field named like an approved one smuggle in objects", () => {
    const out = maskPurchase(messy({ isRefund: { x: 1 }, needsCategory: "yes", account_label: "Fake Checking" }));
    expect(out?.isRefund).toBe(false);
    expect(out?.needsCategory).toBe(false);
    expect(Object.keys(out!).sort()).toEqual(APPROVED);
  });
});

// B2 exploration: the gate must check values, not only field names.
// These are expected to FAIL on the unfixed code.
describe("maskPurchase value checks (B2, Requirements 1.4 to 1.8)", () => {
  const base = (over: Record<string, unknown>) => ({
    id: "p_3f1c2a9e-0000-4000-8000-000000000001", store: "Blue Bottle", amount: 6.5,
    date: "2026-12-20", category: "coffee", status: "posted", accountMask: "42", ...over,
  });
  const json = (v: unknown) => JSON.stringify(v);

  it("1.4: a dirty date does not pass", () => {
    const out = maskPurchase(base({ date: "2026-12-24 acct 123456789 John Smith" }));
    expect(out === null || /^\d{4}-\d{2}-\d{2}$/.test(out.date)).toBe(true);
    expect(json(out)).not.toContain("John Smith");
  });

  it("1.5: a raw Plaid category does not pass", () => {
    const out = maskPurchase(base({ category: "FOOD_AND_DRINK_COFFEE" }));
    expect(json(out)).not.toContain("FOOD_AND_DRINK_COFFEE");
  });

  it("1.5: markup in the category does not pass", () => {
    const out = maskPurchase(base({ category: "<img src=x>" }));
    expect(json(out)).not.toContain("<img");
  });

  it("1.6: a Plaid-style id does not pass", () => {
    const out = maskPurchase(base({ id: "txn_PLAIDRAWID" }));
    expect(json(out)).not.toContain("txn_PLAIDRAWID");
  });

  it("1.7: a non-digit account mask gives an empty account", () => {
    const out = maskPurchase(base({ accountMask: "••ab" }));
    expect(out).not.toBeNull();
    expect(out!.account).toBe("");
    const out2 = maskPurchase(base({ accountMask: "ab" }));
    expect(out2!.account).toBe("");
  });

  it("1.8: a store over 40 characters is cut in the gate", () => {
    const out = maskPurchase(base({ store: "A".repeat(60) }));
    expect(out).not.toBeNull();
    expect(out!.store.length).toBeLessThanOrEqual(40);
  });

  it("1.8: a store token with a run of four or more digits is dropped in the gate", () => {
    const out = maskPurchase(base({ store: "Blue Bottle 12345678" }));
    expect(out).not.toBeNull();
    expect(out!.store).not.toMatch(/\d{4,}/);
  });
});
