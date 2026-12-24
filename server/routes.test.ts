// @vitest-environment node
import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { FakePlaid } from "../tests/support/fakePlaid";
import { PlaidError } from "./plaid/api";
import type { Config } from "./config";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
function build(fake: FakePlaid | null, config: Config = bankConfig) {
  const lines: string[] = [];
  const app = createApp(pickSource({}), (l) => lines.push(l), undefined, { config, plaid: fake });
  return { app, lines };
}
const json = (r: request.Test) => r.set("Content-Type", "application/json");
// Like the real flow: the link-token call comes first and creates the session.
async function withSession(fake: FakePlaid) {
  const agent = request.agent(build(fake).app);
  await json(agent.post("/api/plaid/link-token").send({})).expect(200);
  return agent;
}

describe("config and sample source", () => {
  it("answers only bankAvailable", async () => {
    const off = await request(build(null, { port: 0, dataSource: "sample", bankAvailable: false }).app).get("/api/config").expect(200);
    expect(off.body).toEqual({ bankAvailable: false });
    const on = await request(build(new FakePlaid()).app).get("/api/config").expect(200);
    expect(on.body).toEqual({ bankAvailable: true });
  });

  it("sample choice creates a cookie and never calls Plaid", async () => {
    const fake = new FakePlaid();
    const res = await json(request(build(fake).app).post("/api/source/sample").send({})).expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers["set-cookie"]![0]).toMatch(/^wi_sid=.+HttpOnly/);
    expect(fake.totalCalls).toBe(0);
  });

  it("sample choice removes an existing Item first", async () => {
    const fake = new FakePlaid();
    const agent = await withSession(fake);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    expect(fake.count("removeItem")).toBe(1);
    expect(fake.connectedTokens).toEqual([]);
  });
});

describe("link token", () => {
  it("returns a link token", async () => {
    const res = await json(request(build(new FakePlaid()).app).post("/api/plaid/link-token").send({})).expect(200);
    expect(res.body.linkToken).toMatch(/^fake-link-token/);
  });
  it("answers not-configured (404) when no bank is offered", async () => {
    const res = await json(request(build(null, { port: 0, dataSource: "sample", bankAvailable: false }).app).post("/api/plaid/link-token").send({})).expect(404);
    expect(res.body).toEqual({ reason: "not-configured" });
  });
  it("answers a fixed reason (502) and logs only type and code when Plaid fails", async () => {
    const fake = new FakePlaid().fail("createLinkToken", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"));
    const { app, lines } = build(fake);
    const res = await json(request(app).post("/api/plaid/link-token").send({})).expect(502);
    expect(res.body).toEqual({ reason: "link-token-failed" });
    expect(lines.some((l) => l.includes("plaidErrorType=API_ERROR plaidErrorCode=INTERNAL_SERVER_ERROR"))).toBe(true);
  });
});

describe("exchange", () => {
  it("exchanges a token once; a repeat answers ok with no new connection", async () => {
    const fake = new FakePlaid();
    const agent = await withSession(fake);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200, { ok: true });
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200, { ok: true });
    expect(fake.count("exchangePublicToken")).toBe(1);
    expect(fake.connectedTokens).toHaveLength(1);
  });

  it("a second token replaces the first connection and removes its Item", async () => {
    const fake = new FakePlaid();
    const agent = await withSession(fake);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    const first = fake.connectedTokens[0];
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-2" })).expect(200);
    expect(fake.connectedTokens).toHaveLength(1);
    expect(fake.connectedTokens[0]).not.toBe(first);
  });

  it("a failed removal of the old Item is not reported", async () => {
    const fake = new FakePlaid();
    const agent = await withSession(fake);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    fake.fail("removeItem");
    const res = await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-2" })).expect(200);
    expect(res.body).toEqual({ ok: true });
  });

  it("failure answers exchange-failed (502) with no Plaid detail", async () => {
    const fake = new FakePlaid().fail("exchangePublicToken", new PlaidError("INVALID_INPUT", "INVALID_PUBLIC_TOKEN"));
    const res = await json((await withSession(fake)).post("/api/plaid/exchange").send({ publicToken: "pub-secret" })).expect(502);
    expect(res.body).toEqual({ reason: "exchange-failed" });
    expect(JSON.stringify(res.body) + JSON.stringify(res.headers)).not.toContain("pub-secret");
  });

  it("rejects a missing public token and bad JSON with bad-request", async () => {
    const agent = await withSession(new FakePlaid());
    await json(agent.post("/api/plaid/exchange").send({})).expect(400, { reason: "bad-request" });
    await agent.post("/api/plaid/exchange").set("Content-Type", "application/json").send("{oops").expect(400, { reason: "bad-request" });
  });

});
describe("import check and purchases", () => {
  const sampleOnly: Config = { port: 0, dataSource: "sample", bankAvailable: false };
  it("answers 409 no-source without a session or a choice", async () => {
    const { app } = build(new FakePlaid());
    await request(app).get("/api/purchases").expect(409, { reason: "no-source" });
    await json(request(app).post("/api/import/check").send({})).expect(409, { reason: "no-source" });
  });
  it("sample: ready at once, purchases with the file's today, no Plaid calls", async () => {
    const fake = new FakePlaid();
    const agent = request.agent(build(fake, sampleOnly).app);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    const check = await json(agent.post("/api/import/check").send({})).expect(200);
    expect(check.body.status).toBe("ready");
    expect(typeof check.body.lastWeekCount).toBe("number");
    const res = await agent.get("/api/purchases").expect(200);
    expect(res.body.today).toBe("2026-12-24");
    expect(res.body.purchases.length).toBeGreaterThan(0);
    expect(fake.totalCalls).toBe(0);
  });
  it("bank: waiting, then ready with the last week count, then purchases", async () => {
    const fake = FakePlaid.notReady(1);
    const agent = await withSession(fake);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    await json(agent.post("/api/import/check").send({})).expect(200, { status: "waiting" });
    await json(agent.post("/api/import/check").send({})).expect(200, { status: "ready", lastWeekCount: 2 });
    const res = await agent.get("/api/purchases").expect(200);
    expect(res.body.purchases).toHaveLength(2);
    expect(res.body.today).toBe(new Date().toISOString().slice(0, 10));
    for (const p of res.body.purchases) expect(p.id).toMatch(/^p_/);
  });
  it("bank: a failed sync answers failed (200) with no detail and nothing applied", async () => {
    const fake = FakePlaid.failsPartway(new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"));
    const { app, lines } = build(fake);
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    await json(agent.post("/api/import/check").send({})).expect(200, { status: "failed" });
    expect(lines.some((l) => l.includes("plaidErrorCode=INTERNAL_SERVER_ERROR"))).toBe(true);
    const retry = await json(agent.post("/api/import/check").send({})).expect(200);
    expect(retry.body.status).toBe("ready");
    const res = await agent.get("/api/purchases").expect(200);
    expect(res.body.purchases).toHaveLength(2);
  });
  it("a retry does not duplicate purchases", async () => {
    const agent = await withSession(new FakePlaid());
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    await json(agent.post("/api/import/check").send({})).expect(200);
    await json(agent.post("/api/import/check").send({})).expect(200);
    expect((await agent.get("/api/purchases").expect(200)).body.purchases).toHaveLength(2);
  });
  it("sessions never share purchases", async () => {
    const fake = new FakePlaid();
    const a = await withSession(fake);
    await json(a.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
    await json(a.post("/api/import/check").send({})).expect(200);
    const b = request.agent(build(fake).app);
    await b.get("/api/purchases").expect(409, { reason: "no-source" });
  });
  it("limits purchases and checks to 60 a minute per session", async () => {
    const agent = request.agent(build(new FakePlaid(), sampleOnly).app);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    for (let i = 0; i < 60; i++) await agent.get("/api/purchases").expect(200);
    await agent.get("/api/purchases").expect(429, { reason: "rate-limited" });
    await json(agent.post("/api/import/check").send({})).expect(429, { reason: "rate-limited" });
  });
});
