import "../../../design-reference/motion.css";
import "../../styles/components.css";
import "../../styles/import-screens.css";
import { lastWeekHeading } from "../../setup/lastWeek";
import { BADGE_PATH } from "../../ui/badgeShape";
import { CategoryShape } from "../../ui/CategoryShape";
import { MenuRow } from "../../ui/MenuRow";
import { useReducedMotion } from "../../ui/useReducedMotion";
import { PauseButton } from "../../ui/Buttons";
import type { SetupScreenProps } from "./types";

const SHAPES = [
  { category: "dining", left: 26, top: 112 },
  { category: "shopping", left: 276, top: 136 },
  { category: "coffee", left: 40, top: 500 },
  { category: "rides", left: 270, top: 490 },
] as const;

/** Screen 09: last week. The heading says how many purchases came in, never that the person chose them. */
export function Screen09({ record, updateRecord, startFirstReview }: SetupScreenProps) {
  const still = useReducedMotion();
  const paused = record.motionPaused && !still;
  const count = record.lastWeekCount ?? 0;
  const once = still ? undefined : "motion-once";
  return (
    <section
      data-testid="setup-screen-09"
      className={`setup-screen import-screen import-screen--last-week${paused ? " is-paused" : ""}`}
    >
      <span className="import-screen__sheen" aria-hidden="true" />
      <div className="import-screen__stage" aria-hidden="true" data-testid="last-week-picture">
        <div
          className={`last-week__badge ${once ?? ""}`}
          style={{ animation: still ? undefined : "badge-spin-in 1s var(--ease-settle) 0.15s both" }}
        >
          <svg viewBox="0 0 200 200">
            <g className={still ? undefined : "badge-turn"} style={{ transformOrigin: "100px 100px" }}>
              <path d={BADGE_PATH} fill="var(--brand-violet)" />
            </g>
          </svg>
        </div>
        {SHAPES.map((s, i) => (
          <span
            key={s.category}
            className={`last-week__shape ${once ?? ""}`}
            style={{ left: s.left, top: s.top, animation: still ? undefined : `shape-pop-in 0.5s var(--ease-settle) ${0.75 + i * 0.09}s both` }}
          >
            <CategoryShape category={s.category} size={84} />
          </span>
        ))}
      </div>
      <MenuRow
        overPicture
        right={still ? undefined : <PauseButton paused={paused} onToggle={() => updateRecord((r) => ({ ...r, motionPaused: !r.motionPaused }))} />}
      />
      <div className="last-week__words">
        <h1 className="import-screen__heading" data-testid="last-week-heading">
          {lastWeekHeading(count)}
        </h1>
      </div>
      <div className="import-screen__body">
        <button type="button" className="button-primary" onClick={startFirstReview}>
          {count === 0 ? "See my dashboard" : "Classify my choices"}
        </button>
      </div>
    </section>
  );
}
