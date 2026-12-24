// @vitest-environment node
import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { FakePlaid } from "../tests/support/fakePlaid";
import { PlaidError } from "./plaid/api";
import { createSessionStore, IDLE_MS, isAlreadyGone } from "./session";
import type { Config } from "./config";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");

function build(fake: FakePlaid, store = createSessionStore(fake)) {
  const app = createApp(pickSource({}), () => {}, undefined, { config: bankConfig, plaid: fake, store });
  return { app, store };
}

async function connected(fake: FakePlaid, store = createSessionStore(fake)) {
  const { app } = build(fake, store);
  const agent = request.agent(app);
  await json(agent.post("/api/plaid/link-token").send({})).expect(200);
  await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
  return agent;
}

describe("isAlreadyGone", () => {
  it("accepts ITEM_NOT_FOUND and INVALID_ACCESS_TOKEN only", () => {
    expect(isAlreadyGone(new PlaidError("ITEM_ERROR", "ITEM_NOT_FOUND"))).toBe(true);
    expect(isAlreadyGone(new PlaidError("INVALID_INPUT", "INVALID_ACCESS_TOKEN"))).toBe(true);
    expect(isAlreadyGone(new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"))).toBe(false);
    expect(isAlreadyGone(new Error("x"))).toBe(false);
  });
});

describe("POST /api/start-over", () => {
  it("answers ok with no session", async () => {
    const res = await json(request(build(new FakePlaid()).app).post("/api/start-over").send({})).expect(200);
    expect(res.body).toEqual({ ok: true });
  });

  it("removes the Item, deletes the session and clears the cookie", async () => {
    const fake = new FakePlaid();
    const store = createSessionStore(fake);
    const agent = await connected(fake, store);
    const res = await json(agent.post("/api/start-over").send({})).expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(fake.connectedTokens).toEqual([]);
    expect(res.headers["set-cookie"]![0]).toMatch(/^wi_sid=;/);
    // The old cookie no longer finds a session.
    await agent.get("/api/purchases").expect(409);
  });

  it("treats an already-gone Item (invalid access token) as removed", async () => {
    const fake = FakePlaid.itemGone();
    const agent = await connected(fake);
    await json(agent.post("/api/start-over").send({})).expect(200);
  });

  it("keeps the session and tokens on failure, then succeeds on retry", async () => {
    const fake = new FakePlaid();
    const agent = await connected(fake);
    fake.fail("removeItem", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), 1);
    const res = await json(agent.post("/api/start-over").send({})).expect(502);
    expect(res.body).toEqual({ reason: "remove-failed" });
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(fake.connectedTokens).toHaveLength(1);
    await json(agent.post("/api/start-over").send({})).expect(200);
    expect(fake.connectedTokens).toEqual([]);
  });

  it("also removes Items waiting on the retry list", async () => {
    const fake = new FakePlaid();
    const store = createSessionStore(fake);
    const agent = await connected(fake, store);
    // A second exchange replaces the first Item; its removal fails and waits on the retry list.
    fake.fail("removeItem", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), 1);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-2" })).expect(200);
    expect(fake.connectedTokens).toHaveLength(2);
    await json(agent.post("/api/start-over").send({})).expect(200);
    expect(fake.connectedTokens).toEqual([]);
  });
});

describe("replace and idle sweep use the same already-gone check", () => {
  it("replace does not keep a gone Item on the retry list", async () => {
    const fake = FakePlaid.itemGone();
    const store = createSessionStore(fake);
    const agent = await connected(fake, store);
    // The new exchange succeeds although the old Item answers INVALID_ACCESS_TOKEN.
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-2" })).expect(200);
    const res = await json(agent.post("/api/start-over").send({})).expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(fake.count("removeItem")).toBe(2); // one on replace, one on start over for the new Item
  });

  it("sweep deletes an idle session whose Item is gone, and keeps one whose removal fails", async () => {
    let clock = Date.now();
    const fake = FakePlaid.itemGone();
    const store = createSessionStore(fake, () => clock);
    await connected(fake, store);
    clock += IDLE_MS + 60_000;
    await store.sweep(clock);
    // Gone Item counts as removed, so a second sweep has nothing left to do and the call count stays.
    const calls = fake.count("removeItem");
    expect(calls).toBe(1);
    await store.sweep(clock);
    expect(fake.count("removeItem")).toBe(calls);

    const failing = new FakePlaid();
    const store2 = createSessionStore(failing, () => clock);
    await connected(failing, store2);
    clock += IDLE_MS + 60_000;
    failing.fail("removeItem", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), 1);
    await store2.sweep(clock);
    expect(failing.connectedTokens).toHaveLength(1);
    await store2.sweep(clock);
    expect(failing.connectedTokens).toEqual([]);
  });
});
