import type { Purchase } from "../shared/purchase";

export type { Purchase };

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Last two digits of the account number, or null if there are fewer than two digits. */
function lastTwoDigits(raw: Raw): string | null {
  const nested = isObject(raw.account) ? raw.account.mask : undefined;
  const source = raw.accountMask ?? nested;
  if (typeof source !== "string") return null;
  const digits = source.replace(/\D/g, "");
  return digits.length >= 2 ? digits.slice(-2) : null;
}

/**
 * The masking gate. Builds each output field by field from the approved list, so any
 * field not named here (including ones never seen) is dropped.
 * Returns null when a required value is missing or has the wrong type.
 */
export function maskPurchase(input: unknown): Purchase | null {
  if (!isObject(input)) return null;

  const { id, store, amount, date } = input;
  if (!isText(id) || !isText(store) || !isText(date)) return null;
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return null;

  const category = input.category;
  if (category !== undefined && category !== null && typeof category !== "string") return null;

  let pending: boolean;
  if (input.status === "pending" || input.status === "posted") pending = input.status === "pending";
  else if (typeof input.pending === "boolean") pending = input.pending;
  else return null;

  const last2 = lastTwoDigits(input);
  if (last2 === null) return null;

  const cleanCategory = typeof category === "string" ? category.trim() : "";

  return {
    id,
    store,
    amount,
    date,
    category: cleanCategory,
    isRefund: amount < 0,
    needsCategory: cleanCategory === "",
    pending,
    account: `••${last2}`,
  };
}
