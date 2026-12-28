import { categoryLabel } from "../domain/categories";
import type { Purchase } from "../domain/types";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "$7.25". Refunds show a plus sign: "+$7.25". Cents in lists. */
export function formatListAmount(p: Pick<Purchase, "amount" | "isRefund">): string {
  const text = `$${Math.abs(p.amount).toFixed(2)}`;
  return p.isRefund || p.amount < 0 ? `+${text}` : text;
}
/** "Dec 21" from "2026-12-21", read as written so the time zone cannot shift it. */
export function formatShortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return m >= 1 && m <= 12 && d ? `${MONTHS[m - 1]} ${d}` : iso;
}
/** The category name, or "Needs a category" when there is none. */
export function purchaseCategoryLabel(p: Pick<Purchase, "category" | "needsCategory">): string {
  return p.needsCategory || !p.category ? "Needs a category" : categoryLabel(p.category);
}
