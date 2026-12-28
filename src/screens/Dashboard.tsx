import { useEffect, useMemo, useRef, type CSSProperties, type Dispatch } from "react";
import { categoryToken } from "../domain/categories";
import { dashboardMode, reviewButton } from "../domain/screen";
import { selectReviewSet } from "../domain/selectReviewSet";
import { savedDiscretionary } from "../setup/spendingTypes";
import { computeStats, totalCopy } from "../domain/stats";
import type { Action, Purchase, ReviewState } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/components.css";
import "../styles/dashboard.css";
import { Gauge, GaugeLegend } from "../ui/Gauge";
import { CategoryBadge } from "../ui/CategoryBadge";
import { MenuRow } from "../ui/MenuRow";
import { softSheen, tintVar } from "../ui/color";
import { PurchaseDetails } from "./PurchaseDetails";
import { SettingsButton, useOpenSettings } from "./SettingsSheet";

interface DashboardProps {
  state: ReviewState;
  dispatch: Dispatch<Action>;
  purchases: readonly Purchase[];
  /** Spending types to review. Defaults to the saved setup. */
  discretionary?: ReadonlySet<string>;
  /** Opens screen 2.1 in Edit_Mode. The empty state shows its button only when this is given. */
  onChangeSpendingTypes?: () => void;
}

/** Kiro's choice: kind, plain wording for the ratings still needed. */
function ratingsLeftText(left: number): string {
  return left === 1 ? "1 more rating to see your rate" : `${left} more ratings to see your rate`;
}

const BAR_SHEEN = softSheen(0.4);

export function Dashboard({ state, dispatch, purchases, discretionary, onChangeSpendingTypes }: DashboardProps) {
  const openSettings = useOpenSettings();
  const disc = useMemo(() => discretionary ?? savedDiscretionary(), [discretionary]);
  const list = useMemo(() => [...purchases], [purchases]);
  const stats = useMemo(() => computeStats(list, state.ratings), [list, state.ratings]);
  const byId = useMemo(() => new Map(list.map((p) => [p.id, p])), [list]);
  const mode = dashboardMode(state, list, disc);
  const button = reviewButton(state, list, disc);

  const onReview = () => {
    if (button.disabled) return;
    if (button.label === "Continue review") {
      dispatch({ type: "continueReview" });
    } else {
      const ids = selectReviewSet(list, state.ratings, disc, "later");
      dispatch({ type: "startReview", ids, kind: "later" });
    }
  };

  // Back from a review lands here with a review still open: return focus to the button that opened it (7.4).
  const reviewButtonRef = useRef<HTMLButtonElement>(null);
  const cameBack = button.label === "Continue review";
  useEffect(() => {
    if (cameBack) reviewButtonRef.current?.focus();
  }, [cameBack]);
  const reviewControls = (
    <>
      <button type="button" className="button-primary" ref={reviewButtonRef} disabled={button.disabled} onClick={onReview}>
        {button.label}
      </button>
      {button.message && <p className="dashboard__message">{button.message}</p>}
    </>
  );

  const settingsButton = <SettingsButton onOpen={openSettings} />;

  if (mode === "empty") {
    return (
      <div className="dashboard" data-testid="dashboard">
        <section className="dashboard__top" aria-label="Worth-it rate">
          <MenuRow right={settingsButton} />
          <h1 className="dashboard__empty">There's nothing to review yet.</h1>
          <p className="dashboard__message">Your recent purchases don't match the spending types you picked.</p>
          {onChangeSpendingTypes && (
            <button type="button" className="button-secondary" onClick={onChangeSpendingTypes}>
              Change my spending types
            </button>
          )}
          {reviewControls}
        </section>
      </div>
    );
  }

  const total = totalCopy(stats);

  return (
    <div className="dashboard" data-testid="dashboard">
      <section className="dashboard__top" aria-label="Worth-it rate">
        <MenuRow right={settingsButton} />
        {stats.showRate ? (
          <>
            <Gauge
              pieces={stats.gauge}
              rate={stats.rate ?? 0}
              purchases={byId}
              selectedId={state.selectedId}
              onSelect={(id) => dispatch({ type: "select", id })}
            />
            <GaugeLegend />
            <PurchaseDetails
              pieces={stats.gauge}
              purchases={byId}
              selectedId={state.selectedId}
              dispatch={dispatch}
            />
          </>
        ) : (
          <>
            <h1 className="dashboard__left">{ratingsLeftText(stats.ratingsLeft)}</h1>
            {stats.rows.length > 0 && (
              <div className="dashboard__shapes" aria-hidden="true">
                {stats.rows.map((row) => (
                  <CategoryBadge key={row.category} category={row.category} size={56} />
                ))}
              </div>
            )}
          </>
        )}
        {reviewControls}
      </section>

      <div className="dashboard__total motion-once">
        {total.amount !== null && <span className="dashboard__total-amount">{total.amount}</span>}
        <span className="dashboard__total-text" style={total.amount !== null ? undefined : { marginTop: 0 }}>
          {total.text}
        </span>
      </div>

      {stats.showRate && stats.rows.length > 0 && (
        <section className="dashboard__panel" aria-labelledby="dashboard-share">
          <h2 id="dashboard-share">Share you'd repeat</h2>
          <ul className="dashboard__rows">
            {stats.rows.map((row, index) => {
              const colorVar = categoryToken(row.category);
              const style = { "--bar-delay": `${0.55 + index * 0.07}s` } as CSSProperties;
              return (
                <li key={row.category} className="dashboard__row">
                  <CategoryBadge category={row.category} />
                  <span className="dashboard__row-body">
                    <span className="dashboard__row-head">
                      <span className="dashboard__row-name">{row.label}</span>
                      <span className="dashboard__row-percent">{row.percent}%</span>
                    </span>
                    <span className="dashboard__bar" aria-hidden="true" style={{ background: tintVar(colorVar, 0.78) }}>
                      <span
                        className="dashboard__bar-fill motion-once"
                        style={{
                          ...style,
                          width: `${row.percent}%`,
                          background: `${BAR_SHEEN}, linear-gradient(135deg, ${tintVar(colorVar, 0.22)}, var(${colorVar}))`,
                        }}
                      />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
