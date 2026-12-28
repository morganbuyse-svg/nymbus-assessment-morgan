// Maps a Plaid transaction to the app's categories, following docs/plaid-category-rules.md.
// Moved from scripts/plaid-sandbox-explore.mjs, which keeps a copy for the sample-file script.
// If you change a rule here, change it there too.

/** The parts of a Plaid transaction that classification reads. */
export interface ClassifiableTransaction {
  personal_finance_category?: {
    primary?: string | null;
    detailed?: string | null;
    confidence_level?: string | null;
  } | null;
}

export type Classification =
  | { kind: "skip"; leftOut: "income" | "transfer" | "credit card payment" | "loan disbursement" }
  /** `category` is null for "Needs a category". `why` says the reason in that case. */
  | { kind: "purchase"; category: string | null; why?: string };

/** Plaid detailed category to app category. Checked after the skip rules, before the group rules. */
export const DETAILED_RULES: Readonly<Record<string, string>> = {
  FOOD_AND_DRINK_FAST_FOOD: "fast-food",
  FOOD_AND_DRINK_VENDING_MACHINES: "fast-food",
  GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES: "clothes",
  GENERAL_MERCHANDISE_ELECTRONICS: "electronics",
  GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS: "books",
  ENTERTAINMENT_VIDEO_GAMES: "games",
  PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS: "fitness",
  GENERAL_MERCHANDISE_SPORTING_GOODS: "fitness",
  TRANSPORTATION_GAS: "gas-and-parking",
  TRANSPORTATION_PARKING: "gas-and-parking",
  TRANSPORTATION_TOLLS: "gas-and-parking",
  GENERAL_MERCHANDISE_PET_SUPPLIES: "pets",
  MEDICAL_VETERINARY_SERVICES: "pets",
  GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES: "gifts",
  GOVERNMENT_AND_NON_PROFIT_DONATIONS: "gifts",
};

export function classify(t: ClassifiableTransaction): Classification {
  const pfc = t.personal_finance_category;
  const p = pfc?.primary;
  const d = pfc?.detailed ?? "";
  const confidence = pfc?.confidence_level;

  // Low confidence is checked first, so a low-confidence transfer or income row needs a category.
  if (!p || confidence === "LOW" || confidence === "UNKNOWN") {
    return { kind: "purchase", category: null, why: !p ? "no category" : `confidence ${confidence}` };
  }
  if (p === "INCOME") return { kind: "skip", leftOut: "income" };
  if (p === "TRANSFER_IN" || p === "TRANSFER_OUT") return { kind: "skip", leftOut: "transfer" };
  if (p === "LOAN_DISBURSEMENTS" || d.startsWith("LOAN_DISBURSEMENTS_")) {
    return { kind: "skip", leftOut: "loan disbursement" };
  }
  if (d === "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT") return { kind: "skip", leftOut: "credit card payment" };

  const purchase = (category: string): Classification => ({ kind: "purchase", category });

  const detailedRule = Object.hasOwn(DETAILED_RULES, d) ? DETAILED_RULES[d] : undefined;
  if (detailedRule) return purchase(detailedRule);
  if (d.startsWith("PERSONAL_CARE_")) return purchase("personal-care");
  if (d.startsWith("HOME_IMPROVEMENT_")) return purchase("home-goods");

  if (p === "MEDICAL" || p === "PERSONAL_CARE") return purchase("health");
  if (p === "TRAVEL") return purchase("travel");
  if (p === "GENERAL_SERVICES" || p === "GOVERNMENT_AND_NON_PROFIT" || p === "BANK_FEES" || p === "LOAN_PAYMENTS") {
    return purchase("everything-else");
  }
  if (p === "GENERAL_MERCHANDISE" || p === "HOME_IMPROVEMENT") return purchase("shopping");
  if (d === "ENTERTAINMENT_TV_AND_MOVIES" || d === "ENTERTAINMENT_MUSIC_AND_AUDIO") return purchase("subscriptions");
  if (p === "ENTERTAINMENT") return purchase("going-out");
  if (p === "FOOD_AND_DRINK") {
    if (d.endsWith("COFFEE")) return purchase("coffee");
    if (d.endsWith("GROCERIES")) return purchase("groceries");
    if (d.endsWith("BEER_WINE_AND_LIQUOR")) return purchase("going-out"); // assumed, not decided by the owner
    return purchase("dining");
  }
  if (p === "RENT_AND_UTILITIES") return purchase(d.endsWith("RENT") ? "housing" : "utilities");
  if (p === "TRANSPORTATION") {
    return purchase(d.endsWith("TAXIS_AND_RIDE_SHARES") || d.endsWith("BIKES_AND_SCOOTERS") ? "rides" : "transit");
  }
  return { kind: "purchase", category: null, why: `unmapped ${p}` };
}
