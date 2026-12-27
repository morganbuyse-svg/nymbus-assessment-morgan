import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORY_IDS } from "../shared/categories";
import type { Purchase } from "../shared/purchase";
import { cleanStoreName } from "./store-name";

export type { Purchase };

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** "••" plus the last two characters of the account mask, or "" when there is no usable mask. */
function accountText(raw: Raw): string {
  const nested = isObject(raw.account) ? raw.account.mask : undefined;
  const source = raw.accountMask ?? nested;
  if (typeof source !== "string") return "";
  const mask = source.trim();
  const last = mask.slice(-2);
  return mask.length >= 2 && /^\d{2}$/.test(last) ? `••${last}` : "";
}

const OPAQUE_ID = /^p_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const samplePath = resolve(dirname(fileURLToPath(import.meta.url)), "../data/sample-transactions.json");
let sampleIds: Set<string> | null = null;

/** The ids in the sample file, read once. Empty when the file can't be read. */
function sampleIdSet(): Set<string> {
  if (sampleIds) return sampleIds;
  sampleIds = new Set();
  try {
    const file = JSON.parse(readFileSync(samplePath, "utf8")) as { purchases?: unknown };
    if (Array.isArray(file.purchases)) {
      for (const p of file.purchases) {
        if (isObject(p) && typeof p.id === "string") sampleIds.add(p.id);
      }
    }
  } catch {
    // no sample file: only server-made ids pass
  }
  return sampleIds;
}

const validId = (id: string): boolean => OPAQUE_ID.test(id) || sampleIdSet().has(id);

/** True for a real calendar date written exactly as YYYY-MM-DD. */
function validDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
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
  if (!validDate(date) || !validId(id)) return null;

  const category = input.category;
  if (category !== undefined && category !== null && typeof category !== "string") return null;

  let pending: boolean;
  if (input.status === "pending" || input.status === "posted") pending = input.status === "pending";
  else if (typeof input.pending === "boolean") pending = input.pending;
  else return null;

  const trimmed = typeof category === "string" ? category.trim() : "";
  const cleanCategory = CATEGORY_IDS.includes(trimmed) ? trimmed : "";

  return {
    id,
    store: cleanStoreName(store),
    amount,
    date,
    category: cleanCategory,
    isRefund: amount < 0,
    needsCategory: cleanCategory === "",
    pending,
    account: accountText(input),
  };
}
