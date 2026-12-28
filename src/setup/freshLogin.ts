/**
 * Screen 3.7: whether the dashboard shows the fresh-login card. A pure reducer.
 * The card shows exactly when the last known check said `needs-login`. An unknown
 * check (the check itself failed) changes nothing. A login that closes or fails never
 * removes the card. Only a good check does.
 */
import type { ImportCheck } from "../api/client";
export type FreshLoginState = { card: boolean; opening: boolean };
export type FreshLoginEvent =
  | { type: "checked"; status: "ok" | "needs-login" | "unknown" }
  | { type: "login-start" }
  | { type: "login-closed" }
  | { type: "login-failed" }
  | { type: "login-success" }; // the next event is a "checked"
export const initialFreshLogin: FreshLoginState = { card: false, opening: false };
export function freshLogin(state: FreshLoginState, event: FreshLoginEvent): FreshLoginState {
  switch (event.type) {
    case "checked":
      if (event.status === "unknown") return state;
      return { ...state, card: event.status === "needs-login" };
    case "login-start":
      return state.opening ? state : { ...state, opening: true };
    case "login-closed":
    case "login-failed":
    case "login-success":
      return state.opening ? { ...state, opening: false } : state;
  }
}
/** Ready and waiting both mean logged in. Needs-login stays. A failed check is unknown. */
export function checkStatus(answer: ImportCheck): "ok" | "needs-login" | "unknown" {
  switch (answer.status) {
    case "ready":
    case "waiting":
      return "ok";
    case "needs-login":
      return "needs-login";
    case "failed":
      return "unknown";
  }
}
