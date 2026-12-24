/**
 * Feature: getting-started, Property 14: The ledger never duplicates or orphans
 * **Validates: Requirements 13.4, 13.5, 13.6, 13.7**
 */
import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createLedger, type LedgerBatch } from "./ledger";
import type { PlaidTxn } from "./plaid/api";

const food = { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_RESTAURANT", confidence_level: "HIGH" };
const income = { primary: "INCOME", detailed: "INCOME_WAGES", confidence_level: "HIGH" };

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

const dateArb = fc.constantFrom("2026-12-01", "2026-12-02", "2026-12-03");
const baseId = fc.constantFrom("t0", "t1", "t2", "t3", "t4", "t5");
const postedId = fc.constantFrom("u0", "u1", "u2", "u3");

type Op =
  | { type: "add"; id: string; date: string; pending: boolean }
  | { type: "modify"; id: string; amount: number }
  | { type: "skip"; id: string }
  | { type: "remove"; id: string }
  | { type: "post"; from: string; to: string };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ type: fc.constant("add" as const), id: baseId, date: dateArb, pending: fc.boolean() }),
  fc.record({ type: fc.constant("modify" as const), id: baseId, amount: fc.integer({ min: 1, max: 500 }) }),
  fc.record({ type: fc.constant("skip" as const), id: baseId }),
  fc.record({ type: fc.constant("remove" as const), id: baseId }),
  fc.record({ type: fc.constant("post" as const), from: baseId, to: postedId }),
);

/** A batch built from ops. Each batch is replayable: the same batch twice must equal once. */
function toBatch(ops: Op[]): LedgerBatch {
  const batch: Required<Pick<LedgerBatch, "added" | "modified" | "removed">> = { added: [], modified: [], removed: [] };
  for (const op of ops) {
    if (op.type === "add") batch.added.push(txn(op.id, { date: op.date, pending: op.pending }));
    else if (op.type === "modify") batch.modified.push(txn(op.id, { amount: op.amount }));
    else if (op.type === "skip") batch.modified.push(txn(op.id, { personal_finance_category: income }));
    else if (op.type === "remove") batch.removed.push({ transaction_id: op.id });
    else {
      batch.added.push(txn(op.to, { pending_transaction_id: op.from }));
      batch.removed.push({ transaction_id: op.from });
    }
  }
  return batch;
}

/** Plaid never sends one transaction id twice in a batch, so keep only the first op touching each id. */
function distinct(ops: Op[]): Op[] {
  const used = new Set<string>();
  return ops.filter((op) => {
    const touched = op.type === "post" ? [op.from, op.to] : [op.id];
    if (touched.some((t) => used.has(t))) return false;
    touched.forEach((t) => used.add(t));
    return true;
  });
}

const batchesArb = fc.array(fc.array(opArb, { maxLength: 6 }).map((ops) => toBatch(distinct(ops))), {
  minLength: 1,
  maxLength: 6,
});

const ids = (rows: Record<string, unknown>[]) => rows.map((r) => String(r.id));

describe("Property 14: the ledger never duplicates or orphans", () => {
  it("applying each batch twice equals applying it once, with the same opaque ids", () => {
    fc.assert(
      fc.property(batchesArb, (batches) => {
        const l = createLedger();
        for (const batch of batches) {
          l.apply(batch);
          const once = JSON.stringify(l.list());
          l.apply(batch);
          expect(JSON.stringify(l.list())).toBe(once);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("holds each purchase once, and opaque ids are never shared", () => {
    fc.assert(
      fc.property(batchesArb, (batches) => {
        const l = createLedger();
        for (const batch of batches) {
          l.apply(batch);
          l.apply(batch);
          const rows = l.list();
          expect(rows).toHaveLength(l.size);
          expect(new Set(ids(rows)).size).toBe(rows.length);
          for (const id of ids(rows)) expect(id).toMatch(/^p_[0-9a-f-]{36}$/);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("keeps opaque ids stable for purchases that stay, across later batches", () => {
    fc.assert(
      fc.property(fc.uniqueArray(baseId, { minLength: 1 }), fc.integer({ min: 1, max: 4 }), (list, repeats) => {
        const l = createLedger();
        const batch = { added: list.map((id) => txn(id)) };
        l.apply(batch);
        const first = ids(l.list()).sort();
        for (let i = 0; i < repeats; i++) l.apply({ ...batch, modified: [txn(list[0]!, { amount: 10 + i })] });
        expect(ids(l.list()).sort()).toEqual(first);
      }),
      { numRuns: 100 },
    );
  });

  it("a pending purchase that posts under a new id keeps its opaque id, once", () => {
    fc.assert(
      fc.property(
        baseId,
        postedId,
        fc.integer({ min: 1, max: 3 }),
        fc.boolean(),
        (from, to, repeats, removePending) => {
          const l = createLedger();
          l.apply({ added: [txn(from, { pending: true })] });
          const before = ids(l.list());
          const posted: LedgerBatch = {
            added: [txn(to, { pending_transaction_id: from })],
            removed: removePending ? [{ transaction_id: from }] : [],
          };
          for (let i = 0; i < repeats; i++) l.apply(posted);
          const rows = l.list();
          expect(ids(rows)).toEqual(before);
          expect(rows).toHaveLength(1);
          expect(rows[0]!.status).toBe("posted");
        },
      ),
      { numRuns: 100 },
    );
  });

  it("removed purchases disappear, and the rest are untouched", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(baseId, { minLength: 1 }).chain((all) =>
          fc.record({ all: fc.constant(all), gone: fc.subarray(all) }),
        ),
        ({ all, gone }) => {
          const l = createLedger();
          l.apply({ added: all.map((id) => txn(id)) });
          const before = ids(l.list());
          l.apply({ removed: gone.map((id) => ({ transaction_id: id })) });
          l.apply({ removed: gone.map((id) => ({ transaction_id: id })) });
          const after = ids(l.list());
          expect(after).toHaveLength(all.length - gone.length);
          for (const id of after) expect(before).toContain(id);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("an entry that now classifies as skipped is deleted", () => {
    fc.assert(
      fc.property(fc.uniqueArray(baseId, { minLength: 1 }).chain((all) => fc.record({ all: fc.constant(all), skipped: fc.subarray(all) })), ({ all, skipped }) => {
        const l = createLedger();
        l.apply({ added: all.map((id) => txn(id)) });
        l.apply({ modified: skipped.map((id) => txn(id, { personal_finance_category: income })) });
        expect(l.size).toBe(all.length - skipped.length);
        expect(l.list()).toHaveLength(all.length - skipped.length);
      }),
      { numRuns: 100 },
    );
  });
});
