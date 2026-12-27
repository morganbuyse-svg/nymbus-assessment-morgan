// @vitest-environment node
// Property 6: a late sync or exchange affects no live state.
// Validates: Requirements 2.9, 2.10, 3.5
import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { createSessionStore } from "./session";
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

/** Only the first sync and the first exchange wait for the gate. Later calls run straight through. */
class GatedPlaid extends FakePlaid {
  readonly syncGate = deferred();
  readonly syncStarted = deferred();
  readonly exchangeGate = deferred();
  readonly exchangeStarted = deferred();
  private gateSync = false;
  private gateExchange = false;
  holdNextSync() {
    this.gateSync = true;
  }
  holdNextExchange() {
    this.gateExchange = true;
  }
  override async syncPage(accessToken: string, cursor: string | null): Promise<SyncPage> {
    const page = await super.syncPage(accessToken, cursor);
    if (this.gateSync) {
      this.gateSync = false;
      this.syncStarted.release();
      await this.syncGate.promise;
    }
    return page;
  }
  override async exchangePublicToken(publicToken: string): Promise<{ accessToken: string }> {
    const result = await super.exchangePublicToken(publicToken);
    if (this.gateExchange) {
      this.gateExchange = false;
      this.exchangeStarted.release();
      await this.exchangeGate.promise;
    }
    return result;
  }
}

function setup() {
  const plaid = new GatedPlaid();
  const store = createSessionStore(plaid);
  const app = createApp(pickSource({}), quiet, undefined, { config: bankConfig, plaid, store });
  return { plaid, agent: request.agent(app) };
}

type Agent = ReturnType<typeof setup>["agent"];
const connect = async (agent: Agent, token: string) => {
  await json(agent.post("/api/plaid/link-token").send({})).expect(200);
  await json(agent.post("/api/plaid/exchange").send({ publicToken: token })).expect(200);
};

describe("Property 6: a late sync changes nothing live", () => {
  const changes = ["switch to sample", "reconnect", "start over"] as const;

  it.each(changes)("after %s, the old sync's rows and cursor are dropped", async (change) => {
    const { plaid, agent } = setup();
    await connect(agent, "pub-1");
    plaid.holdNextSync();
    const check = json(agent.post("/api/import/check").send({})).then((r) => r);
    await plaid.syncStarted.promise;

    if (change === "switch to sample") await json(agent.post("/api/source/sample").send({})).expect(200);
    if (change === "reconnect") await connect(agent, "pub-2");
    if (change === "start over") await json(agent.post("/api/start-over").send({})).expect(200);

    const connectedBefore = [...plaid.connectedTokens];
    plaid.syncGate.release();
    const late = await check;

    expect(late.body).toEqual({ status: "failed" }); // the stale result is refused
    expect(plaid.connectedTokens).toEqual(connectedBefore); // the late result touches no connection

    if (change !== "start over") {
      const res = await agent.get("/api/purchases").expect(200);
      const bankRows = (res.body.purchases as { id: string }[]).filter((p) => p.id.startsWith("p_"));
      expect(bankRows).toEqual([]);
    }
    if (change === "reconnect") expect(plaid.connectedTokens).toHaveLength(1); // only the new Item stays
    if (change !== "reconnect") expect(plaid.connectedTokens).toEqual([]);
  });
});

describe("Property 6: a late exchange changes nothing live", () => {
  it("after start over, the new Item is removed and no connection is made", async () => {
    const { plaid, agent } = setup();
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    plaid.holdNextExchange();
    const exchange = json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).then((r) => r);
    await plaid.exchangeStarted.promise;
    await json(agent.post("/api/start-over").send({})).expect(200);
    plaid.exchangeGate.release();
    const res = await exchange;

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ reason: "session-ended" });
    expect(plaid.connectedTokens).toEqual([]);
    const removals = plaid.calls.filter((c) => c.method === "removeItem");
    expect(removals).toHaveLength(1);
  });

  it("after start over, a late exchange leaves a later fresh session untouched", async () => {
    const { plaid, agent } = setup();
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    plaid.holdNextExchange();
    const exchange = json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).then((r) => r);
    await plaid.exchangeStarted.promise;
    await json(agent.post("/api/start-over").send({})).expect(200);
    await json(agent.post("/api/source/sample").send({})).expect(200); // a new live session
    plaid.exchangeGate.release();
    await exchange;

    const res = await agent.get("/api/purchases").expect(200);
    const bankRows = (res.body.purchases as { id: string }[]).filter((p) => p.id.startsWith("p_"));
    expect(bankRows).toEqual([]);
    expect(res.body.purchases.length).toBeGreaterThan(0);
    expect(plaid.connectedTokens).toEqual([]);
  });
});
