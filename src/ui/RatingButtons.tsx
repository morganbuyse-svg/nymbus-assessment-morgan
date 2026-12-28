import type { ReactNode } from "react";
import { CheckIcon, CrossIcon, LeaveOutIcon } from "./icons";
import { shapePath } from "./shapes";
import "../styles/rating-buttons.css";

export type Rating = "worth-it" | "not-worth-it";

export interface RatingButtonProps {
  rating: Rating;
  /** Set on screens where the choice is shown (Purchase details). Leave it out on the review screen, where nothing is pressed yet. */
  chosen?: boolean;
  /** A card is being dragged toward this button: it grows by 7%. */
  dragged?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

const COPY: Record<Rating, string> = { "worth-it": "Worth it", "not-worth-it": "Not worth it" };

/** One 92px rating tile. The corner shape holds a check (worth it) or a cross (not worth it). */
export function RatingButton({ rating, chosen, dragged, disabled, onClick }: RatingButtonProps) {
  const worth = rating === "worth-it";
  const cls = [
    "rate-btn",
    worth ? "rate-btn--worth-it" : "rate-btn--not-worth-it",
    chosen ? "rate-btn--chosen" : "",
    dragged ? "rate-btn--dragged" : "",
  ].filter(Boolean).join(" ");
  const Icon = worth ? CheckIcon : CrossIcon;
  return (
    <button type="button" className={cls} aria-pressed={chosen} disabled={disabled} onClick={onClick}>
      <span className="rate-btn__corner" aria-hidden="true">
        <svg viewBox="0 0 100 100" className="rate-btn__shape">
          <path d={shapePath(worth ? "other" : "dining")} />
        </svg>
        <Icon size={41} strokeWidth={2.6} style={{ position: "absolute", left: 29, top: 30 }} />
      </span>
      <span className="rate-btn__label">{COPY[rating]}</span>
    </button>
  );
}

/** The two rating tiles side by side, 12px apart. */
export function RatingButtons({ children }: { children: ReactNode }) {
  return <div className="rate-btns">{children}</div>;
}

export interface LeaveOutPillProps {
  /** A card is being dragged toward it. */
  dragged?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

/** The quiet "Leave out" pill that sits under the rating buttons. */
export function LeaveOutPill({ dragged, disabled, onClick }: LeaveOutPillProps) {
  return (
    <button
      type="button"
      className={dragged ? "leave-pill leave-pill--dragged" : "leave-pill"}
      disabled={disabled}
      onClick={onClick}
    >
      <LeaveOutIcon size={18} strokeWidth={2.2} />
      Leave out
    </button>
  );
}
