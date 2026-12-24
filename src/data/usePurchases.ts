import { useCallback, useEffect, useState } from "react";
import type { Purchase } from "../../shared/purchase";

export type LoadStatus = "loading" | "ready" | "failed";

export interface PurchasesState {
  status: LoadStatus;
  purchases: Purchase[];
  retry: () => void;
}

export const LOAD_TIMEOUT_MS = 10_000;

function isPurchase(value: unknown): value is Purchase {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    p.id !== "" &&
    typeof p.store === "string" &&
    typeof p.amount === "number" &&
    Number.isFinite(p.amount) &&
    typeof p.date === "string" &&
    typeof p.category === "string" &&
    typeof p.isRefund === "boolean" &&
    typeof p.needsCategory === "boolean" &&
    typeof p.pending === "boolean" &&
    typeof p.account === "string"
  );
}

/** Returns the purchases (approved fields only, extras ignored) or null if the shape is wrong. */
export function parsePurchases(body: unknown): Purchase[] | null {
  if (typeof body !== "object" || body === null) return null;
  const list = (body as Record<string, unknown>).purchases;
  if (!Array.isArray(list) || !list.every(isPurchase)) return null;
  return list.map((p) => ({
    id: p.id,
    store: p.store,
    amount: p.amount,
    date: p.date,
    category: p.category,
    isRefund: p.isRefund,
    needsCategory: p.needsCategory,
    pending: p.pending,
    account: p.account,
  }));
}

/**
 * Loads purchases from /api/purchases. Aborts after 10 seconds.
 * Never touches saved ratings or reviews.
 */
export function usePurchases(): PurchasesState {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
    let current = true;
    (async () => {
      try {
        const res = await fetch("/api/purchases", { signal: controller.signal });
        if (!res.ok) throw new Error("unexpected status");
        const parsed = parsePurchases(await res.json());
        if (!parsed) throw new Error("unexpected response shape");
        if (!current) return;
        setPurchases(parsed);
        setStatus("ready");
      } catch {
        if (!current) return;
        setPurchases([]);
        setStatus("failed");
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      current = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  return { status, purchases, retry };
}
