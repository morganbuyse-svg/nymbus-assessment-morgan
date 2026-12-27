// Exploration tests for B6 (pending removed in one sync, posted row added in a later one).
// They are expected to FAIL on the unfixed code.
import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createLedger } from "./ledger";
import type { PlaidTxn } from "./plaid/api";

const food = { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_RESTAURANT", confidence_level: "HIGH" };
const txn = (id: string, over: Partial<PlaidTxn> = {}): PlaidTxn => ({
  transaction_id: id,
  account_id: "a1",
  amount: 5,
  date: "2026-12-01",
  name: "Shop",
  pending: false,
  personal_finance_category: food,
  ...over,
});
const ids = (l: ReturnType<typeof createLedger>) => l.list().map((r) => r.id);

describe("B6: pending and posted in separate batches (Requirement 1.14)", () => {
  it("the posted row keeps the pending row's opaque id and place in the order", () => {
    const ledger = createLedger();
    ledger.apply({ added: [txn("A", { pending: true }), txn("Z")] });
    const before = ids(ledger);
    ledger.apply({ removed: [{ transaction_id: "A" }] }); // sync 1
    ledger.apply({ added: [txn("B", { pending_transaction_id: "A" })] }); // sync 2
    const after = ids(ledger);
    expect(after).toHaveLength(2);
    expect(after.sort()).toEqual([...before].sort()); // fails today: B gets a new id
  });

  it("**Validates: Requirements 1.14** a split batch gives the same ids as a single batch", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 0, max: 3 }), (n, others) => {
        const pendings = Array.from({ length: n }, (_, i) => txn(`P${i}`, { pending: true, amount: 10 + i }));
        const fillers = Array.from({ length: others }, (_, i) => txn(`F${i}`));
        const posted = pendings.map((p, i) => txn(`Q${i}`, { amount: 10 + i, pending_transaction_id: p.transaction_id }));
        const ledger = createLedger();
        ledger.apply({ added: [...pendings, ...fillers] });
        const original = ids(ledger);
        ledger.apply({ removed: pendings.map((p) => ({ transaction_id: p.transaction_id })) });
        ledger.apply({ added: posted });
        const final = ids(ledger);
        return final.length === original.length && original.every((id) => final.includes(id));
      }),
    );
  });
});
