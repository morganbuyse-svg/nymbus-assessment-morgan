import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch } from "react";
import { resolveToday } from "../api/client";
import { buildDashboard } from "../domain/dashboard";
import { formatMoney } from "../domain/money";
import { selectReviewSet } from "../domain/selectReviewSet";
import type { Action, Purchase, ReviewState } from "../domain/types";
import { REWARDS } from "../setup/onboardingPicks";
import { loadSetup } from "../setup/record";
import { savedDiscretionary } from "../setup/spendingTypes";
import "../../design-reference/motion.css";
import "../styles/dashboard.css";
import { AllTransactionsCard, Banner, MoneyCard, MoneyCards } from "../ui/DashboardParts";
import { EmptyList } from "../ui/EmptyList";
import { FreshLoginCard } from "../ui/FreshLoginCard";
import { MenuRow } from "../ui/MenuRow";
import { RecentRatings } from "../ui/PurchaseRow";
import { Ring, type RingView } from "../ui/Ring";
import { Switch } from "../ui/Switch";
import { ValuesSection, type ValuePiece } from "../ui/ValuesSection";
import { REWARD_LOOKS } from "./setup/rewardLook";
import { PurchaseDetails } from "./PurchaseDetails";
import { SettingsButton, useOpenSettings } from "./SettingsSheet";

interface DashboardProps {
  state: ReviewState;
  dispatch: Dispatch<Action>;
  purchases: readonly Purchase[];
  /** "YYYY-MM-DD" from the purchases response. Missing: the browser's local date (Requirement 11.8). */
  today?: string | null;
  /** Spending types to review. Defaults to the saved setup. */
  discretionary?: ReadonlySet<string>;
  /** The saved answers from screen 2.2 (reward ids). Defaults to the saved setup. */
  values?: readonly string[];
  /** The fresh-login card (3.7). Shown above the switch while `show` is true. */
  freshLogin?: { show: boolean; onLogin: () => void };
}

const SWITCH_OPTIONS = [
  { value: "worth-it", label: "Worth it or not" },
  { value: "categories", label: "Categories" },
] as const;

const tokenName = (cssVar: string): string => cssVar.replace(/^var\(/, "").replace(/\)$/, "");

/** The saved answers from 2.2 as Values_Section pieces, in the order of screen 2.2. Unknown ids are dropped. */
export function valuePieces(ids: readonly string[]): ValuePiece[] {
  const saved = new Set(ids);
  return REWARDS.filter((r) => saved.has(r.id) && REWARD_LOOKS[r.id]).map((r) => ({
    label: r.label,
    colorToken: tokenName(REWARD_LOOKS[r.id].color),
    iconPath: REWARD_LOOKS[r.id].icon,
  }));
}

const readyLine = (n: number) => (n === 1 ? "1 purchase is ready" : `${n} purchases are ready`);

export function Dashboard({ state, dispatch, purchases, today, discretionary, values, freshLogin }: DashboardProps) {
  const openSettings = useOpenSettings();
  const disc = useMemo(() => discretionary ?? savedDiscretionary(), [discretionary]);
  const answers = useMemo(() => valuePieces(values ?? loadSetup().values), [values]);
  const list = useMemo(() => [...purchases], [purchases]);
  const day = resolveToday(today);
  const model = useMemo(
    () =>
      buildDashboard({
        purchases: list,
        ratings: state.ratings,
        ratingOrder: state.ratingOrder ?? [],
        discretionary: disc,
        today: day,
      }),
    [list, state.ratings, state.ratingOrder, disc, day],
  );

  // The view and the picked piece live here, in screen state. Changing the Switch clears the pick.
  const [view, setView] = useState<RingView>("worth-it");
  const [picked, setPicked] = useState<string | null>(null);
  const changeView = (next: RingView) => {
    setView(next);
    setPicked(null);
  };
  const selected = picked !== null && model.ringTotals.some((t) => t.category === picked) ? picked : null;
  useEffect(() => {
    if (picked !== null && selected === null) setPicked(null);
  }, [picked, selected]);

  // When an ending starts, the Ring's middle must sit where the ending measures it (Requirement 15.3).
  const endingOn = Boolean(state.ending);
  useLayoutEffect(() => {
    if (endingOn) window.scrollTo(0, 0);
  }, [endingOn]);

  const byId = useMemo(() => new Map(list.map((p) => [p.id, p])), [list]);
  const recent = model.recentIds.map((id) => byId.get(id)).filter((p): p is Purchase => p !== undefined);

  // Purchase details (5.4) opens over the page. The page stays where it is. On Back, restore the scroll and
  // put focus on the same row, or on the first row, or on the list card when it is empty (Requirement 8.8).
  const selectedId = state.selectedId;
  const opened = selectedId !== null ? byId.get(selectedId) : undefined;
  const pageRef = useRef<HTMLDivElement>(null);
  const openedFrom = useRef<{ id: string; scroll: number } | null>(null);
  const openDetails = (p: Purchase) => {
    openedFrom.current = { id: p.id, scroll: window.scrollY };
    dispatch({ type: "select", id: p.id });
  };
  const closeDetails = useCallback(() => dispatch({ type: "close" }), [dispatch]);
  // The opened purchase is gone from the list: close.
  useEffect(() => {
    if (selectedId !== null && !opened) dispatch({ type: "close" });
  }, [selectedId, opened, dispatch]);
  const detailsOpen = Boolean(opened);
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    const page = pageRef.current;
    if (page) page.inert = detailsOpen;
    if (detailsOpen) {
      if (!wasOpen.current && openedFrom.current === null && selectedId !== null) {
        openedFrom.current = { id: selectedId, scroll: window.scrollY };
      }
    } else if (wasOpen.current && page) {
      const from = openedFrom.current;
      openedFrom.current = null;
      if (from) window.scrollTo(0, from.scroll);
      const row =
        page.querySelector<HTMLElement>(`[data-purchase-id="${from ? CSS.escape(from.id) : ""}"]`) ??
        page.querySelector<HTMLElement>("[data-purchase-id]") ??
        page.querySelector<HTMLElement>(".dashboard__recent");
      if (row) {
        if (!row.matches("button")) row.tabIndex = -1;
        row.focus({ preventScroll: true });
      }
    }
    wasOpen.current = detailsOpen;
  }, [detailsOpen, selectedId]);
  const startReview = () => {
    const ids = selectReviewSet(list, state.ratings, disc, "later");
    dispatch({ type: "startReview", ids, kind: "later" });
  };

  const loginCard = freshLogin?.show ? <FreshLoginCard onLogin={freshLogin.onLogin} /> : null;

  return (
    <>
    <div ref={pageRef} className={answers.length > 0 ? "dashboard dashboard--values" : "dashboard"} data-testid="dashboard">
      <h1 id="dashboard-heading" className="visually-hidden" tabIndex={-1}>
        Your dashboard
      </h1>
      <MenuRow right={<SettingsButton onOpen={openSettings} />} />
      {loginCard}
      {model.hasRatings && (
        <Switch label="Color the graph by" options={SWITCH_OPTIONS} value={view} onChange={changeView} />
      )}
      <Ring
        view={view}
        ringTotals={model.ringTotals}
        categoryCount={model.categoryCount}
        selectedId={selected}
        onSelect={setPicked}
        waiting={model.waitingCategories}
      />
      {model.hasRatings && (
        <MoneyCards>
          <MoneyCard rating="worth-it" amount={formatMoney(model.worthCents / 100)} />
          <MoneyCard rating="not-worth-it" amount={formatMoney(model.notWorthCents / 100)} />
        </MoneyCards>
      )}
      {model.bannerLabel !== null && (
        <Banner title={model.bannerLabel} detail={readyLine(model.readyCount)} onClick={startReview} />
      )}
      <AllTransactionsCard count={model.monthCount} month={model.monthName} />
      <section className="dashboard__recent" aria-labelledby="dashboard-recent">
        <h2 id="dashboard-recent" className="dashboard__recent-heading">
          Your recent ratings
        </h2>
        {recent.length > 0 ? (
          <RecentRatings purchases={recent} ratings={state.ratings}
            label="Your recent ratings"
            onOpen={openDetails}
          />
        ) : (
          <EmptyList>Your ratings will show up here</EmptyList>
        )}
      </section>
      {answers.length > 0 && <ValuesSection values={answers} />}
    </div>
    {opened && (
      <PurchaseDetails purchase={opened} rating={state.ratings[opened.id]} dispatch={dispatch} onBack={closeDetails} />
    )}
    </>
  );
}
