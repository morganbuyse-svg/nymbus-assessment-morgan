// @vitest-environment node
// Exploration tests for B1 (idle sessions). They are expected to FAIL on the unfixed code.
import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import type { Config } from "./config";
import * as sessionModule from "./session";
import { createSessionStore, IDLE_MS, type SessionStore } from "./session";
import { PlaidError } from "./plaid/api";
import { FakePlaid } from "../tests/support/fakePlaid";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");
const quiet = () => {};

type StartSweeper = (store: SessionStore, intervalMs?: number, now?: () => number) => { stop(): void };
const startSweeper = (sessionModule as unknown as { startSweeper?: StartSweeper }).startSweeper;

const removed = (p: FakePlaid) => p.calls.filter((c) => c.method === "removeItem").map((c) => String(c.args[0]));

afterEach(() => vi.useRealTimers());

describe("B1: idle sessions (Requirements 1.1, 1.2, 1.3)", () => {
  it("1.2: a 25-hour-idle session returns no data (no sweep is called)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00:00Z") });
    const plaid = new FakePlaid();
    const store = createSessionStore(plaid, Date.now);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const agent = request.agent(app);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    const res = await agent.get("/api/purchases");
    expect(res.status).toBe(409); // fails today: 200 with data
  });

  it("1.2: store.get treats an expired session as missing", () => {
    const t = 1000;
    let now = t;
    const store = createSessionStore(null, () => now);
    const s = store.create()!;
    now = t + IDLE_MS + 1;
    expect(store.get(s.id)).toBeUndefined(); // fails today: returns the session
  });

  it("1.1: a running server sweeps on a timer and removes the Plaid Item", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T12:00:00Z") });
    const plaid = new FakePlaid();
    const store = createSessionStore(plaid, Date.now);
    const s = store.create()!;
    s.connection = { accessToken: "access-fake-one", cursor: null, needsLogin: false };
    expect(typeof startSweeper).toBe("function"); // fails today: no timer exists
    const sweeper = startSweeper!(store, 60_000, Date.now);
    await vi.advanceTimersByTimeAsync(IDLE_MS + 10 * 60_000);
    sweeper.stop();
    expect(removed(plaid)).toContain("access-fake-one");
  });

  it("1.3: a parked removal is retried by the timer without any new request", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T12:00:00Z") });
    const plaid = new FakePlaid();
    plaid.fail("removeItem", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), 1);
    const store = createSessionStore(plaid, Date.now);
    const s = store.create()!;
    s.connection = { accessToken: "access-fake-two", cursor: null, needsLogin: false };
    expect(typeof startSweeper).toBe("function"); // fails today: no timer exists
    const sweeper = startSweeper!(store, 60_000, Date.now);
    await vi.advanceTimersByTimeAsync(IDLE_MS + 10 * 60_000); // first removal fails and is parked
    await vi.advanceTimersByTimeAsync(10 * 60_000); // a later sweep retries it
    sweeper.stop();
    expect(removed(plaid).filter((t) => t === "access-fake-two").length).toBeGreaterThanOrEqual(2);
    expect(store.get(s.id)).toBeUndefined();
  });
});
