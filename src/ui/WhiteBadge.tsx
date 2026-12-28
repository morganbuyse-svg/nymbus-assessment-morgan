import { useId } from "react";
import "../styles/white-badge.css";
import { BADGE_PATH } from "./badgeShape";

const HEART_PATH = "M0 36C-30 14-44 -2-44 -20c0-14 10-24 22-24 9 0 17 5 22 14 5-9 13-14 22-14 12 0 22 10 22 24C44-2 30 14 0 36z";
const LOCK_BODY_PATH = "M20 2a16 16 0 0 1 9 29l5 23H6l5-23A16 16 0 0 1 20 2z";
const LOCK_SHACKLE_PATH = "M70 104V70a30 30 0 0 1 60 0v34";

export type WhiteBadgeProps =
  | {
      /** A count, such as the 3 in "3 of 5 were worth it". */
      count: number | string;
      /** The words under the count. */
      words?: string;
      className?: string;
    }
  | {
      icon: "lock" | "heart";
      /** Spoken name for the picture, because an icon has no text of its own. */
      label: string;
      className?: string;
    };

/**
 * The white badge: the wavy badge shape in `surface` with the sheen streak, holding the lock, the heart or a count.
 * Takes props only and has no motion of its own. A screen adds its entrance with `className`.
 */
export function WhiteBadge(props: WhiteBadgeProps) {
  const gradientId = useId();
  const content =
    "icon" in props ? (
      <svg className="white-badge__icon" viewBox="0 0 200 200" role="img" aria-label={props.label}>
        {props.icon === "heart" ? (
          <path d={HEART_PATH} transform="translate(100 104)" fill="var(--ink)" />
        ) : (
          <>
            <path d={LOCK_SHACKLE_PATH} fill="none" stroke="var(--ink)" strokeWidth="14" strokeLinecap="round" />
            <path d={LOCK_BODY_PATH} transform="translate(66 86) scale(1.7)" fill="var(--ink)" />
          </>
        )}
      </svg>
    ) : (
      <span className="white-badge__text">
        <span className="white-badge__number">{props.count}</span>
        {props.words && <span className="white-badge__words">{props.words}</span>}
      </span>
    );
  return (
    <div className={`white-badge${props.className ? ` ${props.className}` : ""}`} data-part="white-badge">
      <svg className="white-badge__shape" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset=".3" stopOpacity="0" style={{ stopColor: "var(--surface)" }} />
            <stop offset=".45" stopOpacity=".6" style={{ stopColor: "var(--surface)" }} />
            <stop offset=".6" stopOpacity="0" style={{ stopColor: "var(--surface)" }} />
          </linearGradient>
        </defs>
        <path d={BADGE_PATH} fill="var(--surface)" />
        <path d={BADGE_PATH} fill={`url(#${gradientId})`} />
      </svg>
      {content}
    </div>
  );
}
