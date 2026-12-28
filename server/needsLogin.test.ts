// @vitest-environment node
import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { FakePlaid } from "../tests/support/fakePlaid";
import type { Config } from "./config";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");

function build(fake: FakePlaid, config: Config = bankConfig) {
  const lines: string[] = [];
  const app = createApp(pickSource({}), (l) => lines.push(l), undefined, { config, plaid: fake });
  return { app, lines };
}
async function connected(fake: FakePlaid) {
  const built = build(fake);
  const agent = request.agent(built.app);
  await json(agent.post("/api/plaid/link-token").send({})).expect(200);
  await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
  return { agent, ...built };
}

describe("a bank that needs a login", () => {
  it("answers needs-login with no Plaid text, then clears it after a good check", async () => {
    const fake = FakePlaid.success();
    const { agent, lines } = await connected(fake);
    await json(agent.post("/api/import/check").send({})).expect(200);
    fake.requireLogin();
    const bad = await json(agent.post("/api/import/check").send({}));
    expect(bad.body).toEqual({ status: "needs-login" });
    expect(JSON.stringify(bad.body)).not.toMatch(/ITEM|LOGIN_REQUIRED|PLAID/i);
    expect(lines.join("\n")).toContain("plaidErrorCode=ITEM_LOGIN_REQUIRED");
    fake.fixLogin();
    const good = await json(agent.post("/api/import/check").send({}));
    expect(good.body.status).toBe("ready");
  });

  it("other sync failures still answer failed", async () => {
    const fake = FakePlaid.success();
    const { agent } = await connected(fake);
    fake.fail("syncPage");
    const res = await json(agent.post("/api/import/check").send({}));
    expect(res.body).toEqual({ status: "failed" });
  });

  it("the first import answers a status the screens turn into 3.3", async () => {
    const { agent } = await connected(FakePlaid.loginRequired());
    const res = await json(agent.post("/api/import/check").send({}));
    expect(res.body).toEqual({ status: "needs-login" });
  });
});

describe("POST /api/plaid/update-link-token", () => {
  it("asks for update mode with the session's own access token, and ignores a body", async () => {
    const fake = FakePlaid.success();
    const { agent } = await connected(fake);
    const own = fake.connectedTokens[0];
    const res = await json(agent.post("/api/plaid/update-link-token").send({ accessToken: "someone-else", access_token: "x" })).expect(200);
    expect(res.body.linkToken).toMatch(/^fake-link-token/);
    expect(fake.updateTokens).toHaveLength(1);
    expect(fake.updateTokens[0].accessToken).toBe(own);
    const call = fake.calls.filter((c) => c.method === "createLinkToken").at(-1)!;
    expect(call.args[1]).toEqual({ accessToken: own });
  });

  it("answers 409 no-source without a session, a bank source or a connection", async () => {
    const fake = FakePlaid.success();
    const none = await json(request(build(fake).app).post("/api/plaid/update-link-token").send({})).expect(409);
    expect(none.body).toEqual({ reason: "no-source" });
    const agent = request.agent(build(fake).app);
    await json(agent.post("/api/plaid/link-token").send({})).expect(200);
    await json(agent.post("/api/plaid/update-link-token").send({})).expect(409);
    await json(agent.post("/api/source/sample").send({})).expect(200);
    await json(agent.post("/api/plaid/update-link-token").send({})).expect(409);
    expect(fake.updateTokens).toHaveLength(0);
  });

  it("answers 404 not-configured when no bank is offered", async () => {
    const off: Config = { port: 0, dataSource: "sample", bankAvailable: false };
    const res = await json(request(build(FakePlaid.success(), off).app).post("/api/plaid/update-link-token").send({})).expect(404);
    expect(res.body).toEqual({ reason: "not-configured" });
  });

  it("answers 502 link-token-failed with no Plaid text", async () => {
    const fake = FakePlaid.success();
    const { agent } = await connected(fake);
    fake.fail("createLinkToken");
    const res = await json(agent.post("/api/plaid/update-link-token").send({})).expect(502);
    expect(res.body).toEqual({ reason: "link-token-failed" });
  });
});

describe("no way to cause the needs-login state", () => {
  it("the API has no route beyond the known list", async () => {
    const { app } = build(FakePlaid.success());
    const routes: string[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const layer of (app as any).router?.stack ?? (app as any)._router.stack) {
      const r = layer.route;
      if (r && String(r.path).startsWith("/api/")) routes.push(`${Object.keys(r.methods).join(",").toUpperCase()} ${r.path}`);
    }
    expect(routes.sort()).toEqual(
      [
        "GET /api/health",
        "GET /api/purchases",
        "POST /api/import/check",
        "GET /api/config",
        "POST /api/source/sample",
        "POST /api/plaid/link-token",
        "POST /api/plaid/update-link-token",
        "POST /api/plaid/exchange",
        "POST /api/start-over",
      ].sort(),
    );
  });
});
