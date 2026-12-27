// Feature: getting-started, Property 12: Plaid purchases come out masked
// **Validates: Requirements 9.5, 17.1, 17.2, 17.3, 17.4, 17.8, 17.9**
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { plaidToSource } from "./adapter";
import { maskPurchase } from "../mask";

const APPROVED = ["id", "store", "amount", "date", "category", "isRefund", "needsCategory", "pending", "account"].sort();
const LEAK = "ZQLEAK";

const word = fc.oneof(
  fc.stringMatching(/^[A-Za-z]{1,12}$/),
  fc.stringMatching(/^[0-9]{1,12}$/),
  fc.stringMatching(/^[A-Za-z0-9#*\-]{1,16}$/),
);
const longName = fc.array(word, { minLength: 0, maxLength: 20 }).map((w) => w.join(" "));
const maybeName = fc.oneof(fc.constant(undefined), fc.constant(null), fc.constant(""), fc.constant("   "), longName);

const primary = fc.constantFrom(
  undefined, "INCOME", "TRANSFER_IN", "TRANSFER_OUT", "LOAN_PAYMENTS", "FOOD_AND_DRINK", "GENERAL_MERCHANDISE",
  "TRAVEL", "TRANSPORTATION", "ENTERTAINMENT", "RENT_AND_UTILITIES", "MEDICAL", "SOMETHING_NEW",
);
const detailed = fc.constantFrom(
  "", "FOOD_AND_DRINK_COFFEE", "FOOD_AND_DRINK_GROCERIES", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT",
  "ENTERTAINMENT_TV_AND_MOVIES", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", "RENT_AND_UTILITIES_RENT",
);
const confidence = fc.constantFrom(undefined, "VERY_HIGH", "HIGH", "MEDIUM", "LOW", "UNKNOWN", "odd-value");

const mask = fc.oneof(
  fc.constant(undefined),
  fc.constant(null),
  fc.constant(""),
  fc.constant(" "),
  fc.stringMatching(/^[0-9]$/),
  fc.stringMatching(/^[0-9]{2,8}$/),
  fc.string({ maxLength: 8 }),
);

const date = fc
  .date({ min: new Date("2000-01-01"), max: new Date("2100-01-01"), noInvalidDate: true })
  .map((d) => d.toISOString().slice(0, 10));

const txn = fc.record({
  merchant_name: maybeName,
  name: maybeName,
  amount: fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e6, max: 1e6 }),
  date,
  pending: fc.oneof(fc.boolean(), fc.constant(undefined)),
  personal_finance_category: fc.oneof(
    fc.constant(null),
    fc.constant(undefined),
    fc.record({ primary, detailed, confidence_level: confidence }),
  ),
  extra: fc.dictionary(
    fc.stringMatching(/^[a-z_]{1,12}$/).map((k) => `x_${k}`),
    fc.oneof(fc.constant(`${LEAK}-a`), fc.constant({ deep: `${LEAK}-b` }), fc.constant([`${LEAK}-c`]), fc.integer()),
  ),
});

describe("Property 12: Plaid purchases come out masked", () => {
  it("outputs only approved fields, a clean store and a masked account", () => {
    fc.assert(
      fc.property(txn, mask, fc.uuid(), (t, m, id) => {
        const { extra, ...rest } = t;
        const source = plaidToSource(
          { ...extra, ...rest, account_id: `${LEAK}-acct`, transaction_id: `${LEAK}-txn` } as never,
          m as never,
          `p_${id}`,
        );
        if (source === null) return; // income, transfer or card payment: never reaches the gate
        const out = maskPurchase(source);
        expect(out).not.toBeNull();
        const p = out!;

        expect(Object.keys(p).sort()).toEqual(APPROVED);
        expect(JSON.stringify(p)).not.toContain(LEAK);

        expect(p.store.length).toBeGreaterThan(0);
        expect(p.store.length).toBeLessThanOrEqual(40);
        expect(/\d{4,}/.test(p.store)).toBe(false);

        const trimmed = typeof m === "string" ? m.trim() : "";
        const expected = trimmed.length >= 2 && /^\d{2}$/.test(trimmed.slice(-2)) ? `••${trimmed.slice(-2)}` : "";
        expect(p.account).toBe(expected);
        expect(p.id).toBe(`p_${id}`);
      }),
      { numRuns: 200 },
    );
  });
});
