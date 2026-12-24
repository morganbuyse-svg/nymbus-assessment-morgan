import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { createLedger, type Ledger } from "./ledger";
import { PlaidError, type PlaidApi } from "./plaid/api";

export const COOKIE_NAME = "wi_sid";
export const IDLE_MS = 24 * 60 * 60 * 1000;
const MINUTE = 60_000;

export type Session = {
  id: string;
  userRef: string;
  source: "sample" | "bank" | null;
  connection: { accessToken: string; cursor: string | null } | null;
  retryRemoval: string[]; // access tokens of Items still to remove
  exchanged: Map<string, "ok">; // SHA-256 of each public token already exchanged
  ledger: Ledger;
  lastSeen: number;
};

export interface SessionStore {
  get(id: string): Session | undefined;
  create(): Session;
  delete(id: string): void;
  sweep(now: number): Promise<void>; // idle for 24 h: remove Items at Plaid, then delete
}

export function hashPublicToken(publicToken: string): string {
  return createHash("sha256").update(publicToken).digest("hex");
}

/** True when Plaid says the Item is already gone or the access token is no longer valid. Either counts as removed. */
export function isAlreadyGone(error: unknown): boolean {
  return error instanceof PlaidError && (error.code === "ITEM_NOT_FOUND" || error.code === "INVALID_ACCESS_TOKEN");
}

/**
 * Removes every Item a session holds (connection first, then the retry list).
 * An Item Plaid no longer knows counts as removed. Tokens that fail stay on the retry list.
 * Returns true when nothing is left to remove.
 */
export async function removeAllItems(session: Session, plaid: PlaidApi | null): Promise<boolean> {
  const tokens = [...(session.connection ? [session.connection.accessToken] : []), ...session.retryRemoval];
  if (tokens.length === 0) return true;
  if (!plaid) return false;
  const failed: string[] = [];
  for (const token of tokens) {
    try {
      await plaid.removeItem(token);
    } catch (e) {
      if (!isAlreadyGone(e)) failed.push(token);
    }
  }
  session.connection = null;
  session.retryRemoval = failed;
  return failed.length === 0;
}

export function createSessionStore(plaid: PlaidApi | null, now: () => number = Date.now): SessionStore {
  const sessions = new Map<string, Session>();
  return {
    get: (id) => sessions.get(id),
    create() {
      const id = randomBytes(32).toString("base64url");
      const session: Session = {
        id,
        userRef: `u_${randomUUID()}`,
        source: null,
        connection: null,
        retryRemoval: [],
        exchanged: new Map(),
        ledger: createLedger(),
        lastSeen: now(),
      };
      sessions.set(id, session);
      return session;
    },
    delete: (id) => void sessions.delete(id),
    async sweep(at) {
      for (const session of [...sessions.values()]) {
        if (at - session.lastSeen < IDLE_MS) continue;
        // Items go first. If removal fails the session stays so the next sweep retries.
        if (await removeAllItems(session, plaid)) sessions.delete(session.id);
      }
    },
  };
}

/* ---------- cookie ---------- */

/** The only place a session id is read: the request's Cookie header. */
export function readSessionId(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (typeof header !== "string") return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === COOKIE_NAME) return part.slice(i + 1).trim();
  }
  return undefined;
}

export function setSessionCookie(req: Request, res: Response, id: string): void {
  res.cookie(COOKIE_NAME, id, { httpOnly: true, sameSite: "lax", path: "/", secure: req.secure });
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "lax", path: "/", secure: req.secure });
}

/* ---------- rate limiter ---------- */

export interface Limiter {
  /** True when the call is allowed (and counted). */
  take(key: string): boolean;
}

export function createLimiter(limit: number, now: () => number = Date.now, windowMs = MINUTE): Limiter {
  const hits = new Map<string, number[]>();
  return {
    take(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((h) => t - h < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      return true;
    },
  };
}

export type Limiters = { linkToken: (Limiter); check: Limiter; newSession: Limiter };

export function createLimiters(now: () => number = Date.now): Limiters {
  return {
    linkToken: (createLimiter(10, now)), // per session
    check: createLimiter(60, now), // import checks and purchase fetches, per session
    newSession: createLimiter(20, now), // per address
  };
}

/* ---------- middleware ---------- */

declare module "express-serve-static-core" {
  interface Request {
    session?: Session;
  }
}

/** Attaches the session found by the cookie, refreshing its idle clock. Never reads body, query or other headers. */
export function sessionMiddleware(store: SessionStore, now: () => number = Date.now) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const id = readSessionId(req);
    const session = id ? store.get(id) : undefined;
    if (session) {
      session.lastSeen = now();
      req.session = session;
    }
    next();
  };
}

/** Returns the request's session, creating it and its cookie if needed. Null when the address is over its new-session limit. */
export function ensureSession(
  req: Request,
  res: Response,
  store: SessionStore,
  limiters: Limiters,
): Session | null {
  if (req.session) return req.session;
  if (!limiters.newSession.take(req.ip ?? "unknown")) return null;
  const session = store.create();
  setSessionCookie(req, res, session.id);
  req.session = session;
  return session;
}

/** Rate limit for a route, counted per session (or per address when there is no session yet). */
export function rateLimit(limiter: Limiter) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.session?.id ?? `ip:${req.ip ?? "unknown"}`;
    if (limiter.take(key)) return next();
    res.status(429).json({ reason: "rate-limited" });
  };
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** State-changing routes need a JSON content type and an Origin (if sent) that matches the host. */
export function requireJsonAndSameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.headers.origin;
  if (origin !== undefined) {
    let host: string | null = null;
    try {
      host = new URL(origin).host;
    } catch {
      host = null;
    }
    if (host === null || host !== req.headers.host) {
      res.status(403).json({ reason: "bad-origin" });
      return;
    }
  }
  const type = (req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
  if (type !== "application/json") {
    res.status(415).json({ reason: "bad-content-type" });
    return;
  }
  next();
}

/* ---------- typed logger ---------- */

export type LogEntry = {
  route: string;
  status: number;
  count?: number;
  plaidErrorType?: string;
  plaidErrorCode?: string;
};

/** The only way the routes log. The type accepts nothing else, and the output copies only these five fields. */
export function logEntry(entry: LogEntry, write: (line: string) => void = console.log): void {
  const parts = [`route=${entry.route}`, `status=${entry.status}`];
  if (typeof entry.count === "number") parts.push(`count=${entry.count}`);
  if (entry.plaidErrorType) parts.push(`plaidErrorType=${entry.plaidErrorType}`);
  if (entry.plaidErrorCode) parts.push(`plaidErrorCode=${entry.plaidErrorCode}`);
  write(parts.join(" "));
}
