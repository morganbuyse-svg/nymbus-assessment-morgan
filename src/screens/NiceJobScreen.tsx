import { useId, useMemo, type CSSProperties, type Dispatch } from "react";
import { progress } from "../domain/progress";
import { computeStats, niceJobCopy } from "../domain/stats";
import type { Action, Purchase, ReviewState } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/components.css";
import "../styles/nice-job.css";
import { useReducedMotion } from "../ui/useReducedMotion";
import { BADGE_PATH } from "../ui/badgeShape";
import { CategoryShape } from "../ui/CategoryShape";
import { BackIcon } from "../ui/icons";
import { MenuRow } from "../ui/MenuRow";
import { Tag } from "../ui/Tag";

interface NiceJobScreenProps {
  state: ReviewState;
  dispatch: Dispatch<Action>;
  purchases: readonly Purchase[];
}

interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rotate: number;
  burst: 1 | 2 | 3 | 4;
}
/** The one confetti burst, with positions, sizes and colors from the design (screen 11). */
const CONFETTI: readonly Piece[] = [
  { x: 357, y: 267, w: 10, h: 30, color: "--category-dining", rotate: 12, burst: 1 },
  { x: 368, y: 319, w: 16, h: 16, color: "--category-shopping", rotate: 149, burst: 2 },
  { x: 357, y: 368, w: 12, h: 24, color: "--category-going-out", rotate: 22, burst: 3 },
  { x: 312, y: 414, w: 12, h: 24, color: "--category-coffee", rotate: 141, burst: 4 },
  { x: 303, y: 483, w: 12, h: 24, color: "--worth-it", rotate: 57, burst: 1 },
  { x: 250, y: 503, w: 12, h: 24, color: "--surface", rotate: 147, burst: 2 },
  { x: 206, y: 485, w: 12, h: 24, color: "--category-dining", rotate: 11, burst: 3 },
  { x: 165, y: 493, w: 16, h: 16, color: "--category-shopping", rotate: 36, burst: 4 },
  { x: 123, y: 496, w: 10, h: 30, color: "--category-going-out", rotate: 46, burst: 1 },
  { x: 96, y: 484, w: 12, h: 24, color: "--category-coffee", rotate: 95, burst: 2 },
  { x: 57, y: 452, w: 10, h: 30, color: "--worth-it", rotate: 15, burst: 3 },
  { x: 27, y: 378, w: 10, h: 30, color: "--surface", rotate: 109, burst: 4 },
  { x: 10, y: 325, w: 16, h: 16, color: "--category-dining", rotate: 92, burst: 1 },
  { x: -5, y: 285, w: 10, h: 30, color: "--category-shopping", rotate: 62, burst: 2 },
  { x: 16, y: 247, w: 16, h: 16, color: "--category-going-out", rotate: 87, burst: 3 },
  { x: 40, y: 166, w: 12, h: 24, color: "--category-coffee", rotate: 30, burst: 4 },
  { x: 62, y: 139, w: 16, h: 16, color: "--worth-it", rotate: 38, burst: 1 },
  { x: 102, y: 76, w: 10, h: 30, color: "--surface", rotate: 19, burst: 2 },
  { x: 131, y: 56, w: 16, h: 16, color: "--category-dining", rotate: 87, burst: 3 },
  { x: 175, y: 37, w: 10, h: 30, color: "--category-shopping", rotate: 116, burst: 4 },
  { x: 193, y: 72, w: 16, h: 16, color: "--category-going-out", rotate: 121, burst: 1 },
  { x: 254, y: 83, w: 10, h: 30, color: "--category-coffee", rotate: 79, burst: 2 },
  { x: 308, y: 71, w: 16, h: 16, color: "--worth-it", rotate: 72, burst: 3 },
  { x: 342, y: 121, w: 16, h: 16, color: "--surface", rotate: 5, burst: 4 },
  { x: 352, y: 188, w: 10, h: 30, color: "--category-dining", rotate: 29, burst: 1 },
  { x: 352, y: 230, w: 16, h: 16, color: "--category-shopping", rotate: 33, burst: 2 },
];


/** Places for the worth-it category shapes around the badge. */
const SHAPE_SLOTS = 3;

/** Categories with money rated worth it, largest worth-it amount first. Ties keep first-seen order. */
function worthItCategories(purchases: readonly Purchase[], state: ReviewState): string[] {
  const cents = new Map<string, number>();
  for (const p of purchases) {
    if (p.pending || p.isRefund || !p.category) continue;
    if (state.ratings[p.id] !== "worth-it") continue;
    cents.set(p.category, (cents.get(p.category) ?? 0) + Math.round(p.amount * 100));
  }
  return [...cents.entries()].sort((a, b) => b[1] - a[1]).map(([category]) => category);
}

/** Screen 11: the reward after the first review. The picture plays its entrance once and stops. With reduced motion it shows finished. */
export function NiceJobScreen({ state, dispatch, purchases }: NiceJobScreenProps) {
  const gradientId = useId();
  const still = useReducedMotion();
  // motion.css switches .motion-once off too; leaving the class off keeps the finished picture plain.
  const once = still ? "" : " motion-once";
  const { review, ratings } = state;
  const stats = useMemo(() => computeStats([...purchases], ratings), [purchases, ratings]);
  const categories = useMemo(() => worthItCategories(purchases, state), [purchases, state]);
  if (!review) return null;

  const info = progress(review, purchases, ratings);
  const copy = niceJobCopy(stats, info.reviewedCount);

  const back = (
    <button
      type="button"
      className="icon-button"
      aria-label="Back to last purchase"
      onClick={() => dispatch({ type: "back" })}
    >
      <BackIcon size={22} />
    </button>
  );

  return (
    <div className="nice-job" data-testid="nice-job-screen">
      <div className="nice-job__picture">
        <span className="nice-job__sheen" aria-hidden="true" />
        <div className="nice-job__stage" aria-hidden="true">
          <div className="nice-job__confetti" data-testid="nice-job-confetti">
            {CONFETTI.map((c, i) => (
              <span
                key={i}
                className={`nice-job__piece nice-job__piece--burst-${c.burst}${once}`}
                style={
                  {
                    left: c.x,
                    top: c.y,
                    width: c.w,
                    height: c.h,
                    borderRadius: c.w === 16 ? 8 : 6,
                    background: `var(${c.color})`,
                    "--piece-rotate": `${c.rotate}deg`,
                  } as CSSProperties
                }
              />
            ))}
          </div>
          {categories.slice(0, SHAPE_SLOTS).map((category, i) => (
            <span key={category} className={`nice-job__shape nice-job__shape--${i + 1}${once}`}>
              <CategoryShape category={category} size={84} />
            </span>
          ))}
          <div className={`nice-job__badge${once}`}>
            <svg viewBox="0 0 200 200">
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset=".3" stopOpacity="0" style={{ stopColor: "var(--surface)" }} />
                  <stop offset=".45" stopOpacity=".6" style={{ stopColor: "var(--surface)" }} />
                  <stop offset=".6" stopOpacity="0" style={{ stopColor: "var(--surface)" }} />
                </linearGradient>
              </defs>
              <path d={BADGE_PATH} fill="var(--worth-it)" />
              <path d={BADGE_PATH} fill={`url(#${gradientId})`} />
            </svg>
          </div>
          <div className={`nice-job__badge-text${once}`}>
            <span className="nice-job__badge-number">{copy.badgeNumber}</span>
            <span className="nice-job__badge-words">{copy.badgeWords}</span>
          </div>
        </div>
        <MenuRow overPicture left={back} />
      </div>
      <div className="nice-job__body">
        <Tag>
          {info.total} of {info.total}
        </Tag>
        <h1 className="nice-job__heading">{copy.heading}</h1>
        <p className="nice-job__text">See the rest on your dashboard.</p>
        <div className="nice-job__actions">
          <button type="button" className="button-primary" onClick={() => dispatch({ type: "finishNiceJob" })}>
            See my dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
