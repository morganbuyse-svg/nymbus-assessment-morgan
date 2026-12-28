/**
 * Navigation rules for the three intro screens (1.1, 1.2, 1.3).
 *
 * Pure: no timers, no storage. The caller passes the current time with each
 * forward and back event, and acts on the returned effects.
 */

export type IntroScreenId = "1.1" | "1.2" | "1.3";

export interface IntroState {
  screen: IntroScreenId;
  /** Reached by Back: show the finished picture with no replay. */
  still: boolean;
  phase: "idle" | "launching" | "done";
  /** Time before which forward and back taps are ignored. */
  lockedUntil: number;
  paused: boolean;
}

export type IntroEvent =
  | { t: "forward"; now: number }
  | { t: "back"; now: number }
  | { t: "skip" }
  | { t: "launch-end" }
  | { t: "toggle-pause" };

export type IntroEffect = { t: "finish" };

/** Forward and back taps inside this window after a move are ignored. */
export const STEP_LOCK_MS = 400;

const ORDER: readonly IntroScreenId[] = ["1.1", "1.2", "1.3"];

export function introReducer(
  state: IntroState,
  event: IntroEvent,
  ctx: { reduced: boolean },
): { state: IntroState; effects: IntroEffect[] } {
  const none = { state, effects: [] as IntroEffect[] };

  // The pause choice is a setting, so it works in every phase.
  if (event.t === "toggle-pause") {
    return { state: { ...state, paused: !state.paused }, effects: [] };
  }

  // Once finished, nothing else counts: `finish` is returned at most once.
  if (state.phase === "done") return none;

  switch (event.t) {
    case "forward": {
      // First tap wins: ignore while launching or inside the lock window.
      if (state.phase !== "idle" || event.now < state.lockedUntil) return none;
      if (state.screen === "1.3") {
        if (ctx.reduced) {
          return { state: { ...state, phase: "done" }, effects: [{ t: "finish" }] };
        }
        return { state: { ...state, phase: "launching" }, effects: [] };
      }
      const next = ORDER[ORDER.indexOf(state.screen) + 1];
      return {
        state: { ...state, screen: next, still: false, lockedUntil: event.now + STEP_LOCK_MS },
        effects: [],
      };
    }
    case "back": {
      if (state.phase !== "idle" || event.now < state.lockedUntil) return none;
      if (state.screen === "1.1") return none;
      const prev = ORDER[ORDER.indexOf(state.screen) - 1];
      return {
        state: { ...state, screen: prev, still: true, lockedUntil: event.now + STEP_LOCK_MS },
        effects: [],
      };
    }
    case "skip": {
      // Skip finishes straight away, with no launch, and only from idle.
      if (state.phase !== "idle") return none;
      return { state: { ...state, phase: "done" }, effects: [{ t: "finish" }] };
    }
    case "launch-end": {
      if (state.phase !== "launching") return none;
      return { state: { ...state, phase: "done" }, effects: [{ t: "finish" }] };
    }
  }
}
