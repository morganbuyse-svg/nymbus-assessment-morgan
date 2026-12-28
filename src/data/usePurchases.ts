import { useCallback, useEffect, useRef, useState } from "react";
import type { Purchase } from "../../shared/purchase";

import { API_TIMEOUT_MS, chooseSample, getPurchases, parsePurchases, resolveToday } from "../api/client";
import { resolveNoSource } from "../setup/noSource";
import { loadSetup, saveSetup } from "../setup/record";
export { parsePurchases };
/** "no-source": the server has no Source for this visitor. The setup logic takes over; this is not a load failure. */
export type LoadStatus = "loading" | "ready" | "failed" | "no-source";

export interface PurchasesState {
  status: LoadStatus;
  purchases: Purchase[];
  /** "YYYY-MM-DD" from the server, or the browser's local date when it sent none. */
  today: string;
  retry: () => void;
  /** Loads again without changing `status`. Replaces purchases on success, changes nothing on failure. */
  refresh: () => Promise<void>;
}

export const LOAD_TIMEOUT_MS = API_TIMEOUT_MS;

/**
 * Loads purchases through the API client (15-second timeout, shape checked).
 * `no-source` goes to the setup logic: a Sample record sets the Source again and
 * retries once, silently. Otherwise the record is reset to screen 07 and the
 * status is "no-source". Never touches saved ratings or reviews.
 */
export function usePurchases(enabled = true): PurchasesState {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [today, setToday] = useState<string>(() => resolveToday(null));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    setStatus("loading");
    const controller = new AbortController();
    let current = true;
    (async () => {
      let result = await getPurchases(controller.signal);
      if (result.ok === false && result.kind === "no-source") {
        const outcome = resolveNoSource(loadSetup());
        if (outcome.action === "resume-sample") {
          const set = await chooseSample(controller.signal);
          if (set.ok) result = await getPurchases(controller.signal);
        } else {
          saveSetup(outcome.record);
        }
      }
      if (!current) return;
      if (result.ok) {
        setPurchases(result.data.purchases);
        setToday(resolveToday(result.data.today));
        setStatus("ready");
      } else {
        setPurchases([]);
        setStatus(result.kind === "no-source" ? "no-source" : "failed");
      }
    })();
    return () => {
      current = false;
      controller.abort();
    };
  }, [attempt, enabled]);
  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const refresh = useCallback(async () => {
    const result = await getPurchases();
    if (alive.current && result.ok) {
      setPurchases(result.data.purchases);
      setToday(resolveToday(result.data.today));
    }
  }, []);
  return { status, purchases, today, retry, refresh };
}
