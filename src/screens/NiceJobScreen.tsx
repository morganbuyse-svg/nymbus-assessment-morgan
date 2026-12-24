import { useId, useMemo, type Dispatch } from "react";
import { progress } from "../domain/progress";
import { computeStats, niceJobCopy } from "../domain/stats";
import type { Action, Purchase, ReviewState } from "../domain/types";
import "../styles/components.css";
import "../styles/nice-job.css";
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

/** Screen 11: the reward after the first review. The finished picture, without motion. */
export function NiceJobScreen({ state, dispatch, purchases }: NiceJobScreenProps) {
  const gradientId = useId();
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
          {categories.slice(0, SHAPE_SLOTS).map((category, i) => (
            <span key={category} className={`nice-job__shape nice-job__shape--${i + 1}`}>
              <CategoryShape category={category} size={84} />
            </span>
          ))}
          <div className="nice-job__badge">
            <svg viewBox="0 0 200 200">
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset=".3" stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset=".45" stopColor="#FFFFFF" stopOpacity=".6" />
                  <stop offset=".6" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={BADGE_PATH} fill="var(--worth-it)" />
              <path d={BADGE_PATH} fill={`url(#${gradientId})`} />
            </svg>
          </div>
          <div className="nice-job__badge-text">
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
