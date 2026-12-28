import type { Purchase, Rating } from "../domain/types";
import { CategoryShape } from "./CategoryShape";
import { CheckIcon, CrossIcon, LeaveOutIcon, NextIcon } from "./icons";
import { formatListAmount, formatShortDate, purchaseCategoryLabel } from "./purchaseFormat";
import "../styles/purchase-list.css";
export interface PurchaseRowProps {
  purchase: Purchase;
  /** Leave out for a purchase that has no rating yet. */
  rating?: Rating;
  onOpen?: () => void;
}
const RATING_COPY: Record<Rating, string> = {
  "worth-it": "Worth it",
  "not-worth-it": "Not worth it",
  "left-out": "Left out",
};
/** The small round rating icon. It always carries a label as well as a color. */
function RatingMark({ rating }: { rating: Rating }) {
  const Icon = rating === "worth-it" ? CheckIcon : rating === "not-worth-it" ? CrossIcon : LeaveOutIcon;
  return (
    <span role="img" aria-label={RATING_COPY[rating]} className={`rating-mark rating-mark--${rating}`}>
      <Icon size={14} strokeWidth={3} />
    </span>
  );
}
/** One purchase. The whole row is one button: icon tile, store, date and category, amount, rating icon, arrow. */
export function PurchaseRow({ purchase, rating, onOpen }: PurchaseRowProps) {
  const meta = `${formatShortDate(purchase.date)} · ${purchaseCategoryLabel(purchase)}${purchase.pending ? " · Pending" : ""}`;
  // "Rideline, $38.75, Dec 19, Rides, not worth it. See details"
  const spoken = [
    purchase.store,
    formatListAmount(purchase),
    formatShortDate(purchase.date),
    purchaseCategoryLabel(purchase),
    ...(purchase.pending ? ["pending"] : []),
    ...(rating ? [RATING_COPY[rating].toLowerCase()] : []),
  ].join(", ");
  return (
    <button type="button" className="purchase-row" data-purchase-id={purchase.id} onClick={onOpen} aria-label={`${spoken}. See details`}>
      <span className="purchase-row__tile">
        <CategoryShape category={purchase.category} size={46} />
      </span>
      <span className="purchase-row__text">
        <span className="purchase-row__store">{purchase.store}</span>
        <span className="purchase-row__meta">{meta}</span>
      </span>
      <span className={purchase.pending ? "purchase-row__amount purchase-row__amount--pending" : "purchase-row__amount"}>
        {formatListAmount(purchase)}
      </span>
      {rating && <RatingMark rating={rating} />}
      <NextIcon size={18} strokeWidth={2.4} style={{ color: "var(--ink-muted)", marginLeft: -4 }} />
    </button>
  );
}
export interface RecentRatingsProps {
  /** Purchases to list, newest first. The caller decides how many. */
  purchases: readonly Purchase[];
  ratings: Readonly<Record<string, Rating>>;
  onOpen?: (purchase: Purchase) => void;
  /** Names the list for screen readers. */
  label?: string;
}
/** A white card holding a list of purchase rows with a line between them. */
export function RecentRatings({ purchases, ratings, onOpen, label = "Recent ratings" }: RecentRatingsProps) {
  return (
    <ul className="recent-ratings" aria-label={label}>
      {purchases.map((p) => (
        <li className="recent-ratings__item" key={p.id}>
          <PurchaseRow purchase={p} rating={ratings[p.id]} onOpen={() => onOpen?.(p)} />
        </li>
      ))}
    </ul>
  );
}
