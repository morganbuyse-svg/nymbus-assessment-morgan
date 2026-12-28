/**
 * Import state machine: a pure reducer `(state, event) => { state, effects }`.
 * Every problem screen follows from its state. The caller runs the effects and
 * feeds the results back in as events. No clock, network or storage in here.
 */

/** Plaid says "not ready" for up to this long before screen 3.4. */
export const SLOW_LIMIT_MS = 30_000;
/** Time between checks for purchases. The caller waits this long on "check-after-3s". */
export const CHECK_EVERY_MS = 3_000;
/** Screen 4.1 shows for at least this long, for a Sample and a Bank import, so it never flashes. */
export const INTRO_HOLD_MS = 2_500;

export type Effect =
  | "request-token"
  | "open-link"
  | "exchange"
  | "check-after-3s"
  | "set-sample"
  | "wait-for-hold";

export type ProblemKind = "closed" | "error" | "slow" | "no-recent" | "server-down";

export type ImportState =
  | { tag: "idle" }
  | { tag: "getting-token" }
  | { tag: "link-open" }
  | { tag: "exchanging" }
  // `ready` is set when purchases arrived before the sample hold ended.
  // `sampleSetup` is true until the first check answers, so a failure repeats "set-sample".
  | { tag: "importing"; waitingSince: number; holdUntil: number; ready?: number; sampleSetup?: true }
  | { tag: "done"; lastWeekCount: number }
  | {
      tag: "problem";
      kind: ProblemKind;
      retry: "bank" | "check" | "action";
      // Only on server-down: the effect that failed, so "Try again" repeats it.
      failed?: Effect;
    };

/** `needs-login` is handled exactly like `failed`: the first import shows 3.3. */
export type CheckResult = "waiting" | "failed" | "needs-login" | { ready: number };

export type ImportEvent =
  | { t: "choose-bank" }
  | { t: "choose-sample"; now: number }
  | { t: "token-ok" }
  | { t: "link-success" }
  | { t: "link-exit"; hadError: boolean }
  | { t: "link-load-failed" }
  | { t: "exchange-ok"; now: number }
  | { t: "check"; result: CheckResult; now: number }
  | { t: "failure"; kind: "reason" | "unreachable" }
  | { t: "tick"; now: number }
  | { t: "retry"; now: number };

export interface Step {
  state: ImportState;
  effects: Effect[];
}

export const initialImportState: ImportState = { tag: "idle" };

const step = (state: ImportState, ...effects: Effect[]): Step => ({ state, effects });

const problem = (
  kind: Exclude<ProblemKind, "server-down">,
): ImportState => ({
  tag: "problem",
  kind,
  retry: kind === "slow" || kind === "no-recent" ? "check" : "bank",
});

const serverDown = (failed: Effect): Step =>
  step({ tag: "problem", kind: "server-down", retry: "action", failed });

const startBank = (): Step => step({ tag: "getting-token" }, "request-token");

const startChecking = (now: number, hold: number, ...first: Effect[]): Step =>
  step(
    {
      tag: "importing",
      waitingSince: now,
      holdUntil: now + hold,
      ...(first.includes("set-sample") ? { sampleSetup: true as const } : {}),
    },
    ...first,
    "check-after-3s",
  );

const isCount = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0;

/** The effect that was in flight when a failure arrives in this state. */
function inFlight(state: ImportState): Effect | null {
  switch (state.tag) {
    case "getting-token":
      return "request-token";
    case "link-open":
      return "open-link";
    case "exchanging":
      return "exchange";
    case "importing":
      return state.sampleSetup ? "set-sample" : "check-after-3s";
    default:
      return null;
  }
}

function handleCheck(
  state: Extract<ImportState, { tag: "importing" }>,
  result: CheckResult,
  now: number,
): Step {
  const { sampleSetup: _ignored, ...rest } = state;
  state = rest;
  if (result === "failed" || result === "needs-login") return step(problem("error"));
  if (result === "waiting") {
    // Purchases already arrived and only the hold is left, so a late "waiting" is never a slow import.
    if (state.ready !== undefined) {
      return now >= state.holdUntil ? step({ tag: "done", lastWeekCount: state.ready }) : step(state, "wait-for-hold");
    }
    return now - state.waitingSince >= SLOW_LIMIT_MS
      ? step(problem("slow"))
      : step(state, "check-after-3s");
  }
  if (typeof result !== "object" || result === null || !isCount(result.ready)) {
    return serverDown("check-after-3s"); // bad shape
  }
  if (result.ready === 0) return step(problem("no-recent"));
  if (now >= state.holdUntil) return step({ tag: "done", lastWeekCount: result.ready });
  return step({ ...state, ready: result.ready }, "wait-for-hold");
}

export function importReducer(state: ImportState, event: ImportEvent): Step {
  switch (event.t) {
    case "choose-bank":
      return state.tag === "idle" || state.tag === "problem" ? startBank() : step(state);

    case "choose-sample":
      return state.tag === "idle" || state.tag === "problem"
        ? startChecking(event.now, INTRO_HOLD_MS, "set-sample")
        : step(state);

    case "token-ok":
      return state.tag === "getting-token" ? step({ tag: "link-open" }, "open-link") : step(state);

    case "link-success":
      return state.tag === "link-open" ? step({ tag: "exchanging" }, "exchange") : step(state);

    case "link-exit":
      return state.tag === "link-open"
        ? step(problem(event.hadError ? "error" : "closed"))
        : step(state);

    case "link-load-failed":
      return state.tag === "link-open" ? step(problem("error")) : step(state);

    case "exchange-ok":
      return state.tag === "exchanging" ? startChecking(event.now, INTRO_HOLD_MS) : step(state);

    case "check":
      return state.tag === "importing" ? handleCheck(state, event.result, event.now) : step(state);

    case "failure": {
      const failed = inFlight(state);
      if (failed === null) return step(state);
      if (event.kind === "unreachable") {
        // A sample import that hasn't had its first answer repeats "set-sample".
        return serverDown(failed);
      }
      return step(problem("error"));
    }

    case "tick": {
      if (state.tag !== "importing") return step(state);
      if (state.ready !== undefined) {
        return event.now >= state.holdUntil
          ? step({ tag: "done", lastWeekCount: state.ready })
          : step(state, "wait-for-hold");
      }
      return event.now - state.waitingSince >= SLOW_LIMIT_MS ? step(problem("slow")) : step(state);
    }

    case "retry": {
      if (state.tag !== "problem") return step(state);
      if (state.kind === "closed" || state.kind === "error") return startBank();
      if (state.kind === "slow" || state.kind === "no-recent") return startChecking(event.now, INTRO_HOLD_MS);
      switch (state.failed) {
        case "request-token":
          return startBank();
        case "open-link":
          return step({ tag: "link-open" }, "open-link");
        case "exchange":
          return step({ tag: "exchanging" }, "exchange");
        case "set-sample":
          return startChecking(event.now, INTRO_HOLD_MS, "set-sample");
        default:
          return startChecking(event.now, INTRO_HOLD_MS);
      }
    }
  }
}
