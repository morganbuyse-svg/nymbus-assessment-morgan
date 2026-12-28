import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { classify, DETAILED_RULES } from "./classify";
import { plaidToSource } from "./adapter";
import { maskPurchase } from "../mask";
import { CATEGORY_IDS } from "../../shared/categories";
import { oldClassify } from "../../tests/support/oldClassify";

// Feature: connect-with-plaid, Properties 1 to 6: the 24 spending types.

const TWENTY_FOUR = [
  "dining", "shopping", "going-out", "rides", "coffee", "subscriptions", "health", "travel",
  "housing", "groceries", "utilities", "transit", "everything-else", "fast-food", "clothes",
  "electronics", "books", "games", "fitness", "gas-and-parking", "personal-care", "home-goods",
  "pets", "gifts",
];

// The table of Requirement 5.1 to 5.7, written out again here and not read from classify.ts.
const TABLE: { primary: string; detailed: string; category: string }[] = [
  { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_FAST_FOOD", category: "fast-food" },
  { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_VENDING_MACHINES", category: "fast-food" },
  { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES", category: "clothes" },
  { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_ELECTRONICS", category: "electronics" },
  { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS", category: "books" },
  { primary: "ENTERTAINMENT", detailed: "ENTERTAINMENT_VIDEO_GAMES", category: "games" },
  { primary: "PERSONAL_CARE", detailed: "PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS", category: "fitness" },
  { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_SPORTING_GOODS", category: "fitness" },
  { primary: "TRANSPORTATION", detailed: "TRANSPORTATION_GAS", category: "gas-and-parking" },
  { primary: "TRANSPORTATION", detailed: "TRANSPORTATION_PARKING", category: "gas-and-parking" },
  { primary: "TRANSPORTATION", detailed: "TRANSPORTATION_TOLLS", category: "gas-and-parking" },
  { primary: "PERSONAL_CARE", detailed: "PERSONAL_CARE_HAIR_AND_BEAUTY", category: "personal-care" },
  { primary: "PERSONAL_CARE", detailed: "PERSONAL_CARE_LAUNDRY_AND_DRY_CLEANING", category: "personal-care" },
  { primary: "PERSONAL_CARE", detailed: "PERSONAL_CARE_OTHER_PERSONAL_CARE", category: "personal-care" },
  { primary: "HOME_IMPROVEMENT", detailed: "HOME_IMPROVEMENT_FURNITURE", category: "home-goods" },
  { primary: "HOME_IMPROVEMENT", detailed: "HOME_IMPROVEMENT_HARDWARE", category: "home-goods" },
  { primary: "HOME_IMPROVEMENT", detailed: "HOME_IMPROVEMENT_REPAIR_AND_MAINTENANCE", category: "home-goods" },
  { primary: "HOME_IMPROVEMENT", detailed: "HOME_IMPROVEMENT_SECURITY", category: "home-goods" },
  { primary: "HOME_IMPROVEMENT", detailed: "HOME_IMPROVEMENT_OTHER_HOME_IMPROVEMENT", category: "home-goods" },
  { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_PET_SUPPLIES", category: "pets" },
  { primary: "MEDICAL", detailed: "MEDICAL_VETERINARY_SERVICES", category: "pets" },
  { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES", category: "gifts" },
  { primary: "GOVERNMENT_AND_NON_PROFIT", detailed: "GOVERNMENT_AND_NON_PROFIT_DONATIONS", category: "gifts" },
];

const good = fc.constantFrom("VERY_HIGH", "HIGH", "MEDIUM", undefined);
const low = fc.constantFrom("LOW", "UNKNOWN");
const tx = (primary: string | undefined, detailed: string | undefined, confidence?: string) => ({
  personal_finance_category: { primary, detailed, confidence_level: confidence },
});

const PRIMARIES = [
  "INCOME", "TRANSFER_IN", "TRANSFER_OUT", "LOAN_PAYMENTS", "LOAN_DISBURSEMENTS", "BANK_FEES", "ENTERTAINMENT",
  "FOOD_AND_DRINK", "GENERAL_MERCHANDISE", "HOME_IMPROVEMENT", "MEDICAL", "PERSONAL_CARE", "GENERAL_SERVICES",
  "GOVERNMENT_AND_NON_PROFIT", "TRANSPORTATION", "TRAVEL", "RENT_AND_UTILITIES",
];
const tail = fc.stringMatching(/^[A-Z_]{0,24}$/);
const anyTx = fc
  .record({ primary: fc.constantFrom(...PRIMARIES), tail, conf: fc.constantFrom("VERY_HIGH", "HIGH", "MEDIUM", "LOW", "UNKNOWN", undefined) })
  .map(({ primary, tail, conf }) => tx(primary, `${primary}_${tail}`, conf));

describe("Property 1: every row of the new-type table maps to its type", () => {
  // Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7
  for (const r of TABLE) {
    it(`${r.detailed} is ${r.category}`, () => {
      expect(classify(tx(r.primary, r.detailed, "HIGH"))).toEqual({ kind: "purchase", category: r.category });
    });
  }
  it("holds whatever the primary category and confidence are", () => {
    fc.assert(
      fc.property(fc.constantFrom(...TABLE), fc.constantFrom(...PRIMARIES.filter((p) => !/^(INCOME|TRANSFER|LOAN_DISB)/.test(p))), good, (r, otherPrimary, conf) => {
        expect(classify(tx(r.primary, r.detailed, conf))).toMatchObject({ category: r.category });
        expect(classify(tx(otherPrimary, r.detailed, conf))).toMatchObject({ kind: "purchase", category: r.category });
      }),
      { numRuns: 200 },
    );
  });
  it("sends any PERSONAL_CARE_* or HOME_IMPROVEMENT_* category to its type", () => {
    fc.assert(
      fc.property(tail, good, (t, conf) => {
        const pc = `PERSONAL_CARE_${t}`;
        const hi = `HOME_IMPROVEMENT_${t}`;
        const pcWant = DETAILED_RULES[pc] ?? "personal-care";
        expect(classify(tx("PERSONAL_CARE", pc, conf))).toEqual({ kind: "purchase", category: pcWant });
        expect(classify(tx("HOME_IMPROVEMENT", hi, conf))).toEqual({ kind: "purchase", category: "home-goods" });
      }),
      { numRuns: 200 },
    );
  });
});

describe("Property 2: everything outside the table keeps its old category", () => {
  // Validates: Requirements 5.8
  const inTable = (d: string) => TABLE.some((r) => r.detailed === d) || d.startsWith("PERSONAL_CARE_") || d.startsWith("HOME_IMPROVEMENT_");
  it("matches the frozen old classifier", () => {
    fc.assert(
      fc.property(anyTx, (t) => {
        const d = t.personal_finance_category.detailed ?? "";
        const p = t.personal_finance_category.primary ?? "";
        fc.pre(!inTable(d) && p !== "LOAN_DISBURSEMENTS" && !d.startsWith("LOAN_DISBURSEMENTS_"));
        expect(classify(t)).toEqual(oldClassify(t));
      }),
      { numRuns: 500 },
    );
  });
  it("matches on real names from the old rules", () => {
    for (const [p, d] of [
      ["FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT"], ["FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE"],
      ["GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SUPERSTORES"], ["MEDICAL", "MEDICAL_DENTAL_CARE"],
      ["TRANSPORTATION", "TRANSPORTATION_PUBLIC_TRANSIT"], ["TRAVEL", "TRAVEL_FLIGHTS"],
      ["LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT"], ["RENT_AND_UTILITIES", "RENT_AND_UTILITIES_RENT"],
    ]) {
      expect(classify(tx(p, d, "HIGH"))).toEqual(oldClassify(tx(p, d, "HIGH")));
    }
  });
});

describe("Property 3: low confidence always means no category", () => {
  // Validates: Requirements 5.9, 6.3
  it("gives an empty category, before any other rule", () => {
    fc.assert(
      fc.property(anyTx, low, (t, conf) => {
        const { primary, detailed } = t.personal_finance_category;
        expect(classify(tx(primary, detailed, conf))).toMatchObject({ kind: "purchase", category: null });
      }),
      { numRuns: 300 },
    );
  });
  it("applies to loan disbursements, income and transfers", () => {
    for (const [p, d] of [["LOAN_DISBURSEMENTS", "LOAN_DISBURSEMENTS_OTHER_DISBURSEMENT"], ["INCOME", "INCOME_WAGES"], ["TRANSFER_IN", "TRANSFER_IN_DEPOSIT"]]) {
      expect(classify(tx(p, d, "LOW"))).toMatchObject({ kind: "purchase", category: null });
    }
    expect(classify(tx(undefined, undefined, "HIGH"))).toMatchObject({ kind: "purchase", category: null });
  });
});

describe("Property 4: left-out money is never sent", () => {
  // Validates: Requirements 6.1, 6.2
  const leftOut = fc.oneof(
    fc.constantFrom("INCOME", "TRANSFER_IN", "TRANSFER_OUT", "LOAN_DISBURSEMENTS").chain((p) => tail.map((t) => [p, `${p}_${t}`] as const)),
    fc.constant(["LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT"] as const),
  );
  it("skips in classify and gives nothing to the adapter", () => {
    fc.assert(
      fc.property(leftOut, good, ([p, d], conf) => {
        const t = { ...tx(p, d, conf), amount: 12.5, date: "2026-12-20", name: "Somewhere" };
        expect(classify(t).kind).toBe("skip");
        expect(plaidToSource(t, "42", "p_3f1c2a9e-0000-4000-8000-000000000001")).toBeNull();
      }),
      { numRuns: 200 },
    );
  });
  it("names loan disbursements as their own left-out kind", () => {
    expect(classify(tx("LOAN_DISBURSEMENTS", "LOAN_DISBURSEMENTS_STUDENT", "HIGH"))).toEqual({ kind: "skip", leftOut: "loan disbursement" });
  });
});

describe("Property 5: the Masking_Gate keeps the 24 app ids and blanks the rest", () => {
  // Validates: Requirements 5.10
  const base = { id: "s1", store: "Shop", amount: 5, date: "2026-12-20", status: "posted" };
  it("lists exactly the 24 ids", () => {
    expect([...CATEGORY_IDS].sort()).toEqual([...TWENTY_FOUR].sort());
    expect(CATEGORY_IDS).toContain("everything-else");
  });
  it("keeps a category if and only if it is one of the 24", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.constantFrom(...TWENTY_FOUR), fc.constantFrom(...TWENTY_FOUR).map((c) => `${c}x`)), (c) => {
        const out = maskPurchase({ ...base, category: c });
        expect(out?.category).toBe(TWENTY_FOUR.includes(c.trim()) ? c.trim() : "");
        expect(out?.needsCategory).toBe(!TWENTY_FOUR.includes(c.trim()));
      }),
      { numRuns: 300 },
    );
  });
});

describe("Property 6: the sample file agrees with the mapping, and the copies agree", () => {
  // Validates: Requirements 5.11, 5.12, 5.13, 5.14
  const sample = JSON.parse(readFileSync("data/sample-transactions.json", "utf8")) as {
    purchases: { category: string | null; plaidCategory: string }[];
  };
  const primaryOf = (d: string) => PRIMARIES.filter((p) => d.startsWith(`${p}_`)).sort((a, b) => b.length - a.length)[0];

  it("gives each categorized row the category the mapping gives its plaidCategory", () => {
    for (const row of sample.purchases.filter((r) => r.category !== null)) {
      expect(classify(tx(primaryOf(row.plaidCategory), row.plaidCategory, "HIGH"))).toEqual({ kind: "purchase", category: row.category });
    }
  });
  it("leaves the 14 rows with no category empty, and invents no games row", () => {
    expect(sample.purchases.filter((r) => r.category === null)).toHaveLength(14);
    expect(sample.purchases.some((r) => r.category === "games")).toBe(false);
    const used = new Set(sample.purchases.map((r) => r.category));
    for (const id of TWENTY_FOUR.filter((c) => c !== "games")) expect(used.has(id), id).toBe(true);
  });

  // The script is plain .mjs and runs Plaid calls when imported, so pull out its classify function text.
  const script = readFileSync("scripts/plaid-sandbox-explore.mjs", "utf8");
  const start = script.indexOf("const DETAILED_RULES");
  const end = script.indexOf("// Bank-style names");
  const scriptClassify = new Function(`${script.slice(start, end)}; return classify;`)() as (t: unknown) => {
    leftOut?: string;
    category?: string | null;
  };

  it("gives the same answer in classify.ts and in scripts/plaid-sandbox-explore.mjs", () => {
    fc.assert(
      fc.property(fc.oneof(anyTx, fc.constantFrom(...TABLE).map((r) => tx(r.primary, r.detailed, "HIGH"))), (t) => {
        const a = classify(t);
        const b = scriptClassify(t);
        if (a.kind === "skip") expect(b).toEqual({ leftOut: a.leftOut });
        else expect(b.category ?? null).toBe(a.category);
      }),
      { numRuns: 500 },
    );
  });
  it("is described in docs/plaid-category-rules.md", () => {
    const doc = readFileSync("docs/plaid-category-rules.md", "utf8");
    expect(doc).toContain("LOAN_DISBURSEMENTS");
    for (const r of TABLE) {
      const words = r.detailed.replace(`${r.primary}_`, "").toLowerCase().replace(/_/g, " ");
      expect(doc.toLowerCase(), r.detailed).toMatch(new RegExp(words.split(" ")[0]!));
    }
  });
});
