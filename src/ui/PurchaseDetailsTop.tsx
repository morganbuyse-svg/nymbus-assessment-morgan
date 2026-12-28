import type { CSSProperties } from "react";
import { categoryToken } from "../domain/categories";
import type { Purchase } from "../domain/types";
import { CategoryShape } from "./CategoryShape";
import { tint, tintVar } from "./color";
import { BackIcon } from "./icons";
import { formatListAmount, purchaseCategoryLabel } from "./purchaseFormat";
import "../styles/purchase-list.css";
/** How much white goes into the category color. 0.8 gives the pale blue in the design for dining. */
export const DETAILS_TINT = 0.8;
/** The pale background for a category: tint() of the token's value, or the same mix in CSS when the value can't be read. */
export function paleCategoryColor(category: string): string {
  const token = categoryToken(category);
  const raw = typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return /^#[0-9a-f]{6}$/i.test(raw) ? tint(raw, DETAILS_TINT) : tintVar(token, DETAILS_TINT);
}
export interface PurchaseDetailsTopProps {
  purchase: Purchase;
  onBack?: () => void;
}
/** The top of Purchase details: a pale tint of the category color, the shape, store, amount and category. */
export function PurchaseDetailsTop({ purchase, onBack }: PurchaseDetailsTopProps) {
  return (
    <header className="details-top" style={{ "--details-tint": paleCategoryColor(purchase.category) } as CSSProperties}>
      <div className="details-top__menu">
        <button type="button" className="details-top__back" aria-label="Back to dashboard" onClick={onBack}>
          <BackIcon size={20} />
        </button>
      </div>
      <div className="details-top__body">
        <span className="details-top__shape">
          <CategoryShape category={purchase.category} size={112} sheen="soft" />
        </span>
        <h1 className="details-top__store">{purchase.store}</h1>
        <span className="details-top__amount">{formatListAmount(purchase)}</span>
        <span className="details-top__category">{purchaseCategoryLabel(purchase)}</span>
      </div>
    </header>
  );
}
