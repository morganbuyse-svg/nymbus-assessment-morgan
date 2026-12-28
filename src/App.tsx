import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getConfig } from "./api/client";
import { usePurchases } from "./data/usePurchases";
import { realLauncher, type LinkLauncher } from "./plaid/launcher";
import { AppFrame } from "./screens/AppFrame";
import { Dashboard } from "./screens/Dashboard";
import { LoadState } from "./screens/LoadState";
import { NiceJobScreen } from "./screens/NiceJobScreen";
import { ReviewScreen } from "./screens/ReviewScreen";
import { OpenSettingsContext, SettingsSheet, type SettingsChoice } from "./screens/SettingsSheet";
import { ResetAppContext, Screen19 } from "./screens/setup/Screen19";
import { Screen05 } from "./screens/setup/Screen05";
import { Screen06 } from "./screens/setup/Screen06";
import { SETUP_SCREENS } from "./screens/setup/registry";
import type { ScreenImportEvent, SetupScreenId, SetupScreenProps, ShellScreen } from "./screens/setup/types";
import { SETUP_SCREEN_IDS } from "./screens/setup/types";
import { ImportRunner } from "./setup/importRunner";
import { initialImportState, type ImportEvent, type ImportState } from "./setup/importMachine";
import { noSourceNotice, resolveNoSource, type NoSourceNotice } from "./setup/noSource";
import { problemContent } from "./setup/problems";
import { loadSetup, saveSetup, startOverIfUnfinished, type SetupRecord } from "./setup/record";
import { resetOnboardingMemory } from "./setup/visitPicks";
import { startScreen } from "./setup/route";
import { firstReviewStarted } from "./setup/settings";
import { discretionaryFromSetup } from "./setup/spendingTypes";
import { useReviewStore } from "./state/useReviewStore";

export interface AppProps {
  /** Plaid's window. Tests pass a `FakeLauncher`. */
  launcher?: LinkLauncher;
  /**
   * Start with the first review already allowed to begin, as if the person had
   * left screen 09. Used by tests of the review screens, which skip setup.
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
  const [notice, setNotice] = useState<NoSourceNotice | null>(null);
  const [firstReviewAllowed, setFirstReviewAllowed] = useState(firstReviewOpen);
  const [importState, setImportState] = useState<ImportState>(initialImportState);

  const setupDone = record.source !== null && record.importDone;
  const { status, purchases, retry } = usePurchases(setupDone);
  const discretionary = useMemo(() => discretionaryFromSetup(record), [record]);
  const store = useReviewStore(purchases, { autoStart: firstReviewAllowed, discretionary });
  const { state, dispatch } = store;

  // Latest values for the runner's callbacks, which are created once.
  const latest = useRef({ bankAvailable, started: firstReviewStarted(state) });
  latest.current = { bankAvailable, started: firstReviewStarted(state) };

  const [runner] = useState(
    () =>
      new ImportRunner({
        launcher,
        onChange: setImportState,
        onEvent: (event: ImportEvent) => {
          if (event.t === "choose-bank" || event.t === "choose-sample") setNotice(null);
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
          setNotice(
            noSourceNotice({ reviewStarted: latest.current.started, bankAvailable: latest.current.bankAvailable }),
          );
          setView(null);
        },
      }),
  );
  useEffect(() => {
    runner.attach();
    return () => runner.detach();
  }, [runner]);

  // The import finished: save it and let the record point at screen 09.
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
    if (saved.source === null) {
      setNotice(noSourceNotice({ reviewStarted: latest.current.started, bankAvailable: latest.current.bankAvailable }));
      setView(null);
    }
  }, [status]);

  const base = startScreen(record, state, { available: bankAvailable }, purchases, discretionary);
  let id: ShellScreen;
  if (importState.tag === "problem") id = String(problemContent(importState.kind).screen) as ShellScreen;
  else if (importState.tag === "importing") id = "08";
  else id = view ?? base;

  // Setup finished earlier but the import was cut off: pick it up again on screen 08.
  useEffect(() => {
    if (id === "08" && importState.tag === "idle" && record.source !== null && !record.importDone) {
      runner.resume(record.source);
    }
  }, [id, importState.tag, record.source, record.importDone, runner]);

  // Settings sheet, and which setup screen it opened in Edit_Mode (any other navigation ends Edit_Mode).
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editScreen, setEditScreen] = useState<"2.1" | "2.2" | null>(null);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const navigate = useCallback((next: ShellScreen | null) => {
    setEditScreen(null);
    setView(next);
  }, []);
  const chooseSetting = useCallback((choice: SettingsChoice) => {
    setSettingsOpen(false);
    if (choice === "start-over") {
      setEditScreen(null);
      setView("19");
    } else {
      const screenId = choice === "values" ? "2.2" : "2.1";
      setEditScreen(screenId);
      setView(screenId);
    }
  }, []);
  const dispatchImport = useCallback(
    (event: ScreenImportEvent) => runner.send(event),
    [runner],
  );
  const startFirstReview = useCallback(() => {
    setFirstReviewAllowed(true);
    setView(null);
  }, []);

  const sheetProps: SetupScreenProps = {
    record,
    updateRecord,
    navigate,
    importState,
    dispatchImport,
    bankAvailable,
    notice,
    startFirstReview,
  };
  const props = sheetProps;
  let body;
  if (id === "19" && status === "ready") {
    // Screen 19 is a sheet over the dashboard.
    body = (
      <>
        <Dashboard state={state} dispatch={dispatch} purchases={purchases} discretionary={discretionary} />
        <Screen19 {...sheetProps} />
      </>
    );
  } else if (isSetupScreen(id) && !(id === "09" && firstReviewAllowed && status !== "ready")) {
    const Screen = SETUP_SCREENS[id];
    // No tab bar on any setup screen (Requirement 1.9): the shell never renders one here.
    if (id === "2.2" && editScreen === "2.2") body = <Screen05 {...props} editMode />;
    else if (id === "2.1" && editScreen === "2.1") {
      body = (
        <Screen06
          {...props}
          edit={{
            review: state,
            purchases,
            // Keep the ratings; only a review that Save just started is stored.
            onSaved: (next) => {
              if (next.review && next.review !== state.review) {
                dispatch({ type: "startReview", ids: next.review.ids, kind: next.review.kind });
              }
            },
            onClose: () => navigate("dashboard"),
          }}
        />
      );
    } else body = <Screen {...props} />;
  } else if (status !== "ready") {
    // A Sample record whose source could not be set again is a load failure, not a setup step.
    body = <LoadState status={status === "failed" || status === "no-source" ? "failed" : "loading"} onRetry={retry} />;
  } else if (id === "nice-job") {
    body = <NiceJobScreen state={state} dispatch={dispatch} purchases={purchases} />;
  } else if (id === "dashboard") {
    body = (
      <Dashboard
        state={state}
        dispatch={dispatch}
        purchases={purchases}
        discretionary={discretionary}
        onChangeSpendingTypes={() => chooseSetting("spending-types")}
      />
    );
  } else {
    body = <ReviewScreen state={state} dispatch={dispatch} purchases={purchases} />;
  }
  return (
    <OpenSettingsContext.Provider value={openSettings}>
      <AppFrame>
        {body}
        {settingsOpen ? <SettingsSheet onChoose={chooseSetting} onClose={closeSettings} /> : null}
      </AppFrame>
    </OpenSettingsContext.Provider>
  );
}
