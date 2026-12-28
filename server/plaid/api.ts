/**
 * The one place the server talks to Plaid. Plaid Sandbox only, plain fetch, no SDK.
 * Endpoints and fields checked against Plaid's docs:
 *   /link/token/create, /item/public_token/exchange, /transactions/sync, /item/remove.
 */

const BASE_URL = "https://sandbox.plaid.com";
const TIMEOUT_MS = 15_000;
const SYNC_PAGE_SIZE = 500; // Plaid's allowed range for /transactions/sync `count` is 1 to 500

/** The fields we read from a Plaid transaction. Everything else Plaid sends is ignored by the adapter. */
export type PlaidTxn = {
  transaction_id: string;
  pending_transaction_id?: string | null;
  account_id: string;
  amount: number;
  date: string;
  name?: string | null;
  merchant_name?: string | null;
  pending: boolean;
  personal_finance_category?: {
    primary?: string | null;
    detailed?: string | null;
    confidence_level?: string | null;
  } | null;
};

export type SyncPage = {
  added: PlaidTxn[];
  modified: PlaidTxn[];
  removed: { transaction_id: string }[];
  accounts: { account_id: string; mask: string | null }[];
  nextCursor: string;
  hasMore: boolean;
  status: "NOT_READY" | "INITIAL_UPDATE_COMPLETE" | "HISTORICAL_UPDATE_COMPLETE" | "UNKNOWN";
};

export interface PlaidApi {
  createLinkToken(userRef: string, update?: { accessToken: string }): Promise<{ linkToken: string }>;
  exchangePublicToken(publicToken: string): Promise<{ accessToken: string }>;
  syncPage(accessToken: string, cursor: string | null): Promise<SyncPage>;
  removeItem(accessToken: string): Promise<void>;
}

/** Keeps only Plaid's error type and code. Never the message, request id, body or anything sent. */
export class PlaidError extends Error {
  readonly type: string;
  readonly code: string;
  constructor(type: string, code: string) {
    super(`Plaid error ${type} ${code}`);
    this.name = "PlaidError";
    this.type = type;
    this.code = code;
  }
}

const SAFE_VALUE = /^[A-Z0-9_]{1,80}$/;
function safe(value: unknown): string {
  return typeof value === "string" && SAFE_VALUE.test(value) ? value : "UNKNOWN";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function str(body: unknown, key: string): string {
  const value = isRecord(body) ? body[key] : undefined;
  if (typeof value !== "string") throw new PlaidError("API_ERROR", "BAD_RESPONSE");
  return value;
}

function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function toStatus(value: unknown): SyncPage["status"] {
  return value === "NOT_READY" || value === "INITIAL_UPDATE_COMPLETE" || value === "HISTORICAL_UPDATE_COMPLETE"
    ? value
    : "UNKNOWN"; // includes TRANSACTIONS_UPDATE_STATUS_UNKNOWN and a missing field
}

export function realPlaidApi(clientId: string, secret: string, fetchFn: typeof fetch = fetch): PlaidApi {
  async function post(path: string, body: Record<string, unknown>): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${BASE_URL}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "PLAID-CLIENT-ID": clientId,
          "PLAID-SECRET": (secret),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      // Drop the original error: it could carry request details.
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new PlaidError("CLIENT_ERROR", timedOut ? "TIMEOUT" : "NETWORK");
    }

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      parsed = undefined;
    }

    if (!response.ok) {
      throw new PlaidError(
        safe(isRecord(parsed) ? parsed.error_type : undefined),
        safe(isRecord(parsed) ? parsed.error_code : undefined),
      );
    }
    return parsed;
  }

  return {
    async createLinkToken(userRef, update) {
      // No redirect_uri and no webhook: OAuth banks aren't supported and nothing calls back.
      // Update mode sends the access token and no products. days_requested is never sent.
      const request: Record<string, unknown> = {
        client_name: "Worth It",
        country_codes: ["US"],
        language: "en",
        user: { client_user_id: userRef },
      };
      if (update) request.access_token = update.accessToken;
      else request.products = ["transactions"];
      const body = await post("/link/token/create", request);
      return { linkToken: str(body, "link_token") };
    },

    async exchangePublicToken(publicToken) {
      const body = await post("/item/public_token/exchange", { public_token: (publicToken) });
      return { accessToken: str(body, "access_token") };
    },

    async syncPage(accessToken, cursor) {
      const request: Record<string, unknown> = { access_token: (accessToken), count: SYNC_PAGE_SIZE };
      if (cursor) request.cursor = cursor;
      const body = await post("/transactions/sync", request);
      if (!isRecord(body)) throw new PlaidError("API_ERROR", "BAD_RESPONSE");
      return {
        added: list<PlaidTxn>(body.added),
        modified: list<PlaidTxn>(body.modified),
        removed: list<{ transaction_id: string }>(body.removed).map((r) => ({ transaction_id: r.transaction_id })),
        accounts: list<{ account_id: string; mask?: string | null }>(body.accounts).map((a) => ({
          account_id: a.account_id,
          mask: typeof a.mask === "string" ? a.mask : null,
        })),
        nextCursor: typeof body.next_cursor === "string" ? body.next_cursor : "",
        hasMore: body.has_more === true,
        status: toStatus(body.transactions_update_status),
      };
    },

    async removeItem(accessToken) {
      await post("/item/remove", { access_token: (accessToken) });
    },
  };
}
