/**
 * The browser's only way to talk to our server. Every call has a 15-second
 * timeout, checks the shape of the answer, and returns one of:
 *   { ok: true, data }
 *   { ok: false, kind: "reason", reason }   a known code from REASON_CODES
 *   { ok: false, kind: "no-source" }        the server has no Source for this visitor (409)
 *   { ok: false, kind: "unreachable" }      network failure, timeout, non-JSON, wrong shape,
 *                                           or a failure with no known reason
 * Text sent by the server is never kept or returned, so no screen can show it.
 */
import type { Purchase } from "../../shared/purchase";

export const API_TIMEOUT_MS = 15_000;

/** The fixed reason codes the server may send. */
export const REASON_CODES = [
  "no-source",
  "not-configured",
  "link-token-failed",
  "exchange-failed",
  "remove-failed",
  "rate-limited",
  "bad-request",
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];
/** Reasons that reach a caller as `kind: "reason"`. `no-source` has its own kind. */
export type FailureReason = Exclude<ReasonCode, "no-source">;

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: "reason"; reason: FailureReason }
  | { ok: false; kind: "no-source" }
  | { ok: false; kind: "unreachable" };

type Failure = Exclude<ApiResult<never>, { ok: true }>;

const unreachable: Failure = { ok: false, kind: "unreachable" };

/**
 * The browser maps `rate-limited` and `bad-request` to the server-not-answering
 * screen (`server-down`). Every other reason code follows the design's error table.
 */
export function failureKind(failure: Failure): "reason" | "unreachable" | "no-source" {
  if (failure.kind === "reason" && (failure.reason === "rate-limited" || failure.reason === "bad-request")) {
    return "unreachable";
  }
  return failure.kind;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function knownReason(body: unknown): ReasonCode | null {
  if (!isObject(body)) return null;
  const reason = body.reason;
  return typeof reason === "string" && (REASON_CODES as readonly string[]).includes(reason)
    ? (reason as ReasonCode)
    : null;
}

/** The browser's local date as YYYY-MM-DD. */
export function localDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
/** Today for the dashboard: the server's `today` when it sent one, otherwise the browser's local date (Dashboard R11.8). */
export function resolveToday(today: string | null | undefined): string {
  return typeof today === "string" && today !== "" ? today : localDate();
}

async function request<T>(
  method: "GET" | "POST",
  path: string,
  body: unknown,
  parse: (json: unknown) => T | null,
  signal?: AbortSignal,
  sendDate = false,
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onOuterAbort);
  }
  try {
    const init: RequestInit = { method, signal: controller.signal };
    if (method === "POST") {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(body ?? {});
    }
    if (sendDate) init.headers = { ...init.headers, "X-Client-Date": localDate() };
    const res = await fetch(path, init);
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return unreachable;
    }
    if (res.ok) {
      const data = parse(json);
      return data === null ? unreachable : { ok: true, data };
    }
    const reason = knownReason(json);
    if (reason === "no-source") {
      return res.status === 409 ? { ok: false, kind: "no-source" } : unreachable;
    }
    return reason ? { ok: false, kind: "reason", reason } : unreachable;
  } catch {
    return unreachable;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onOuterAbort);
  }
}

const parseOk = (json: unknown): true | null => (isObject(json) && json.ok === true ? true : null);

function isPurchase(value: unknown): value is Purchase {
  if (!isObject(value)) return false;
  const p = value;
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
  if (!isObject(body)) return null;
  const list = body.purchases;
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

export type ImportCheck =
  | { status: "waiting" }
  | { status: "failed" }
  | { status: "needs-login" }
  | { status: "ready"; lastWeekCount: number };

function parseImportCheck(json: unknown): ImportCheck | null {
  if (!isObject(json)) return null;
  if (json.status === "waiting") return { status: "waiting" };
  if (json.status === "failed") return { status: "failed" };
  if (json.status === "needs-login") return { status: "needs-login" };
  if (json.status === "ready" && typeof json.lastWeekCount === "number" && Number.isInteger(json.lastWeekCount) && json.lastWeekCount >= 0) {
    return { status: "ready", lastWeekCount: json.lastWeekCount };
  }
  return null;
}

export const getConfig = (signal?: AbortSignal) =>
  request("GET", "/api/config", undefined, (j) => (isObject(j) && typeof j.bankAvailable === "boolean" ? { bankAvailable: j.bankAvailable } : null), signal);

export const chooseSample = (signal?: AbortSignal) => request("POST", "/api/source/sample", {}, parseOk, signal);

export const linkToken = (signal?: AbortSignal) =>
  request(
    "POST",
    "/api/plaid/link-token",
    {},
    (j) => (isObject(j) && typeof j.linkToken === "string" && j.linkToken !== "" ? { linkToken: (j.linkToken) } : null),
    signal,
  );

/** A link token for Plaid's update window, made from this visitor's own connection. Sends nothing that names a token. */
export const updateLinkToken = (signal?: AbortSignal) =>
  request(
    "POST",
    "/api/plaid/update-link-token",
    {},
    (j) => (isObject(j) && typeof j.linkToken === "string" && j.linkToken !== "" ? { linkToken: j.linkToken } : null),
    signal,
  );
export const exchange = (publicToken: string, signal?: AbortSignal) =>
  request("POST", "/api/plaid/exchange", { publicToken }, parseOk, signal);

export const importCheck = (signal?: AbortSignal) => request("POST", "/api/import/check", {}, parseImportCheck, signal, true);

export const getPurchases = (signal?: AbortSignal) =>
  request(
    "GET",
    "/api/purchases",
    undefined,
    (j) => {
      const purchases = parsePurchases(j);
      if (!purchases) return null;
      const today = (j as Record<string, unknown>).today;
      return { purchases, today: typeof today === "string" ? today : null };
    },
    signal,
    true,
  );

export const startOver = (signal?: AbortSignal) => request("POST", "/api/start-over", {}, parseOk, signal);
