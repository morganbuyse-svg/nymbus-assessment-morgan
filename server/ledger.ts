/**
 * One visitor's purchases. Merges Plaid updates by Plaid's transaction id and gives each purchase
 * an opaque id of its own, so ratings stay with the right purchase when Plaid changes an id.
 * Everything here stays in memory and the Plaid ids never leave this file.
 */
import { randomUUID } from "node:crypto";
import { classify } from "./plaid/classify";
import { plaidToSource } from "./plaid/adapter";
import type { PlaidTxn } from "./plaid/api";

export type LedgerBatch = {
  added?: PlaidTxn[];
  modified?: PlaidTxn[];
  removed?: { transaction_id: string }[];
  accounts?: { account_id: string; mask: string | null }[];
};

export interface Ledger {
  /** Number of purchases held. */
  readonly size: number;
  /** Applies added, then modified, then removed. Applying the same batch again changes nothing. */
  apply(batch: LedgerBatch): void;
  /** Fills the ledger from sample purchases (keeping their ids). Does nothing once it has been filled. */
  fillSample(purchases: unknown[]): void;
  /** Gate inputs, newest date first, then in the order first seen. */
  list(): Record<string, unknown>[];
}

type Entry =
  | { kind: "plaid"; opaqueId: string; seq: number; txn: PlaidTxn }
  | { kind: "sample"; opaqueId: string; seq: number; raw: Record<string, unknown> };

const REMOVED_PENDING_CAP = 1000;
const REMOVED_PENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function createLedger(): Ledger {
  const entries = new Map<string, Entry>(); // key: Plaid transaction id, or the sample purchase id
  const masks = new Map<string, string | null>(); // account id to mask
  // Pending ids removed in a sync, kept so a posted row arriving in a later sync can inherit the opaque id.
  const removedPendings = new Map<string, { opaqueId: string; seq: number; at: number }>();
  let nextSeq = 0;
  let sampleFilled = false;

  /** Adds or updates one transaction. A skipped kind is never held. */
  function upsert(txn: PlaidTxn): void {
    const id = txn.transaction_id;
    const existing = entries.get(id);
    if (classify(txn).kind === "skip") {
      entries.delete(id);
      return;
    }
    if (existing && existing.kind === "plaid") {
      existing.txn = txn;
      return;
    }
    const pendingId = txn.pending_transaction_id;
    const pendingEntry = pendingId ? entries.get(pendingId) : undefined;
    if (pendingId && pendingEntry && pendingEntry.kind === "plaid") {
      // The pending purchase posted: same opaque id, same place in the order.
      entries.delete(pendingId);
      entries.set(id, { kind: "plaid", opaqueId: pendingEntry.opaqueId, seq: pendingEntry.seq, txn });
      return;
    }
    // The pending purchase was removed in an earlier batch: the posted row inherits its id and place.
    const removedPending = pendingId && !pendingEntry ? removedPendings.get(pendingId) : undefined;
    if (pendingId && removedPending) {
      removedPendings.delete(pendingId);
      if (Date.now() - removedPending.at <= REMOVED_PENDING_TTL_MS) {
        entries.set(id, { kind: "plaid", opaqueId: removedPending.opaqueId, seq: removedPending.seq, txn });
        return;
      }
    }
    entries.set(id, { kind: "plaid", opaqueId: `p_${randomUUID()}`, seq: nextSeq++, txn });
  }

  return {
    get size() {
      return entries.size;
    },
    apply(batch) {
      for (const a of batch.accounts ?? []) masks.set(a.account_id, a.mask ?? null);
      for (const txn of batch.added ?? []) upsert(txn);
      for (const txn of batch.modified ?? []) upsert(txn);
      for (const r of batch.removed ?? []) {
        const gone = entries.get(r.transaction_id);
        if (gone && gone.kind === "plaid" && gone.txn.pending) {
          removedPendings.delete(r.transaction_id);
          removedPendings.set(r.transaction_id, { opaqueId: gone.opaqueId, seq: gone.seq, at: Date.now() });
          while (removedPendings.size > REMOVED_PENDING_CAP) {
            removedPendings.delete(removedPendings.keys().next().value as string);
          }
        }
        entries.delete(r.transaction_id);
      }
    },
    fillSample(purchases) {
      if (sampleFilled || entries.size > 0) return;
      sampleFilled = true;
      for (const raw of purchases) {
        if (typeof raw !== "object" || raw === null || Array.isArray(raw)) continue;
        const record = raw as Record<string, unknown>;
        const id = record.id;
        if (typeof id !== "string" || id === "" || entries.has(id)) continue;
        entries.set(id, { kind: "sample", opaqueId: id, seq: nextSeq++, raw: record });
      }
    },
    list() {
      const rows: { date: string; seq: number; value: Record<string, unknown> }[] = [];
      for (const e of entries.values()) {
        if (e.kind === "sample") {
          rows.push({ date: String(e.raw.date ?? ""), seq: e.seq, value: e.raw });
          continue;
        }
        const mask = masks.get(e.txn.account_id) ?? null;
        const value = plaidToSource(e.txn, mask, e.opaqueId);
        if (value) rows.push({ date: e.txn.date, seq: e.seq, value });
      }
      rows.sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? 1 : -1));
      return rows.map((r) => r.value);
    },
  };
}
