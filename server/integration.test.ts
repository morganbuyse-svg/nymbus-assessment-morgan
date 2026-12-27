// @vitest-environment node
// Cookie, origin, rate limit, idle expiry and no-environment checks through the real app.
import { describe, it, expect, afterEach, vi } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { readConfig, type Config } from "./config";
import { createLimiters, createSessionStore, IDLE_MS } from "./session";
import { FakePlaid } from "../tests/support/fakePlaid";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");
const quiet = () => {};

function cookieOf(res: request.Response): string {
  const header = res.headers["set-cookie"] as unknown as string[] | undefined;
  expect(header).toBeDefined();
  return header![0]!;
}

afterEach(() => vi.useRealTimers());

describe("session cookie (Requirements 16.1, 16.6)", () => {
  const make = () => createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });

  it("is wi_sid, 32 random bytes in base64url, HttpOnly, SameSite=Lax, Path=/", async () => {
    const res = await json(request(make()).post("/api/source/sample").send({})).expect(200);
    const cookie = cookieOf(res);
    const match = /^wi_sid=([A-Za-z0-9_-]+);/.exec(cookie);
    expect(match).not.toBeNull();
    expect(Buffer.from(match![1]!, "base64url")).toHaveLength(32);
    expect(match![1]).toHaveLength(43);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
  });

  it("is Secure only when the request arrived over HTTPS (X-Forwarded-Proto, with TRUST_PROXY set)", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: { ...bankConfig, trustProxy: 1 }, plaid: new FakePlaid() });
    const plain = await json(request(app).post("/api/source/sample").send({})).expect(200);
    expect(cookieOf(plain)).not.toMatch(/;\s*Secure/i);
    const https = await json(request(app).post("/api/source/sample").set("X-Forwarded-Proto", "https").send({})).expect(200);
    expect(cookieOf(https)).toMatch(/;\s*Secure/i);
  });

  it("gives each new visitor a different id", async () => {
    const app = make();
    const a = cookieOf(await json(request(app).post("/api/source/sample").send({})).expect(200)).split(";")[0];
    const b = cookieOf(await json(request(app).post("/api/source/sample").send({})).expect(200)).split(";")[0];
    expect(a).not.toBe(b);
  });
});

describe("cross-origin and content-type rejection (Requirements 16.7, 16.8)", () => {
  const make = () => createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });

  it("rejects a state-changing call from another origin and creates no session", async () => {
    const res = await json(
      request(make()).post("/api/source/sample").set("Host", "app.example").set("Origin", "https://evil.example").send({}),
    ).expect(403);
    expect(res.body).toEqual({ reason: "bad-origin" });
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("accepts an Origin that matches the host", async () => {
    await json(request(make()).post("/api/source/sample").set("Host", "app.example").set("Origin", "https://app.example").send({})).expect(200);
  });

  it("rejects an unparseable Origin and a non-JSON content type", async () => {
    const app = make();
    await json(request(app).post("/api/source/sample").set("Origin", "not a url").send({})).expect(403);
    await request(app).post("/api/source/sample").set("Content-Type", "text/plain").send("x").expect(415, { reason: "bad-content-type" });
  });

  it("does not apply the origin rule to reads", async () => {
    await request(make()).get("/api/config").set("Origin", "https://evil.example").expect(200);
  });
});

describe("rate limits (Requirements 15.10, 16.4)", () => {
  it("limits link tokens to 10 a minute per session", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });
    const agent = request.agent(app);
    for (let i = 0; i < 10; i++) await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/link-token").send({})).expect(429, { reason: "rate-limited" });
  });

  it("limits new sessions to 20 a minute per address, without breaking existing sessions", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });
    const existing = request.agent(app);
    await json(existing.post("/api/source/sample").send({})).expect(200);
    for (let i = 1; i < 20; i++) await json(request(app).post("/api/source/sample").send({})).expect(200);
    const over = await json(request(app).post("/api/source/sample").send({})).expect(429);
    expect(over.body).toEqual({ reason: "rate-limited" });
    expect(over.headers["set-cookie"]).toBeUndefined();
    await json(existing.post("/api/source/sample").send({})).expect(200);
  });

  it("counts per session: one session's limit does not block another", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });
    const a = request.agent(app);
    const b = request.agent(app);
    await json(a.post("/api/source/sample").send({})).expect(200);
    await json(b.post("/api/source/sample").send({})).expect(200);
    for (let i = 0; i < 60; i++) await a.get("/api/purchases").expect(200);
    await a.get("/api/purchases").expect(429);
    await b.get("/api/purchases").expect(200);
  });

  it("frees the limit once the minute has passed (fake clock)", async () => {
    let t = 1_000_000;
    const limiters = createLimiters(() => t);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid(), limiters });
    const agent = request.agent(app);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    for (let i = 0; i < 60; i++) await agent.get("/api/purchases").expect(200);
    await agent.get("/api/purchases").expect(429);
    t += 60_001;
    await agent.get("/api/purchases").expect(200);
  });
});

describe("idle expiry (Requirement 16.6)", () => {
  it("drops a session idle for 24 hours, and keeps one that was used in between", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00:00Z") });
    const plaid = new FakePlaid();
    const store = createSessionStore(plaid, Date.now);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const idle = request.agent(app);
    const busy = request.agent(app);
    await json(idle.post("/api/source/sample").send({})).expect(200);
    await json(busy.post("/api/source/sample").send({})).expect(200);

    vi.setSystemTime(Date.now() + IDLE_MS - 1000);
    await busy.get("/api/purchases").expect(200); // refreshes its idle clock
    vi.setSystemTime(Date.now() + 2000);
    await store.sweep(Date.now());

    await idle.get("/api/purchases").expect(409, { reason: "no-source" });
    await busy.get("/api/purchases").expect(200);
  });

  it("removes the visitor's bank connection at Plaid when the session expires", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00:00Z") });
    const plaid = new FakePlaid();
    const store = createSessionStore(plaid, Date.now);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    expect(plaid.connectedTokens).toHaveLength(1);
    vi.setSystemTime(Date.now() + IDLE_MS + 1000);
    await store.sweep(Date.now());
    expect(plaid.connectedTokens).toEqual([]);
    await agent.get("/api/purchases").expect(409, { reason: "no-source" });
  });
});

describe("/api/config (Requirement 20.4)", () => {
  it("answers exactly { bankAvailable } and leaks nothing else, with or without a session", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });
    const res = await request(app).get("/api/config").expect(200);
    expect(Object.keys(res.body)).toEqual(["bankAvailable"]);
    expect(typeof res.body.bankAvailable).toBe("boolean");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});

describe("fresh server with no environment (Requirements 9.2, 20.6)", () => {
  it("offers no bank, and serves sample purchases after choosing sample", async () => {
    const config = readConfig({});
    const app = createApp(pickSource({}), quiet, undefined, { config });
    await request(app).get("/api/config").expect(200, { bankAvailable: false });
    const agent = request.agent(app);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    const res = await agent.get("/api/purchases").expect(200);
    expect(res.body.purchases.length).toBeGreaterThan(0);
    expect(typeof res.body.today).toBe("string");
    await json(agent.post("/api/plaid/link-token").send({})).expect(404, { reason: "not-configured" });
  });

  it("serves nothing before a source is chosen", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: readConfig({}) });
    await request(app).get("/api/purchases").expect(409, { reason: "no-source" });
  });
});
