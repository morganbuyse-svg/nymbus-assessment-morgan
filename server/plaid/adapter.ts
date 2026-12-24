// Builds the object the masking gate reads from one Plaid transaction.
// Fields are picked one by one, so nothing else travels on.

import { classify, type ClassifiableTransaction } from "./classify";

/** The parts of a Plaid transaction that the adapter reads. */
export interface PlaidTransactionLike extends ClassifiableTransaction {
  merchant_name?: string | null;
  name?: string | null;
  amount?: number;
  date?: string;
  pending?: boolean;
}

export const STORE_MAX = 40;
export const STORE_FALLBACK = "Purchase";

/** Drops every whitespace-separated token with a run of four or more digits, then cuts to 40 characters. */
export function storeName(txn: Pick<PlaidTransactionLike, "merchant_name" | "name">): string {
  const pick = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);
  const raw = pick(txn.merchant_name) ?? pick(txn.name) ?? "";
  const cleaned = raw
    .split(/\s+/)
    .filter((token) => token !== "" && !/\d{4,}/.test(token))
    .join(" ")
    .slice(0, STORE_MAX)
    .trim();
  return cleaned === "" ? STORE_FALLBACK : cleaned;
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
