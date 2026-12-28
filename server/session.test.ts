import { describe, expect, it } from "vitest";
import { PlaidError, type PlaidApi } from "./plaid/api";
import { createLimiter, createSessionStore, IDLE_MS, logEntry } from "./session";

function fakePlaid(removeItem: (t: string) => Promise<void>): PlaidApi {
  return {
    removeItem,
    createLinkToken: async () => ({ linkToken: "x" }),
    exchangePublicToken: async () => ({ accessToken: "x" }),
    syncPage: async () => {
      throw new Error("unused");
    },
  };
}

describe("session store", () => {
  it("makes 32-byte base64url ids", () => {
    const s = createSessionStore(null).create()!;
    expect(Buffer.from(s.id, "base64url")).toHaveLength(32);
  });

  it("keeps a session idle under 24 h and removes Items before deleting one idle longer", async () => {
    let t = 1000;
    const removed: string[] = [];
    const store = createSessionStore(fakePlaid(async (tok) => void removed.push(tok)), () => t);
    const s = store.create()!;
    s.connection = { accessToken: "tok", cursor: null, needsLogin: false };
    await store.sweep(t + IDLE_MS - 1);
    expect(store.get(s.id)).toBeDefined();
    await store.sweep(t + IDLE_MS);
    expect(removed).toEqual(["tok"]);
    expect(store.get(s.id)).toBeUndefined();
  });

  it("keeps the session when an Item cannot be removed", async () => {
    const store = createSessionStore(fakePlaid(async () => Promise.reject(new PlaidError("API_ERROR", "INTERNAL"))), () => 0);
    const s = store.create()!;
    s.retryRemoval = ["tok"];
    await store.sweep(IDLE_MS);
    expect(store.get(s.id)?.retryRemoval).toEqual(["tok"]);
  });
});

describe("limiter", () => {
  it("allows the limit per window, then resets", () => {
    let t = 0;
    const l = createLimiter(2, () => t);
    expect([l.take("a"), l.take("a"), l.take("a"), l.take("b")]).toEqual([true, true, false, true]);
    t = 60_000;
    expect(l.take("a")).toBe(true);
  });
});

describe("logger", () => {
  it("writes only the five fields", () => {
    const lines: string[] = [];
    logEntry({ route: "/api/x", status: 502, plaidErrorType: "API_ERROR", plaidErrorCode: "INTERNAL" }, (l) => lines.push(l));
    expect(lines).toEqual(["route=/api/x status=502 plaidErrorType=API_ERROR plaidErrorCode=INTERNAL"]);
  });
});
