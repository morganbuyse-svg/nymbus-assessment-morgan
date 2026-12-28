import express, { type Express } from "express";
import { chooseToday } from "./today";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { maskPurchase, type Purchase } from "./mask";
import type { DataSource } from "./sources/sample";
import { readConfig, type Config } from "./config";
import { createLedger } from "./ledger";
import { syncAll } from "./plaid/sync";
import { lastWeekCount } from "../src/setup/lastWeek";
import { PlaidError, realPlaidApi, type PlaidApi } from "./plaid/api";
import {
  createLimiters,
  createSessionStore,
  ensureSession,
  clearSessionCookie,
  hashPublicToken,
  isAlreadyGone,
  logEntry,
  rateLimit,
  removeAllItems,
  requireJsonAndSameOrigin,
  sessionMiddleware,
  type Limiters,
  type Session,
  type SessionStore,
} from "./session";

const defaultDistDir = resolve(dirname(fileURLToPath(import.meta.url)), "../dist");

type Counts = { purchases: number; dropped: number };

export type AppDeps = {
  config?: Config;
  /** Injected so tests can use a stand-in. Built from the config's keys when omitted. */
  plaid?: PlaidApi | null;
  store?: SessionStore;
  limiters?: Limiters;
};
// Keeps only Plaid's error type and code for the log line.
function noteError(res: express.Response, error: unknown): void {
  if (error instanceof PlaidError) res.locals.plaidError = { type: error.type, code: error.code };
}
type ExchangeOutcome = "ok" | "failed" | "ended";
const MAX_PUBLIC_TOKEN_LENGTH = 512;
// Exchanges in flight, so two requests with the same public token share one call.
const inFlight = new WeakMap<Session, Map<string, Promise<ExchangeOutcome>>>();
/**
 * Builds the app. Logs one line per request: method, path, status and, for purchases,
 * the kept and dropped counts. Never store names, amounts or query strings.
 */
export function createApp(
  source: DataSource,
  log: (line: string) => void = console.log,
  distDir: string = defaultDistDir,
  deps: AppDeps = {},
): Express {
  const config = deps.config ?? readConfig({});
  const plaid: PlaidApi | null =
    deps.plaid !== undefined ? deps.plaid : config.plaid ? realPlaidApi(config.plaid.clientId, config.plaid.secret) : null;
  const bankAvailable = config.bankAvailable && plaid !== null;
  const store = deps.store ?? createSessionStore(plaid);
  const limiters = deps.limiters ?? createLimiters();
  const app = express();
  app.set("trust proxy", config.trustProxy ?? false);
  const hosted = config.hosted === true;

  app.use((req, res, next) => {
    res.on("finish", () => {
      const counts = res.locals.counts as Counts | undefined;
      const plaidErr = res.locals.plaidError as { type: string; code: string } | undefined;
      const extra =
        (counts ? ` purchases=${counts.purchases} dropped=${counts.dropped}` : "") +
        (plaidErr ? ` plaidErrorType=${plaidErr.type} plaidErrorCode=${plaidErr.code}` : "");
      const path = req.originalUrl.split("?")[0];
      log(`${req.method} ${path} ${res.statusCode}${extra}`);
    });
    next();
  });

  app.use("/api", sessionMiddleware(store), requireJsonAndSameOrigin, express.json({ limit: "4kb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // The visitor's purchases, as the gate lets them out, and the date the app counts as today.
  async function loadForSession(session: Session, clientDate?: unknown): Promise<{ purchases: Purchase[]; raw: number; today: string } | null> {
    let today = chooseToday(clientDate, new Date());
    if (session.source === "sample") {
      session.ledger.fillSample(await source.list());
      today = (await source.today?.()) ?? today;
    } else if (session.source !== "bank") return null;
    const rows = session.ledger.list();
    const purchases: Purchase[] = [];
    for (const row of rows) {
      const masked = maskPurchase(row);
      if (masked) purchases.push(masked);
    }
    return { purchases, raw: rows.length, today };
  }
  app.get("/api/purchases", rateLimit(limiters.check), async (req, res) => {
    const session = req.session;
    if (!session || !session.source) return void res.status(409).json({ reason: "no-source" });
    try {
      const loaded = await loadForSession(session, req.get("X-Client-Date"));
      if (!loaded) return void res.status(409).json({ reason: "no-source" });
      res.locals.counts = { purchases: loaded.purchases.length, dropped: loaded.raw - loaded.purchases.length };
      res.json({ purchases: loaded.purchases, today: loaded.today });
    } catch {
      res.status(500).json({ error: "We couldn't load your purchases." });
    }
  });
  app.post("/api/import/check", rateLimit(limiters.check), async (req, res) => {
    const session = req.session;
    if (!session || !session.source) return void res.status(409).json({ reason: "no-source" });
    try {
      if (session.source === "bank") {
        if (!session.connection || !plaid) return void res.status(409).json({ reason: "no-source" });
        const connection = session.connection;
        const ledger = session.ledger;
        try {
          const result = await syncAll(plaid, connection.accessToken, connection.cursor);
          if (!result.ready) {
            if (session.connection === connection) connection.needsLogin = false;
            return void res.json({ status: "waiting" });
          }
          // Only now, with every page read, do the purchases and the new cursor go in together.
          // A reconnect or a switch to sample data meanwhile makes this result stale: drop it.
          if (session.ledger !== ledger || session.connection !== connection) return void res.json({ status: "failed" });
          ledger.apply(result);
          connection.cursor = result.nextCursor;
          connection.needsLogin = false;
        } catch (error) {
          noteError(res, error);
          if (error instanceof PlaidError && error.code === "ITEM_LOGIN_REQUIRED") {
            if (session.connection === connection) connection.needsLogin = true;
            return void res.json({ status: "needs-login" });
          }
          return void res.json({ status: "failed" });
        }
      }
      const loaded = await loadForSession(session, req.get("X-Client-Date"));
      if (!loaded) return void res.status(409).json({ reason: "no-source" });
      res.json({ status: "ready", lastWeekCount: lastWeekCount(loaded.purchases, loaded.today) });
    } catch {
      res.json({ status: "failed" });
    }
  });
  app.get("/api/config", (_req, res) => {
    res.json({ bankAvailable });
  });
  app.post("/api/source/sample", async (req, res) => {
    const session = ensureSession(req, res, store, limiters, hosted);
    if (!session) return;
    // Any existing Item goes first. A failed removal stays on the retry list, unreported.
    await removeAllItems(session, plaid);
    // Purchases from a bank we just disconnected must not stay behind in the sample view.
    session.ledger = createLedger();
    session.source = "sample";
    res.json({ ok: true });
  });
  app.post(
    "/api/plaid/link-token",
    (req, res, next) => {
      if (!bankAvailable || !plaid) return void res.status(404).json({ reason: "not-configured" });
      next();
    },
    (req, res, next) => {
      if (!ensureSession(req, res, store, limiters, hosted)) return;
      next();
    },
    rateLimit(limiters.linkToken),
    async (req, res) => {
      const session = req.session!;
      try {
        const { linkToken } = await plaid!.createLinkToken(session.userRef);
        res.json({ linkToken });
      } catch (error) {
        noteError(res, error);
        res.status(502).json({ reason: "link-token-failed" });
      }
    },
  );
  // Update mode for the visitor's own connection. Reads no body: only the session names the token.
  app.post(
    "/api/plaid/update-link-token",
    (req, res, next) => {
      if (!bankAvailable || !plaid) return void res.status(404).json({ reason: "not-configured" });
      const session = req.session;
      if (!session || session.source !== "bank" || !session.connection) return void res.status(409).json({ reason: "no-source" });
      next();
    },
    rateLimit(limiters.linkToken),
    async (req, res) => {
      const session = req.session!;
      const connection = session.connection;
      if (!connection) return void res.status(409).json({ reason: "no-source" });
      try {
        const { linkToken } = await plaid!.createLinkToken(session.userRef, { accessToken: connection.accessToken });
        res.json({ linkToken });
      } catch (error) {
        noteError(res, error);
        res.status(502).json({ reason: "link-token-failed" });
      }
    },
  );
  app.post("/api/plaid/exchange", async (req, res) => {
    if (!bankAvailable || !plaid) return void res.status(404).json({ reason: "not-configured" });
    const session = req.session;
    const publicToken = (req.body as { publicToken?: unknown } | undefined)?.publicToken;
    if (!session || typeof publicToken !== "string" || publicToken === "" || publicToken.length > MAX_PUBLIC_TOKEN_LENGTH) {
      return void res.status(400).json({ reason: "bad-request" });
    }
    const hash = hashPublicToken(publicToken);
    if (session.exchanged.has(hash)) return void res.json({ ok: true });
    let pending = inFlight.get(session);
    if (!pending) inFlight.set(session, (pending = new Map()));
    let attempt = pending.get(hash);
    if (!attempt) {
      attempt = (async () => {
        try {
          const { accessToken } = await plaid.exchangePublicToken(publicToken);
          if (!store.has(session.id)) {
            // Start over finished while we waited. Nothing holds this token, so remove the Item now.
            try {
              await plaid.removeItem(accessToken);
            } catch (e) {
              noteError(res, e);
            }
            return "ended";
          }
          session.exchanged.set(hash, "ok");
          // Replace the earlier connection. A failed removal waits on the retry list.
          const old = session.connection;
          if (old) {
            try {
              await plaid.removeItem(old.accessToken);
            } catch (e) {
              if (!isAlreadyGone(e)) session.retryRemoval.push(old.accessToken);
            }
          }
          session.connection = { accessToken, cursor: null, needsLogin: false };
          session.source = "bank";
          session.ledger = createLedger();
          return "ok";
        } catch (error) {
          noteError(res, error);
          return "failed";
        } finally {
          pending!.delete(hash);
        }
      })();
      pending.set(hash, attempt);
    }
    const outcome = await attempt;
    if (outcome === "ok") res.json({ ok: true });
    else if (outcome === "ended") res.status(409).json({ reason: "session-ended" });
    else res.status(502).json({ reason: "exchange-failed" });
  });
  app.post("/api/start-over", async (req, res) => {
    const session = req.session;
    if (!session) return void res.json({ ok: true });
    // Every Item goes first. A failure keeps the remaining tokens and the session, so it can be retried.
    if (!(await removeAllItems(session, plaid))) return void res.status(502).json({ reason: "remove-failed" });
    store.delete(session.id);
    inFlight.delete(session);
    clearSessionCookie(req, res, hosted);
    res.json({ ok: true });
  });
  app.use("/api", (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    res.status(400).json({ reason: "bad-request" });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const index = `${distDir}/index.html`;
    if (!existsSync(index)) return next();
    res.sendFile(index);
  });

  return app;
}
