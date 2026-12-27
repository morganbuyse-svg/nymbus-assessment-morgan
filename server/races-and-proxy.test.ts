// @vitest-environment node
// Exploration tests for B3 (sync race), B4 (exchange race) and B5 (proxy, caps, cookie).
// They are expected to FAIL on the unfixed code.
import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { createLimiter, createSessionStore } from "./session";
import type { Config } from "./config";
import type { SyncPage } from "./plaid/api";
import { FakePlaid } from "../tests/support/fakePlaid";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");
const quiet = () => {};

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((res) => (release = res));
  return { promise, release };
}

/** syncPage reads Plaid's answer at once, then waits for the gate before returning it. */
class SlowSyncPlaid extends FakePlaid {
  readonly gate = deferred();
  readonly started = deferred();
  override async syncPage(accessToken: string, cursor: string | null): Promise<SyncPage> {
    const page = await super.syncPage(accessToken, cursor);
    this.started.release();
    await this.gate.promise;
    return page;
  }
}

/** exchangePublicToken hands out the token at once, then waits for the gate. */
class SlowExchangePlaid extends FakePlaid {
  readonly gate = deferred();
  readonly started = deferred();
  override async exchangePublicToken(publicToken: string): Promise<{ accessToken: string }> {
    const result = await super.exchangePublicToken(publicToken);
    this.started.release();
    await this.gate.promise;
    return result;
  }
}

describe("B3: a sync that finishes after the source was switched (Requirement 1.9)", () => {
  it("leaves the new sample ledger without bank rows", async () => {
    const plaid = new SlowSyncPlaid();
    const store = createSessionStore(plaid);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);

    const check = json(agent.post("/api/import/check").send({})).then((r) => r);
    await plaid.started.promise;
    await json(agent.post("/api/source/sample").send({})).expect(200);
    plaid.gate.release();
    await check;

    const res = await agent.get("/api/purchases").expect(200);
    const bankRows = (res.body.purchases as { id: string }[]).filter((p) => p.id.startsWith("p_"));
    expect(bankRows).toEqual([]); // fails today: bank rows land in the sample ledger
    expect(res.body.purchases.length).toBeGreaterThan(0); // and the sample fill is blocked
  });
});

describe("B4: an exchange that finishes after start over (Requirement 1.10)", () => {
  it("removes the new Item at Plaid and reports nothing was connected", async () => {
    const plaid = new SlowExchangePlaid();
    const store = createSessionStore(plaid);
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
    const agent = request.agent(app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);

    const exchange = json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).then((r) => r);
    await plaid.started.promise;
    await json(agent.post("/api/start-over").send({})).expect(200);
    plaid.gate.release();
    const res = await exchange;

    expect(plaid.connectedTokens).toEqual([]); // fails today: the new Item stays connected
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ reason: "session-ended" });
  });
});

describe("B5: proxy trust, caps and the cookie flag (Requirements 1.11, 1.12, 1.13)", () => {
  it("1.11: a forged X-Forwarded-For does not bypass the new-session limit when TRUST_PROXY is unset", async () => {
    const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid: new FakePlaid() });
    let limited = 0;
    for (let i = 0; i < 30; i++) {
      const res = await json(request(app).post("/api/source/sample").set("X-Forwarded-For", `10.0.0.${i}`).send({}));
      if (res.status === 429) limited++;
    }
    expect(limited).toBeGreaterThan(0); // fails today: all 30 succeed, each with a "different" address
  });

  it("1.12: the session store refuses new sessions past a cap", () => {
    const store = createSessionStore(null);
    const ids: string[] = [];
    for (let i = 0; i < 12_000; i++) {
      try {
        const created = store.create();
        if (created) ids.push(created.id);
      } catch {
        /* refusing is allowed */
      }
    }
    const live = ids.filter((id) => store.get(id) !== undefined).length;
    expect(live).toBeLessThanOrEqual(10_000); // fails today: 12000 live
  });

  it("1.12: a limiter refuses new keys past a cap, and evicts expired keys first", () => {
    let t = 0;
    const limiter = createLimiter(5, () => t, 60_000);
    let allowed = 0;
    for (let i = 0; i < 12_000; i++) if (limiter.take(`k${i}`)) allowed++;
    expect(allowed).toBeLessThanOrEqual(10_000); // fails today: all 12000 allowed
    t = 120_000; // every earlier key has expired
    expect(limiter.take("fresh")).toBe(true); // expired keys are evicted to make room
  });

  it("1.13: a hosted copy sets Secure even when the proxy sends no X-Forwarded-Proto", async () => {
    const hosted: Config = { ...bankConfig, hosted: true };
    const app = createApp(pickSource({}), quiet, undefined, { config: hosted, plaid: new FakePlaid() });
    const res = await json(request(app).post("/api/source/sample").send({})).expect(200);
    const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!;
    expect(cookie).toMatch(/;\s*Secure/i); // fails today: no Secure without the forwarded protocol
  });
});
