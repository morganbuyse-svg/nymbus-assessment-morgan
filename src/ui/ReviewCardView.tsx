import type { CSSProperties, ReactNode } from "react";
import { categoryToken } from "../domain/categories";
import { CategoryShape } from "./CategoryShape";
import "./reviewCardView.css";

/** Categories whose color needs white text, from the notes in design-reference/tokens.css. */
export const WHITE_TEXT_CATEGORIES: ReadonlySet<string> = new Set([
  "subscriptions",
  "clothes",
  "gas-and-parking",
  "home-goods",
  "pets",
  "gifts",
]);

interface ReviewCardViewProps {
  /** Category id such as "dining". Sets the card color and the shape. */
  category: string;
  /** Text for the category tag, such as "Dining out". */
  categoryLabel: string;
  store: string;
  /** Already formatted, such as "$64.20". */
  amount: string;
  /** Already formatted, such as "Sat, Dec 19 · Card ••17". */
  meta: string;
  /** Swipe labels, drag handlers and the like are passed by the screen. */
  children?: ReactNode;
  /** Moves the category shape, for example while dragging. */
  shapeStyle?: CSSProperties;
  /** Class for the wrapper around the shape, so the screen can add its pop-in motion. */
  shapeMotionClass?: string;
}

/**
 * The review card. It fills the space it is placed in (the screen sizes the parent).
 * Props only: no data logic, no drag logic.
 */
export function ReviewCardView({
  category,
  categoryLabel,
  store,
  amount,
  meta,
  children,
  shapeStyle,
  shapeMotionClass,
}: ReviewCardViewProps) {
  const cls = ["review-card-view", WHITE_TEXT_CATEGORIES.has(category) ? "review-card-view--white-text" : ""]
    .filter(Boolean)
    .join(" ");
  const style = { "--card-color": `var(${categoryToken(category)})` } as CSSProperties;
  return (
    <div className={cls} style={style} data-category={category}>
      <span className="review-card-view__sheen" aria-hidden="true" />
      <span className="review-card-view__shape" aria-hidden="true" style={shapeStyle}>
        <span className={shapeMotionClass}>
          <CategoryShape category={category} />
        </span>
      </span>
      <div className="review-card-view__top">
        <span className="review-card-view__category">{categoryLabel}</span>
      </div>
      <div className="review-card-view__spacer" />
      <div className="review-card-view__bottom">
        <span className="review-card-view__store">{store}</span>
        <span className="review-card-view__amount">{amount}</span>
        <span className="review-card-view__meta">{meta}</span>
      </div>
      {children}
    </div>
  );
}
