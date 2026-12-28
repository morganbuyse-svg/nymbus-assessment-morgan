// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { FakePlaid } from "../tests/support/fakePlaid";
import type { Config } from "./config";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");

type Attack =
  | { kind: "purchases" }
  | { kind: "importCheck" }
  | { kind: "exchange"; token: number }
  | { kind: "sample" }
  | { kind: "linkToken" }
  | { kind: "updateLinkToken" }
  | { kind: "startOver" };
type Where = "body" | "query" | "header";
type Move = { attack: Attack; where: Where[]; field: "sid" | "token" | "item" };

const attackArb: fc.Arbitrary<Attack> = fc.oneof(
  fc.constant<Attack>({ kind: "purchases" }),
  fc.constant<Attack>({ kind: "importCheck" }),
  fc.integer({ min: 0, max: 2 }).map((token): Attack => ({ kind: "exchange", token })),
  fc.constant<Attack>({ kind: "linkToken" }),
  fc.constant<Attack>({ kind: "updateLinkToken" }),
  fc.constant<Attack>({ kind: "sample" }),
  fc.constant<Attack>({ kind: "startOver" }),
);
const moveArb: fc.Arbitrary<Move> = fc.record({
  attack: attackArb,
  where: fc.subarray<Where>(["body", "query", "header"], { minLength: 1 }),
  field: fc.constantFrom("sid" as const, "token" as const, "item" as const),
});

describe("Feature: getting-started, Property 17: Visitors never see each other", () => {
  /** **Validates: Requirements 16.2, 16.3, 16.4, 16.5, 16.10** */
  it("keeps one visitor's purchases, connection and start over away from another", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(moveArb, { minLength: 1, maxLength: 6 }), async (moves) => {
        const fake = new FakePlaid();
        const app = createApp(pickSource({}), () => {}, undefined, { config: bankConfig, plaid: fake });
        const a = request.agent(app);
        const b = request.agent(app);

        // Visitor A connects and imports. Visitor B connects too, but has not imported.
        const linkA = await json(a.post("/api/plaid/link-token").send({})).expect(200);
        const sidA = /wi_sid=([^;]+)/.exec(String(linkA.headers["set-cookie"]))![1];
        await json(a.post("/api/plaid/exchange").send({ publicToken: "pub-a" })).expect(200);
        await json(a.post("/api/import/check").send({})).expect(200);
        const tokenA = fake.connectedTokens[0];
        await json(b.post("/api/plaid/link-token").send({})).expect(200);
        await json(b.post("/api/plaid/exchange").send({ publicToken: "pub-b" })).expect(200);
        const tokenB = fake.connectedTokens.find((t) => t !== tokenA)!;
        expect(sidA).toBeTruthy();

        const aBefore = (await a.get("/api/purchases").expect(200)).body;
        expect(aBefore.purchases.length).toBeGreaterThan(0);
        // B has imported nothing, so it sees nothing of A's.
        expect((await b.get("/api/purchases").expect(200)).body.purchases).toEqual([]);

        // A's bank now needs a fresh login. Only A's own session holds that.
        fake.requireLogin(1);
        expect((await json(a.post("/api/import/check").send({})).expect(200)).body).toEqual({ status: "needs-login" });

        // B sends requests carrying A's session id, access token and Item id.
        const stolen = { sid: sidA, token: (tokenA), item: `item-${tokenA}` };
        for (const { attack, where, field } of moves) {
          const value = stolen[field];
          const carried = { sessionId: value, session: value, wi_sid: value, accessToken: value, itemId: value, item_id: value };
          const apply = (r: request.Test, bodyBase: object = {}) => {
            if (where.includes("query")) r.query(carried);
            if (where.includes("header")) {
              r.set("X-Session-Id", value).set("Authorization", `Bearer ${value}`).set("X-Access-Token", value).set("X-Item-Id", value);
            }
            return where.includes("body") ? json(r).send({ ...bodyBase, ...carried }) : json(r).send(bodyBase);
          };
          let res!: request.Response;
          switch (attack.kind) {
            case "purchases": {
              const r = b.get("/api/purchases");
              if (where.includes("query")) r.query(carried);
              if (where.includes("header")) r.set("X-Session-Id", value).set("Authorization", `Bearer ${value}`);
              res = await r;
              expect(JSON.stringify(res.body)).not.toContain(aBefore.purchases[0].id);
              break;
            }
            case "importCheck":
              res = await apply(b.post("/api/import/check"));
              expect(JSON.stringify(res.body)).not.toContain(aBefore.purchases[0].id);
              break;
            case "exchange":
              res = await apply(b.post("/api/plaid/exchange"), { publicToken: (`pub-x${attack.token}`) });
              break;
            case "linkToken":
              res = await apply(b.post("/api/plaid/link-token"));
              break;
            case "updateLinkToken":
              res = await apply(b.post("/api/plaid/update-link-token"));
              break;
            case "sample":
              res = await apply(b.post("/api/source/sample"));
              break;
            case "startOver":
              res = await apply(b.post("/api/start-over"));
              break;
          }
          // B's update window is never made for A's connection, whatever B names.
          for (const u of fake.updateTokens) expect(u.accessToken).not.toBe(tokenA);
          // Whatever B did, A's connection is untouched.
          expect(fake.connectedTokens).toContain(tokenA);
          expect(JSON.stringify(res.body)).not.toContain(tokenA);
          expect(JSON.stringify(res.body)).not.toContain(sidA);
        }

        // A's own update window is for A's own connection, and its login flag survived B.
        const before = fake.updateTokens.length;
        const mine = await json(a.post("/api/plaid/update-link-token").send({ accessToken: tokenB })).expect(200);
        expect(mine.body.linkToken).toBeTruthy();
        expect(fake.updateTokens).toHaveLength(before + 1);
        expect(fake.updateTokens[before].accessToken).toBe(tokenA);
        fake.requireLogin(1);
        expect((await json(a.post("/api/import/check").send({ accessToken: tokenB })).expect(200)).body).toEqual({ status: "needs-login" });
        fake.fixLogin();
        expect((await json(a.post("/api/import/check").send({})).expect(200)).body.status).toBe("ready");

        // A still sees exactly what it saw, and its session still works.
        const aAfter = (await a.get("/api/purchases").expect(200)).body;
        expect(aAfter.purchases).toEqual(aBefore.purchases);

        // B starting over removes only B's connection. A's stays.
        await json(b.post("/api/start-over").send({ sessionId: sidA, accessToken: (tokenA) })).expect(200);
        expect(fake.connectedTokens).toContain(tokenA);
        expect(fake.connectedTokens).not.toContain(tokenB);
        expect((await a.get("/api/purchases").expect(200)).body.purchases).toEqual(aBefore.purchases);

        // Only A's own start over removes A's connection.
        await json(a.post("/api/start-over").send({})).expect(200);
        expect(fake.connectedTokens).toEqual([]);
      }),
      { numRuns: 100 },
    );
  }, 30_000);
});
