// @vitest-environment node
// Preservation tests for the adversarial-review fixes. They PASS on the current code and
// must keep passing after the fixes (Requirements 3.1 to 3.9, 3.13).
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { maskPurchase } from "./mask";
import { createLedger } from "./ledger";
import { createSessionStore, IDLE_MS } from "./session";
import type { Config } from "./config";
import type { PlaidTxn } from "./plaid/api";
import { FakePlaid, txn } from "../tests/support/fakePlaid";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");
const quiet = () => {};
const HOUR = 60 * 60 * 1000;
const APPROVED_KEYS = ["account", "amount", "category", "date", "id", "isRefund", "needsCategory", "pending", "store"];

afterEach(() => vi.useRealTimers());

describe("3.1: an active session is served and refreshed", () => {
  it("keeps serving data across many idle gaps under 24 hours, because each request refreshes the clock", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00:00Z") });
    const plaid = new FakePlaid();
    const store = createSessionStore(plaid, Date.now);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const agent = request.agent(app);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    for (let i = 0; i < 3; i++) {
      vi.setSystemTime(Date.now() + 23 * HOUR); // 69 hours in total, never 24 idle
      const res = await agent.get("/api/purchases").expect(200);
      expect(res.body.purchases.length).toBeGreaterThan(0);
    }
  });

  it("the store keeps a session idle for just under the limit", () => {
    let now = 5_000;
    const store = createSessionStore(null, () => now);
    const s = store.create()!;
    now += IDLE_MS - 1;
    expect(store.get(s.id)).toBe(s);
  });
});

describe("3.2: start over", () => {
  it("removes the Item, deletes the session and clears the cookie", async () => {
    const plaid = new FakePlaid();
    const store = createSessionStore(plaid);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    const res = await json(agent.post("/api/start-over").send({})).expect(200);
    expect(plaid.connectedTokens).toEqual([]);
    expect(String((res.headers["set-cookie"] as unknown as string[])[0])).toMatch(/wi_sid=;/);
    await agent.get("/api/purchases").expect(409, { reason: "no-source" });
  });

  it("a failed removal keeps the session so it can be retried", async () => {
    const plaid = new FakePlaid();
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    plaid.fail("removeItem");
    await json(agent.post("/api/start-over").send({})).expect(502, { reason: "remove-failed" });
    plaid.heal("removeItem");
    await json(agent.post("/api/start-over").send({})).expect(200);
    expect(plaid.connectedTokens).toEqual([]);
  });
});

describe("3.3 and 3.4: the gate keeps valid purchases and sample rows", () => {
  it("a valid purchase comes out with exactly the approved keys and drops unknown fields", () => {
    const out = maskPurchase({
      id: "p_6f1c1f0e-3f5b-4a0e-9d51-0a1b2c3d4e5f",
      store: "Blue Bottle",
      amount: 6.5,
      date: "2026-12-24",
      category: "coffee",
      status: "posted",
      accountMask: "42",
      plaidId: "txn_PLAID",
      location: { city: "Oakland" },
    });
    expect(out).not.toBeNull();
    expect(Object.keys(out!).sort()).toEqual(APPROVED_KEYS);
    expect(out).toMatchObject({ category: "coffee", account: "••42", pending: false, needsCategory: false });
  });

  it("every row of data/sample-transactions.json passes the gate with its own id", async () => {
    const file = JSON.parse(readFileSync("data/sample-transactions.json", "utf8")) as { purchases: { id: string }[] };
    const rows = await pickSource({}).list();
    expect(rows).toHaveLength(file.purchases.length);
    const masked = rows.map((r) => maskPurchase(r));
    expect(masked.every((m) => m !== null)).toBe(true);
    expect(masked.map((m) => m!.id)).toEqual(file.purchases.map((p) => p.id));
    for (const m of masked) expect(Object.keys(m!).sort()).toEqual(APPROVED_KEYS);
  });

  it("the sample app route serves all of those rows", async () => {
    const file = JSON.parse(readFileSync("data/sample-transactions.json", "utf8")) as { purchases: { id: string }[] };
    const agent = request.agent(createApp(pickSource({}), quiet));
    await json(agent.post("/api/source/sample").send({})).expect(200);
    const res = await agent.get("/api/purchases").expect(200);
    expect((res.body.purchases as { id: string }[]).map((p) => p.id).sort()).toEqual(file.purchases.map((p) => p.id).sort());
  });
});

describe("3.5: a sync for the ledger that started it applies rows and cursor together", () => {
  it("rows from the first check are held, and the stored cursor lets the next check see only what changed", async () => {
    const plaid = FakePlaid.pendingPosts();
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);

    await json(agent.post("/api/import/check").send({})).expect(200);
    const first = (await agent.get("/api/purchases").expect(200)).body.purchases as { id: string; pending: boolean }[];
    expect(first).toHaveLength(2);
    expect(first.filter((p) => p.pending)).toHaveLength(1);
    const syncs = plaid.calls.filter((c) => c.method === "syncPage");
    expect(syncs[0]!.args[1]).toBeNull();

    await json(agent.post("/api/import/check").send({})).expect(200);
    const later = plaid.calls.filter((c) => c.method === "syncPage");
    expect(later[later.length - 1]!.args[1]).not.toBeNull(); // the cursor moved with the rows
    const second = (await agent.get("/api/purchases").expect(200)).body.purchases as { id: string; pending: boolean }[];
    expect(second).toHaveLength(2);
    expect(second.some((p) => p.pending)).toBe(false);
    expect(second.map((p) => p.id).sort()).toEqual(first.map((p) => p.id).sort()); // posted keeps the opaque id
  });
});

describe("3.6: a repeated public token makes one exchange call", () => {
  it("two requests at once with the same token share one call and one connection", async () => {
    const plaid = new FakePlaid();
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    const [a, b] = await Promise.all([
      json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-same" })),
      json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-same" })),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expect(plaid.connectedTokens).toHaveLength(1);
  });
});

describe("3.8 and 3.9: ledger merges", () => {
  const ids = (l: ReturnType<typeof createLedger>) => l.list().map((r) => r.id);
  const t = (id: string, over: Partial<PlaidTxn> = {}) => txn(id, { date: "2026-12-01", ...over });

  it("a pending purchase that posts in the same batch as its removal keeps its opaque id and place", () => {
    const ledger = createLedger();
    ledger.apply({ added: [t("A", { pending: true }), t("Z", { date: "2026-12-01" })] });
    const before = ids(ledger);
    ledger.apply({ added: [t("B", { pending_transaction_id: "A" })], removed: [{ transaction_id: "A" }] });
    expect(ids(ledger)).toEqual(before);
  });

  it("applying a batch twice gives the same result", () => {
    const ledger = createLedger();
    const batch = { added: [t("A", { pending: true }), t("C")], modified: [t("C", { amount: 9 })], removed: [{ transaction_id: "X" }] };
    ledger.apply(batch);
    const once = JSON.stringify(ledger.list());
    ledger.apply(batch);
    expect(JSON.stringify(ledger.list())).toBe(once);
  });
});

describe("3.13: with no browser date, the sample source's own date is used", () => {
  it("returns the sample file's today", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-25T02:00:00Z") });
    const agent = request.agent(createApp(pickSource({}), quiet));
    await json(agent.post("/api/source/sample").send({})).expect(200);
    const res = await agent.get("/api/purchases").expect(200);
    expect(res.body.today).toBe("2026-12-24");
  });
});
