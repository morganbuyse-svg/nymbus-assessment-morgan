// Property 4: a posted purchase keeps its opaque id across batches.
import { describe, it } from "vitest";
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

describe("Property 4: id continuity across batches", () => {
  it("**Validates: Requirements 2.14, 3.8** the posted row keeps the pending row's id and place after any number of unrelated batches", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 4 }), // rows added before the pending one
        fc.integer({ min: 0, max: 4 }), // rows added after it
        fc.array(fc.integer({ min: 0, max: 3 }), { maxLength: 6 }), // unrelated batches: rows added in each
        fc.boolean(), // whether unrelated batches also remove their own rows
        (before, after, batches, removeOwn) => {
          const ledger = createLedger();
          const first = Array.from({ length: before }, (_, i) => txn(`B${i}`));
          const last = Array.from({ length: after }, (_, i) => txn(`T${i}`));
          ledger.apply({ added: [...first, txn("P", { pending: true }), ...last] });
          const index = before;
          const originalId = ledger.list()[index].id;
          ledger.apply({ removed: [{ transaction_id: "P" }] });
          batches.forEach((count, b) => {
            const rows = Array.from({ length: count }, (_, i) => txn(`U${b}_${i}`));
            ledger.apply({ added: rows });
            if (removeOwn && b % 2 === 0) ledger.apply({ removed: rows.map((r) => ({ transaction_id: r.transaction_id })) });
          });
          ledger.apply({ added: [txn("Q", { pending_transaction_id: "P" })] });
          const list = ledger.list();
          return list[index].id === originalId && list.filter((r) => r.id === originalId).length === 1;
        },
      ),
      { numRuns: 200 },
    );
  });
});
