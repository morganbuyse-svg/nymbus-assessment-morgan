import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { classify } from "./classify";

// Feature: getting-started, Property 11: Category mapping follows the rules
// Reference table written from docs/plaid-category-rules.md, not from classify.ts.
type Expected = { skip: "income" | "transfer" | "credit card payment" | "loan disbursement" } | { category: string };
type Row = { primary: string; detailed: string; expected: Expected };

const row = (primary: string, detailed: string, expected: Expected): Row => ({ primary, detailed, expected });
const cat = (category: string): Expected => ({ category });

const TABLE: Row[] = [
  // Not purchases
  row("INCOME", "INCOME_WAGES", { skip: "income" }),
  row("INCOME", "INCOME_DIVIDENDS", { skip: "income" }),
  row("TRANSFER_IN", "TRANSFER_IN_DEPOSIT", { skip: "transfer" }),
  row("TRANSFER_OUT", "TRANSFER_OUT_WITHDRAWAL", { skip: "transfer" }),
  row("LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT", { skip: "credit card payment" }),
  // Health
  row("MEDICAL", "MEDICAL_DENTAL_CARE", cat("health")),
  row("PERSONAL_CARE", "PERSONAL_CARE_HAIR_AND_BEAUTY", cat("personal-care")),
  // Travel
  row("TRAVEL", "TRAVEL_FLIGHTS", cat("travel")),
  row("TRAVEL", "TRAVEL_LODGING", cat("travel")),
  row("TRAVEL", "TRAVEL_RENTAL_CARS", cat("travel")),
  row("TRAVEL", "TRAVEL_OTHER_TRAVEL", cat("travel")),
  // Everything else
  row("GENERAL_SERVICES", "GENERAL_SERVICES_CONSULTING_AND_LEGAL", cat("everything-else")),
  row("GOVERNMENT_AND_NON_PROFIT", "GOVERNMENT_AND_NON_PROFIT_DONATIONS", cat("gifts")),
  row("BANK_FEES", "BANK_FEES_ATM_FEES", cat("everything-else")),
  row("LOAN_PAYMENTS", "LOAN_PAYMENTS_CAR_PAYMENT", cat("everything-else")),
  row("LOAN_PAYMENTS", "LOAN_PAYMENTS_MORTGAGE_PAYMENT", cat("everything-else")),
  // Shopping
  row("GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SPORTING_GOODS", cat("fitness")),
  row("HOME_IMPROVEMENT", "HOME_IMPROVEMENT_HARDWARE", cat("home-goods")),
  // Subscriptions and going out
  row("ENTERTAINMENT", "ENTERTAINMENT_TV_AND_MOVIES", cat("subscriptions")),
  row("ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO", cat("subscriptions")),
  row("ENTERTAINMENT", "ENTERTAINMENT_CASINOS_AND_GAMBLING", cat("going-out")),
  row("ENTERTAINMENT", "ENTERTAINMENT_SPORTING_EVENTS_AMUSEMENT_PARKS_AND_MUSEUMS", cat("going-out")),
  // Rides and transit
  row("TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", cat("rides")),
  row("TRANSPORTATION", "TRANSPORTATION_BIKES_AND_SCOOTERS", cat("rides")),
  row("TRANSPORTATION", "TRANSPORTATION_PUBLIC_TRANSIT", cat("transit")),
  row("TRANSPORTATION", "TRANSPORTATION_GAS", cat("gas-and-parking")),
  row("TRANSPORTATION", "TRANSPORTATION_PARKING", cat("gas-and-parking")),
  row("TRANSPORTATION", "TRANSPORTATION_TOLLS", cat("gas-and-parking")),
  row("TRANSPORTATION", "TRANSPORTATION_OTHER_TRANSPORTATION", cat("transit")),
  // Food and drink
  row("FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", cat("dining")),
  row("FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD", cat("fast-food")),
  row("FOOD_AND_DRINK", "FOOD_AND_DRINK_OTHER_FOOD_AND_DRINK", cat("dining")),
  row("FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", cat("coffee")),
  row("FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES", cat("groceries")),
  row("FOOD_AND_DRINK", "FOOD_AND_DRINK_BEER_WINE_AND_LIQUOR", cat("going-out")),
  // Housing and utilities
  row("RENT_AND_UTILITIES", "RENT_AND_UTILITIES_RENT", cat("housing")),
  row("RENT_AND_UTILITIES", "RENT_AND_UTILITIES_GAS_AND_ELECTRICITY", cat("utilities")),
  row("RENT_AND_UTILITIES", "RENT_AND_UTILITIES_INTERNET_AND_CABLE", cat("utilities")),
  row("RENT_AND_UTILITIES", "RENT_AND_UTILITIES_OTHER_UTILITIES", cat("utilities")),
];

const rowArb = fc.constantFrom(...TABLE);
const goodConfidence = fc.constantFrom("VERY_HIGH", "HIGH", "MEDIUM", undefined);
const lowConfidence = fc.constantFrom("LOW", "UNKNOWN");
const extras = fc.record({ confidence_level: goodConfidence }, { requiredKeys: [] });

const tx = (primary: string | undefined, detailed: string | undefined, confidence?: string) => ({
  personal_finance_category: { primary, detailed, confidence_level: confidence },
});

describe("Feature: getting-started, Property 11: Category mapping follows the rules", () => {
  // Validates: Requirements 17.5, 17.6, 17.7
  it("maps every reference row to its category or leaves it out", () => {
    fc.assert(
      fc.property(rowArb, goodConfidence, (r, conf) => {
        const result = classify(tx(r.primary, r.detailed, conf));
        if ("skip" in r.expected) expect(result).toEqual({ kind: "skip", leftOut: r.expected.skip });
        else expect(result).toMatchObject({ kind: "purchase", category: r.expected.category });
      }),
      { numRuns: 200 },
    );
  });

  it("asks for a category when confidence is low or unknown, before any other rule", () => {
    fc.assert(
      fc.property(rowArb, lowConfidence, (r, conf) => {
        expect(classify(tx(r.primary, r.detailed, conf))).toMatchObject({ kind: "purchase", category: null });
      }),
      { numRuns: 200 },
    );
  });

  it("asks for a category when Plaid gives no category or an unmapped one", () => {
    fc.assert(
      fc.property(extras, fc.stringMatching(/^ZZ_[A-Z]{1,8}$/), (e, odd) => {
        expect(classify({})).toMatchObject({ kind: "purchase", category: null });
        expect(classify({ personal_finance_category: null })).toMatchObject({ kind: "purchase", category: null });
        expect(classify(tx(undefined, undefined, e.confidence_level))).toMatchObject({ kind: "purchase", category: null });
        expect(classify(tx(odd, `${odd}_X`, e.confidence_level))).toMatchObject({ kind: "purchase", category: null });
      }),
      { numRuns: 100 },
    );
  });
});
