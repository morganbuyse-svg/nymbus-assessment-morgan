import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getConfig } from "./api/client";
import { usePurchases } from "./data/usePurchases";
import { realLauncher, type LinkLauncher } from "./plaid/launcher";
import { AppFrame } from "./screens/AppFrame";
import { Dashboard } from "./screens/Dashboard";
import { useFreshLogin } from "./screens/useFreshLogin";
import { LoadState } from "./screens/LoadState";
import { ReviewEnding } from "./screens/ReviewEnding";
import { ReviewScreen } from "./screens/ReviewScreen";
import { OpenSettingsContext, SettingsSheet, type SettingsChoice } from "./screens/SettingsSheet";
import { DeleteSheet, ResetAppContext } from "./screens/setup/DeleteSheet";
import { SETUP_SCREENS } from "./screens/setup/registry";
import type { ScreenImportEvent, SetupScreenId, SetupScreenProps, ShellScreen } from "./screens/setup/types";
import { SETUP_SCREEN_IDS } from "./screens/setup/types";
import { ImportRunner } from "./setup/importRunner";
import { initialImportState, type ImportEvent, type ImportState } from "./setup/importMachine";
import { resolveNoSource } from "./setup/noSource";
import { problemContent } from "./setup/problems";
import { loadSetup, saveSetup, startOverIfUnfinished, type SetupRecord } from "./setup/record";
import { resetOnboardingMemory } from "./setup/visitPicks";
import { startScreen } from "./setup/route";
import { firstReviewStarted } from "./setup/settings";
import { discretionaryFromSetup } from "./setup/spendingTypes";
import { useReviewStore } from "./state/useReviewStore";
import { selectReviewSet } from "./domain/selectReviewSet";
import type { Action } from "./domain/types";

export interface AppProps {
  /** Plaid's window. Tests pass a `FakeLauncher`. */
  launcher?: LinkLauncher;
  /**
   * Start with the first review already allowed to begin, as if the person had
   * left screen 4.2. Used by tests of the review screens, which skip setup.
   */
  firstReviewOpen?: boolean;
}

const isSetupScreen = (id: ShellScreen): id is SetupScreenId => (SETUP_SCREEN_IDS as readonly string[]).includes(id);

/** Whether the server offers a bank. Unknown or unreachable counts as not offered. */
function useBankAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void getConfig(controller.signal).then((r) => {
      if (!controller.signal.aborted) setAvailable(r.ok ? r.data.bankAvailable : false);
    });
    return () => controller.abort();
  }, []);
  return available;
}

/** Remounting the app on a reset gives a person with no saved data: screen 01. */
export function App(props: AppProps = {}) {
  const [visit, setVisit] = useState(0);
  const reset = useCallback(() => {
    resetOnboardingMemory();
    setVisit((n) => n + 1);
  }, []);
  return (
    <ResetAppContext.Provider value={reset}>
      <AppBody key={visit} {...props} firstReviewOpen={visit === 0 ? props.firstReviewOpen : false} />
    </ResetAppContext.Provider>
  );
}

function AppBody({ launcher = realLauncher, firstReviewOpen = false }: AppProps) {
  // A missing or damaged record loads as the empty record, which opens screen 01.
  // An onboarding left unfinished starts over, once, on the record that loads (Requirement 10.6).
  const [record, setRecordState] = useState<SetupRecord>(() => {
    const loaded = loadSetup();
    const checked = startOverIfUnfinished(loaded);
    if (checked !== loaded) {
      resetOnboardingMemory();
      saveSetup(checked);
    }
    return checked;
  });
  const recordRef = useRef(record);
  const updateRecord = useCallback((update: (r: SetupRecord) => SetupRecord) => {
    const next = update(recordRef.current);
    recordRef.current = next;
    saveSetup(next);
    setRecordState(next);
  }, []);

  const bankAvailable = useBankAvailable();
  const [view, setView] = useState<ShellScreen | null>(null);
  const [firstReviewAllowed, setFirstReviewAllowed] = useState(firstReviewOpen);
  const [importState, setImportState] = useState<ImportState>(initialImportState);

  const setupDone = record.source !== null && record.importDone;
  const { status, purchases, today, retry, refresh } = usePurchases(setupDone);
  const fresh = useFreshLogin({
    enabled: setupDone && record.source === "bank" && status === "ready",
    launcher,
    refresh,
  });
  const freshLogin = { show: fresh.card, onLogin: fresh.login };
  const discretionary = useMemo(() => discretionaryFromSetup(record), [record]);
  const store = useReviewStore(purchases, { autoStart: firstReviewAllowed, discretionary });
  const { state, dispatch: dispatchReview } = store;

  // Back from the first card of the First review throws the review away. Clear the permission to start it,
  // so the person lands on 4.2 and Start picks again (Requirements 8.4, 8.5).
  const stateRef = useRef(state);
  stateRef.current = state;
  const dispatch = useCallback(
    (action: Action) => {
      const { review, ending } = stateRef.current;
      if (action.type === "back" && review?.kind === "first" && !ending && (review.rated ?? []).length === 0) {
        setFirstReviewAllowed(false);
      }
      dispatchReview(action);
    },
    [dispatchReview],
  );

  // While an ending plays, the Dashboard under it is scrolled to the top, hidden and inert. When the ending
  // ends, focus moves to the Dashboard's heading (Requirements 14.1, 14.2, 14.8, 14.9).
  const dashboardHost = useRef<HTMLDivElement>(null);
  const endingOn = Boolean(state.ending);
  const wasEnding = useRef(false);
  useLayoutEffect(() => {
    const host = dashboardHost.current;
    if (endingOn) window.scrollTo(0, 0);
    if (host) {
      host.inert = endingOn;
      if (endingOn) host.setAttribute("aria-hidden", "true");
      else host.removeAttribute("aria-hidden");
    }
    if (wasEnding.current && !endingOn && host) {
      const heading = host.querySelector<HTMLElement>("h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    wasEnding.current = endingOn;
  });

  // Latest values for the runner's callbacks, which are created once.
  // `staleRatings`: ratings exist while no source is chosen, which only happens after a bank connection ended.
  const staleRatings = record.source === null && (firstReviewStarted(state) || Object.keys(state.ratings).length > 0);
  const latest = useRef({ staleRatings });
  latest.current = { staleRatings };
  const dispatchReviewRef = useRef(dispatchReview);
  dispatchReviewRef.current = dispatchReview;

  const [runner] = useState(
    () =>
      new ImportRunner({
        launcher,
        onChange: setImportState,
        onEvent: (event: ImportEvent) => {
          if (event.t === "choose-sample" || event.t === "exchange-ok") {
            // The old connection ended and the ratings still belong to it: start the first review over (Requirement 11.3).
            if (latest.current.staleRatings) {
              dispatchReviewRef.current({ type: "startOver" });
              setFirstReviewAllowed(false);
            }
          }
          if (event.t === "choose-sample") updateRecord((r) => ({ ...r, source: "sample" }));
          if (event.t === "exchange-ok") updateRecord((r) => ({ ...r, source: "bank" }));
        },
        onNoSource: () => {
          const outcome = resolveNoSource(recordRef.current);
          if (outcome.action === "resume-sample") {
            runner.send({ t: "choose-sample" });
            return;
          }
          updateRecord(() => outcome.record);
          setView(null);
        },
      }),
  );
  useEffect(() => {
    runner.attach();
    return () => runner.detach();
  }, [runner]);

  // The import finished: save it and let the record point at screen 4.2.
  useEffect(() => {
    if (importState.tag !== "done") return;
    const count = importState.lastWeekCount;
    updateRecord((r) => ({ ...r, importDone: true, lastWeekCount: count }));
    runner.reset();
    setView(null);
  }, [importState, runner, updateRecord]);

  // The server forgot a Bank connection while purchases were loading (usePurchases already reset the record).
  useEffect(() => {
    if (status !== "no-source") return;
    const saved = loadSetup();
    recordRef.current = saved;
    setRecordState(saved);
    if (saved.source === null) setView(null);
  }, [status]);

  const base = startScreen(record, state, { available: bankAvailable }, purchases, discretionary);
  let id: ShellScreen;
  if (importState.tag === "problem") id = String(problemContent(importState.kind).screen) as ShellScreen;
  else if (importState.tag === "importing") id = "4.1";
  else id = view ?? base;

  // Setup finished earlier but the import was cut off: pick it up again on screen 4.1.
  useEffect(() => {
    if (id === "4.1" && importState.tag === "idle" && record.source !== null && !record.importDone) {
      runner.resume(record.source);
    }
  }, [id, importState.tag, record.source, record.importDone, runner]);

  // Settings sheet.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const navigate = useCallback((next: ShellScreen | null) => setView(next), []);
  const chooseSetting = useCallback((choice: SettingsChoice) => {
    setSettingsOpen(false);
    // Changing values or spending types from Settings is benched (Onboarding Requirement 6).
    if (choice === "start-over") setView("3.8");
  }, []);
  const dispatchImport = useCallback(
    (event: ScreenImportEvent) => runner.send(event),
    [runner],
  );
  const startFirstReview = useCallback(() => {
    setFirstReviewAllowed(true);
    setView(null);
  }, []);

  // How many purchases the First review would hold, for 4.2's words. Unknown until the purchases load.
  const firstReviewSize =
    status === "ready" ? selectReviewSet(purchases, state.ratings, discretionary, "first").length : undefined;
  const sheetProps: SetupScreenProps = {
    record,
    updateRecord,
    navigate,
    importState,
    dispatchImport,
    bankAvailable,
    firstReviewSize,
    startFirstReview,
  };
  const props = sheetProps;
  let body;
  if (id === "3.8" && status === "ready") {
    // Screen 3.8 is a sheet over the dashboard.
    body = (
      <>
        <Dashboard state={state} dispatch={dispatch} purchases={purchases} today={today} discretionary={discretionary} freshLogin={freshLogin} />
        <DeleteSheet {...sheetProps} />
      </>
    );
  } else if (isSetupScreen(id) && !(id === "4.2" && firstReviewAllowed && status !== "ready")) {
    const Screen = SETUP_SCREENS[id];
    // No tab bar on any setup screen (Requirement 1.9): the shell never renders one here.
    body = <Screen {...props} />;
  } else if (status !== "ready") {
    // A Sample record whose source could not be set again is a load failure, not a setup step.
    body = <LoadState status={status === "failed" || status === "no-source" ? "failed" : "loading"} onRetry={retry} />;
  } else if (id === "dashboard") {
    body = (
      <div ref={dashboardHost} className="app-frame__host">
        <Dashboard
          state={state}
          dispatch={dispatch}
          purchases={purchases}
          today={today}
          discretionary={discretionary}
          freshLogin={freshLogin}
        />
      </div>
    );
  } else {
    body = <ReviewScreen state={state} dispatch={dispatch} purchases={purchases} />;
  }
  return (
    <OpenSettingsContext.Provider value={openSettings}>
      <AppFrame>
        {body}
        {state.ending && status === "ready" ? (
          <ReviewEnding state={state} dispatch={dispatch} purchases={purchases} />
        ) : null}
        {settingsOpen ? <SettingsSheet onChoose={chooseSetting} onClose={closeSettings} /> : null}
      </AppFrame>
    </OpenSettingsContext.Provider>
  );
}
