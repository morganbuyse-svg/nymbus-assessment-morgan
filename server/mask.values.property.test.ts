import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { maskPurchase } from "./mask";
import { CATEGORY_IDS } from "../shared/categories";

const APPROVED = ["id", "store", "amount", "date", "category", "isRefund", "needsCategory", "pending", "account"];
const OPAQUE_ID = /^p_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a real calendar date written exactly as YYYY-MM-DD. */
function realDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

// Values that are often valid and often not, so both the null and the accepted paths run.
const maybeId = fc.oneof(
  fc.uuid().map((u) => `p_${u}`),
  fc.string(),
  fc.constantFrom("txn_123", "p_not-a-uuid", "../x"),
);
const maybeDate = fc.oneof(
  fc.date({ min: new Date("2000-01-01"), max: new Date("2100-01-01"), noInvalidDate: true }).map((d) => d.toISOString().slice(0, 10)),
  fc.tuple(fc.integer({ min: 0, max: 9999 }), fc.integer({ min: 0, max: 99 }), fc.integer({ min: 0, max: 99 })).map(
    ([y, m, d]) => `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
  ),
  fc.string(),
);
const maybeCategory = fc.oneof(
  fc.constantFrom(...CATEGORY_IDS),
  fc.constantFrom(...CATEGORY_IDS).map((c) => ` ${c} `),
  fc.string(),
  fc.constant(null),
  fc.constant(undefined),
);
const maybeMask = fc.oneof(fc.stringMatching(/^[0-9]{1,8}$/), fc.string(), fc.constant(undefined), fc.integer());
const maybeStore = fc.oneof(
  fc.string({ minLength: 1, maxLength: 120 }),
  fc.array(fc.oneof(fc.stringMatching(/^[A-Za-z]{1,8}$/), fc.stringMatching(/^[0-9]{1,8}$/), fc.stringMatching(/^[A-Z]{1,3}[0-9]{4,10}$/)), { minLength: 1, maxLength: 20 }).map((t) => t.join(" ")),
);

const candidate = fc.record(
  {
    id: maybeId,
    store: maybeStore,
    amount: fc.double({ noNaN: true, noDefaultInfinity: true }),
    date: maybeDate,
    category: maybeCategory,
    status: fc.constantFrom("pending", "posted"),
    accountMask: maybeMask,
  },
  { requiredKeys: ["id", "store", "amount", "date", "status"] },
);
const anyInput = fc.oneof(candidate, fc.anything(), fc.object({ maxDepth: 3 }));

describe("Feature: adversarial-review-fixes, Property 2: The masking gate emits only valid values", () => {
  /** **Validates: Requirements 2.4, 2.5, 2.6, 2.7, 2.8, 3.3** */
  it("returns null or a purchase whose every value is valid", () => {
    fc.assert(
      fc.property(anyInput, (input) => {
        const out = maskPurchase(input);
        if (out === null) return;
        expect(Object.keys(out).sort()).toEqual([...APPROVED].sort());
        expect(realDate(out.date)).toBe(true);
        expect(out.category === "" || CATEGORY_IDS.includes(out.category)).toBe(true);
        expect(out.id).toMatch(OPAQUE_ID);
        expect(out.account).toMatch(/^(••\d{2})?$/);
        expect(out.store.length).toBeGreaterThan(0);
        expect(out.store.length).toBeLessThanOrEqual(40);
        for (const token of out.store.split(/\s+/)) expect(token).not.toMatch(/\d{4,}/);
      }),
      { numRuns: 300 },
    );
  });

  it("accepts some generated candidates, so the checks above are not vacuous", () => {
    let accepted = 0;
    fc.assert(
      fc.property(candidate, (input) => {
        if (maskPurchase(input) !== null) accepted++;
      }),
      { numRuns: 300 },
    );
    expect(accepted).toBeGreaterThan(0);
  });
});
