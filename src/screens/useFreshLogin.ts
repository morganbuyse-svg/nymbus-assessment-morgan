import { useCallback, useEffect, useReducer, useRef } from "react";
import * as defaultApi from "../api/client";
import type { LinkLauncher } from "../plaid/launcher";
import { checkStatus, freshLogin, initialFreshLogin } from "../setup/freshLogin";
export type FreshLoginApi = Pick<typeof defaultApi, "importCheck" | "updateLinkToken">;
interface Options {
  /** True while the dashboard shows with a Bank source. */
  enabled: boolean;
  launcher: LinkLauncher;
  /** Quiet reload of the purchases (`usePurchases().refresh`). */
  refresh: () => Promise<void>;
  api?: FreshLoginApi;
}
/**
 * Checks once, in the background, whether the bank needs a login, and runs the
 * "Log in with Plaid" update window. Never calls `exchange`: update mode keeps the same connection.
 */
export function useFreshLogin({ enabled, launcher, refresh, api = defaultApi }: Options) {
  const [state, dispatch] = useReducer(freshLogin, initialFreshLogin);
  const alive = useRef(true);
  const busy = useRef(false);
  const latest = useRef({ refresh, api, launcher });
  latest.current = { refresh, api, launcher };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const check = useCallback(async () => {
    const r = await latest.current.api.importCheck();
    if (!alive.current) return;
    const status = r.ok ? checkStatus(r.data) : "unknown";
    dispatch({ type: "checked", status });
    if (r.ok && r.data.status === "ready") await latest.current.refresh();
  }, []);
  useEffect(() => {
    if (enabled) void check();
  }, [enabled, check]);
  const login = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    dispatch({ type: "login-start" });
    try {
      const token = await latest.current.api.updateLinkToken();
      if (!alive.current) return;
      if (!token.ok) return void dispatch({ type: "login-failed" });
      const result = await latest.current.launcher.open(token.data.linkToken);
      if (!alive.current) return;
      if (result.kind === "success") {
        dispatch({ type: "login-success" });
        await check();
      } else {
        dispatch({ type: result.kind === "exit" ? "login-closed" : "login-failed" });
      }
    } finally {
      busy.current = false;
    }
  }, [check]);
  return { card: state.card, login };
}
