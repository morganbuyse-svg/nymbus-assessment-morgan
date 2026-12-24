import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createLedger } from "./ledger";
import type { PlaidTxn } from "./plaid/api";

const txn = (id: string, over: Partial<PlaidTxn> = {}): PlaidTxn => ({
  transaction_id: id,
  account_id: "a1",
  amount: 5,
  date: "2026-12-01",
  name: "Shop",
  pending: false,
  personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_RESTAURANT", confidence_level: "HIGH" },
  ...over,
});
const income = { primary: "INCOME", detailed: "INCOME_WAGES", confidence_level: "HIGH" };

describe("Ledger", () => {
  it("gives opaque p_ ids and orders newest first, then first seen", () => {
    const l = createLedger();
    l.apply({ added: [txn("x1", { date: "2026-12-01" }), txn("x2", { date: "2026-12-03" }), txn("x3", { date: "2026-12-01" })] });
    const rows = l.list();
    expect(rows.map((r) => r.date)).toEqual(["2026-12-03", "2026-12-01", "2026-12-01"]);
    expect(String(rows[0]!.id)).toMatch(/^p_[0-9a-f-]{36}$/);
    expect(rows[1]!.id).not.toBe(rows[2]!.id);
  });

  it("keeps the opaque id when a pending purchase posts", () => {
    const l = createLedger();
    l.apply({ added: [txn("pend", { pending: true })] });
    const before = l.list()[0]!.id;
    l.apply({ added: [txn("post", { pending_transaction_id: "pend" })], removed: [{ transaction_id: "pend" }] });
    const rows = l.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe(before);
    expect(rows[0]!.status).toBe("posted");
  });

  it("applies modified, and deletes an entry that now classifies as skipped", () => {
    const l = createLedger();
    l.apply({ added: [txn("x1")] });
    l.apply({ modified: [txn("x1", { amount: 9 })] });
    expect(l.list()[0]!.amount).toBe(9);
    l.apply({ modified: [txn("x1", { personal_finance_category: income })] });
    expect(l.size).toBe(0);
  });

  it("removes by Plaid id and uses account masks", () => {
    const l = createLedger();
    l.apply({ added: [txn("x1"), txn("x2")], accounts: [{ account_id: "a1", mask: "0042" }] });
    l.apply({ removed: [{ transaction_id: "x2" }] });
    expect(l.list()).toHaveLength(1);
    expect(l.list()[0]!.accountMask).toBe("0042");
  });

  it("fills sample data once, keeping the file's ids", () => {
    const l = createLedger();
    l.fillSample([{ id: "s1", date: "2026-12-01" }, { id: "s2", date: "2026-12-02" }]);
    l.fillSample([{ id: "s3", date: "2026-12-03" }]);
    expect(l.list().map((r) => r.id)).toEqual(["s2", "s1"]);
  });

  it("applying the same batch twice changes nothing (property)", () => {
    const arb = fc.record({
      ids: fc.uniqueArray(fc.constantFrom("a", "b", "c", "d", "e"), { minLength: 1 }),
      dates: fc.array(fc.constantFrom("2026-12-01", "2026-12-02", "2026-12-03"), { minLength: 5, maxLength: 5 }),
      pendingLink: fc.boolean(),
    });
    fc.assert(
      fc.property(arb, ({ ids, dates, pendingLink }) => {
        const added = ids.map((id, i) => txn(id, { date: dates[i]! }));
        const batch = {
          added: pendingLink ? [...added, txn("posted", { pending_transaction_id: ids[0] })] : added,
          modified: [txn(ids[0]!, { amount: 7 })],
          removed: [{ transaction_id: ids[ids.length - 1]! }],
        };
        const l = createLedger();
        l.apply(batch);
        const once = JSON.stringify(l.list());
        l.apply(batch);
        expect(JSON.stringify(l.list())).toBe(once);
      }),
      { numRuns: 100 },
    );
  });
});
