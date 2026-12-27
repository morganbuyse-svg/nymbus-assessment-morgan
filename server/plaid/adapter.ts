// Builds the object the masking gate reads from one Plaid transaction.
// Fields are picked one by one, so nothing else travels on.

import { cleanStoreName } from "../store-name";
import { classify, type ClassifiableTransaction } from "./classify";

/** The parts of a Plaid transaction that the adapter reads. */
export interface PlaidTransactionLike extends ClassifiableTransaction {
  merchant_name?: string | null;
  name?: string | null;
  amount?: number;
  date?: string;
  pending?: boolean;
}

export { STORE_MAX, STORE_FALLBACK } from "../store-name";

/** The store name for a Plaid transaction, cleaned by the same helper the masking gate uses. */
export function storeName(txn: Pick<PlaidTransactionLike, "merchant_name" | "name">): string {
  const pick = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);
  return cleanStoreName(pick(txn.merchant_name) ?? pick(txn.name) ?? "");
}

/**
 * Returns the gate input for a Plaid transaction, or null when it is income, a transfer
 * or a credit card payment (left out of everything).
 */
export function plaidToSource(
  txn: PlaidTransactionLike,
  mask: string | null | undefined,
  opaqueId: string,
): Record<string, unknown> | null {
  const result = classify(txn);
  if (result.kind === "skip") return null;
  return {
    id: opaqueId,
    store: storeName(txn),
    amount: txn.amount,
    date: txn.date,
    category: result.category,
    status: txn.pending === true ? "pending" : "posted",
    accountMask: typeof mask === "string" ? mask : undefined,
  };
}
