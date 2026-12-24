import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { maskPurchase } from "./mask";

const APPROVED = ["id", "store", "amount", "date", "category", "isRefund", "needsCategory", "pending", "account"];
const LEAK = "ZQLEAK";

// Plausible Plaid-shaped input. Extra fields carry a marker string that must never reach the output.
const messy = fc
  .record({
    id: fc.string({ minLength: 1 }).map((s) => `p-${s}x`),
    store: fc.string({ minLength: 1 }).map((s) => `s${s}`),
    amount: fc.double({ noNaN: true, noDefaultInfinity: true }),
    date: fc.date({ min: new Date("2000-01-01"), max: new Date("2100-01-01"), noInvalidDate: true }).map((d) => d.toISOString().slice(0, 10)),
    category: fc.oneof(fc.constant(undefined), fc.constant(null), fc.constant(""), fc.constant("   "), fc.string()),
    status: fc.constantFrom("pending", "posted"),
    accountMask: fc.stringMatching(/^[0-9]{2,6}$/),
    extra: fc.dictionary(
      fc.string({ minLength: 1 }).filter((k) => !APPROVED.includes(k) && !["status", "accountMask", "category"].includes(k) && k !== "__proto__"),
      fc.oneof(
        fc.constant(`${LEAK}-a`),
        fc.constant({ deep: `${LEAK}-b`, list: [`${LEAK}-c`] }),
        fc.constant([`${LEAK}-d`]),
        fc.integer(),
      ),
    ),
  })
  .map(({ extra, ...rest }) => ({
    ...extra,
    account_id: `${LEAK}-acct`,
    location: { city: `${LEAK}-city` },
    personal_finance_category: { primary: `${LEAK}-pfc` },
    ...rest,
  }));

const anyInput = fc.oneof(messy, fc.anything(), fc.object({ maxDepth: 3 }));

describe("Feature: review-and-dashboard, Property 13", () => {
  it("only approved fields come out, with derived fields consistent", () => {
    fc.assert(
      fc.property(anyInput, (input) => {
        const out = maskPurchase(input);
        if (out === null) return;
        expect(Object.keys(out).sort()).toEqual([...APPROVED].sort());
        expect(out.account).toMatch(/^••\d{2}$/);
        expect(out.isRefund).toBe(out.amount < 0);
        expect(out.needsCategory).toBe(out.category === "");
        const raw = input as Record<string, unknown>;
        if (raw.status === "pending" || raw.status === "posted") expect(out.pending).toBe(raw.status === "pending");
        expect(JSON.stringify(out)).not.toContain(LEAK);
      }),
      { numRuns: 300 },
    );
  });

  it("accepts well-formed messy input rather than always returning null", () => {
    fc.assert(
      fc.property(messy, (input) => {
        const out = maskPurchase(input);
        expect(out).not.toBeNull();
        expect(JSON.stringify(out)).not.toContain(LEAK);
      }),
      { numRuns: 100 },
    );
  });
});
