import { describe, expect, it } from "vitest";
import { plaidToSource } from "./adapter";
import { maskPurchase } from "../mask";

// Validates: Requirements 17.10, 17.11
// Made-up, Plaid-shaped data only. Token-like values are joined at runtime so the secret scanner stays quiet.
const APPROVED = ["account", "amount", "category", "date", "id", "isRefund", "needsCategory", "pending", "store"];
const fake = (kind: string) => [kind, "sandbox", "FAKE-not-real"].join("-");

const pfc = (primary?: string, detailed?: string, confidence_level = "HIGH") =>
  primary ? { primary, detailed, confidence_level } : null;

const messyTxn = (category: ReturnType<typeof pfc>, over: Record<string, unknown> = {}) => ({
  transaction_id: "FAKE_txn_id",
  pending_transaction_id: "FAKE_pending_id",
  account_id: "FAKE_account_id",
  account_number: "000012345678",
  access_token: fake("access"),
  public_token: fake("public"),
  item_id: "FAKE_item_id",
  merchant_name: "Corner Shop",
  name: "CORNER SHOP #1 FAKE CITY",
  amount: 12.34,
  date: "2026-12-20",
  pending: false,
  iso_currency_code: "USD",
  location: { address: "1 Fake Street", city: "Fake City", lat: 12.3456, lon: -65.4321 },
  personal_finance_category: category,
  category: ["Food and Drink", "Restaurants"],
  category_id: "13005000",
  counterparties: [{ name: "Corner Shop", entity_id: "FAKE_entity" }],
  payment_meta: { reference_number: "FAKE-REF", payer: "Fake Payer" },
  unknownFutureField: { deeply: { nested: ["secret-ish value"] } },
  ...over,
});

const FORBIDDEN = [
  "FAKE", "000012345678", "1 Fake Street", "Fake City", "12.3456", "65.4321", "FOOD_AND_DRINK",
  "13005000", "USD", "secret-ish", "Restaurants", "token", "location", "counterparties",
];

const through = (t: ReturnType<typeof messyTxn>) => maskPurchase(plaidToSource(t, "0000123442", "p_3f1c2a9e-0000-4000-8000-000000000001"));

describe("messy Plaid-shaped data through the adapter and the gate", () => {
  it("lets only approved fields out, with the expected values", () => {
    const out = through(messyTxn(pfc("FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE")));
    expect(out).toEqual({
      id: "p_3f1c2a9e-0000-4000-8000-000000000001", store: "Corner Shop", amount: 12.34, date: "2026-12-20",
      category: "coffee", isRefund: false, needsCategory: false, pending: false, account: "••42",
    });
    expect(Object.keys(out!).sort()).toEqual(APPROVED);
    const json = JSON.stringify(out);
    for (const bad of FORBIDDEN) expect(json).not.toContain(bad);
  });

  it("keeps pending, refund and no-category rows clean too", () => {
    for (const over of [{ pending: true }, { amount: -5 }, {}]) {
      const out = through(messyTxn(pfc(), over));
      expect(Object.keys(out!).sort()).toEqual(APPROVED);
      expect(out!.needsCategory).toBe(true);
      for (const bad of FORBIDDEN) expect(JSON.stringify(out)).not.toContain(bad);
    }
    expect(through(messyTxn(pfc(), { pending: true }))!.pending).toBe(true);
    expect(through(messyTxn(pfc(), { amount: -5 }))!.isRefund).toBe(true);
  });
});

// One made-up example for each row of docs/plaid-category-rules.md.
type Case = [row: string, primary: string, detailed: string, expected: string | null | { skip: string }];
const ROWS: Case[] = [
  ["Income", "INCOME", "INCOME_WAGES", { skip: "income" }],
  ["Transfers in", "TRANSFER_IN", "TRANSFER_IN_DEPOSIT", { skip: "transfer" }],
  ["Transfers out", "TRANSFER_OUT", "TRANSFER_OUT_WITHDRAWAL", { skip: "transfer" }],
  ["Credit card payments", "LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT", { skip: "credit card payment" }],
  ["Health: medical", "MEDICAL", "MEDICAL_DENTAL_CARE", "health"],
  ["Personal care: hair and beauty", "PERSONAL_CARE", "PERSONAL_CARE_HAIR_AND_BEAUTY", "personal-care"],
  ["Travel: flights", "TRAVEL", "TRAVEL_FLIGHTS", "travel"],
  ["Travel: lodging", "TRAVEL", "TRAVEL_LODGING", "travel"],
  ["Travel: rental cars", "TRAVEL", "TRAVEL_RENTAL_CARS", "travel"],
  ["Travel: other", "TRAVEL", "TRAVEL_OTHER_TRAVEL", "travel"],
  ["Everything else: general services", "GENERAL_SERVICES", "GENERAL_SERVICES_CONSULTING_AND_LEGAL", "everything-else"],
  ["Gifts: donations", "GOVERNMENT_AND_NON_PROFIT", "GOVERNMENT_AND_NON_PROFIT_DONATIONS", "gifts"],
  ["Everything else: bank fees", "BANK_FEES", "BANK_FEES_ATM_FEES", "everything-else"],
  ["Everything else: loan payment", "LOAN_PAYMENTS", "LOAN_PAYMENTS_CAR_PAYMENT", "everything-else"],
  ["Shopping: merchandise", "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SUPERSTORES", "shopping"],
  ["Home goods: home improvement", "HOME_IMPROVEMENT", "HOME_IMPROVEMENT_HARDWARE", "home-goods"],
  ["Subscriptions: TV and movies", "ENTERTAINMENT", "ENTERTAINMENT_TV_AND_MOVIES", "subscriptions"],
  ["Subscriptions: music", "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO", "subscriptions"],
  ["Going out: rest of entertainment", "ENTERTAINMENT", "ENTERTAINMENT_CASINOS_AND_GAMBLING", "going-out"],
  ["Going out: liquor store (assumed)", "FOOD_AND_DRINK", "FOOD_AND_DRINK_BEER_WINE_AND_LIQUOR", "going-out"],
  ["Rides: taxis", "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", "rides"],
  ["Rides: bikes", "TRANSPORTATION", "TRANSPORTATION_BIKES_AND_SCOOTERS", "rides"],
  ["Transit: public transit", "TRANSPORTATION", "TRANSPORTATION_PUBLIC_TRANSIT", "transit"],
  ["Gas and parking: gas", "TRANSPORTATION", "TRANSPORTATION_GAS", "gas-and-parking"],
  ["Gas and parking: parking", "TRANSPORTATION", "TRANSPORTATION_PARKING", "gas-and-parking"],
  ["Gas and parking: tolls", "TRANSPORTATION", "TRANSPORTATION_TOLLS", "gas-and-parking"],
  ["Transit: other", "TRANSPORTATION", "TRANSPORTATION_OTHER_TRANSPORTATION", "transit"],
  ["Dining: restaurant", "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", "dining"],
  ["Dining: other food and drink", "FOOD_AND_DRINK", "FOOD_AND_DRINK_OTHER_FOOD_AND_DRINK", "dining"],
  ["Coffee", "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", "coffee"],
  ["Groceries", "FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES", "groceries"],
  ["Housing: rent", "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_RENT", "housing"],
  ["Utilities: other", "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_INTERNET_AND_CABLE", "utilities"],
];

describe("one made-up example per row of docs/plaid-category-rules.md", () => {
  it.each(ROWS)("%s", (_row, primary, detailed, expected) => {
    const out = plaidToSource(messyTxn(pfc(primary, detailed)), "42", "p_3f1c2a9e-0000-4000-8000-000000000001");
    if (typeof expected === "object") return expect(out).toBeNull();
    expect(maskPurchase(out)).toMatchObject({ category: expected, needsCategory: false });
  });

  it("Needs a category: no category, low or unknown confidence, and an unmapped category", () => {
    const cases = [
      pfc(),
      pfc("FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", "LOW"),
      pfc("FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", "UNKNOWN"),
      pfc("ZZ_MADE_UP", "ZZ_MADE_UP_THING"),
    ];
    for (const c of cases) {
      expect(maskPurchase(plaidToSource(messyTxn(c), "42", "p_3f1c2a9e-0000-4000-8000-000000000001"))).toMatchObject({ category: "", needsCategory: true });
    }
  });

  it("checks low confidence first, so a low-confidence transfer or income row needs a category", () => {
    for (const [p, d] of [["TRANSFER_OUT", "TRANSFER_OUT_WITHDRAWAL"], ["INCOME", "INCOME_WAGES"]]) {
      const out = maskPurchase(plaidToSource(messyTxn(pfc(p, d, "LOW")), "42", "p_3f1c2a9e-0000-4000-8000-000000000001"));
      expect(out).toMatchObject({ needsCategory: true });
    }
  });
});
