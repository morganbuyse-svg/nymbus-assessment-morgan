// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { COOKIE_NAME } from "./session";
import { FakePlaid } from "../tests/support/fakePlaid";
import { PlaidError } from "./plaid/api";
import type { Config } from "./config";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
const json = (r: request.Test) => r.set("Content-Type", "application/json");
const boom = () => new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR");

type Scenario = {
  hasSession: boolean;
  /** One entry per exchange. True means the removal of the previous Item fails, so it joins the retry list. */
  exchanges: boolean[];
  /** For each live Item, whether Plaid already dropped it before start over. */
  gone: boolean[];
  /** How many removals fail during the first start over. */
  failures: number;
  /** Whether the person picks sample data when no connection is held. */
  pickSample: boolean;
};

const scenarioArb: fc.Arbitrary<Scenario> = fc.record({
  hasSession: fc.boolean(),
  exchanges: fc.array(fc.boolean(), { maxLength: 4 }),
  gone: fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }),
  failures: fc.integer({ min: 0, max: 5 }),
  pickSample: fc.boolean(),
});

describe("Feature: getting-started, Property 16: Start over is complete or retryable", () => {
  /** **Validates: Requirements 14.4, 14.5, 14.6, 14.8** */
  it("either removes every Item and ends the session, or keeps what is left so a retry finishes", async () => {
    await fc.assert(
      fc.asyncProperty(scenarioArb, async (s) => {
        const fake = new FakePlaid();
        const app = createApp(pickSource({}), () => {}, undefined, { config: bankConfig, plaid: fake });
        const agent = request.agent(app);

        if (!s.hasSession) {
          // No session: start over succeeds and calls nothing at Plaid.
          await json(agent.post("/api/start-over").send({})).expect(200, { ok: true });
          expect(fake.count("removeItem")).toBe(0);
          return;
        }

        await json(agent.post("/api/plaid/link-token").send({})).expect(200);
        let held = false;
        for (let i = 0; i < s.exchanges.length; i++) {
          if (held && s.exchanges[i]) fake.fail("removeItem", boom(), 1);
          await json(agent.post("/api/plaid/exchange").send({ publicToken: `pub-${i}` })).expect(200);
          fake.heal("removeItem");
          held = true;
        }
        if (!held && s.pickSample) await json(agent.post("/api/source/sample").send({})).expect(200);

        // Some Items vanish at Plaid before start over.
        const live = fake.connectedTokens;
        live.forEach((token, i) => {
          if (s.gone[i % s.gone.length]) void fake.removeItem(token);
        });
        const total = live.length; // every token the session still holds is attempted once
        fake.reset();
        if (s.failures > 0) fake.fail("removeItem", boom(), s.failures);

        const res = await json(agent.post("/api/start-over").send({}));
        const attempted = fake.count("removeItem");
        expect(attempted).toBe(total);
        const failed = Math.min(s.failures, total);

        if (failed === 0) {
          expect(res.status).toBe(200);
          expect(res.body).toEqual({ ok: true });
          // Every Item removed at Plaid, gone ones counted as removed.
          expect(fake.connectedTokens).toEqual([]);
          // The cookie is cleared.
          const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
          const cleared = cookies.find((c) => c.startsWith(`${COOKIE_NAME}=`));
          expect(cleared).toBeDefined();
          expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
          // The purchases are no longer served.
          const after = await agent.get("/api/purchases");
          expect(after.status).not.toBe(200);
          expect(after.body.purchases).toBeUndefined();
          // A second start over, with no session, still succeeds without calling Plaid.
          fake.reset();
          await json(agent.post("/api/start-over").send({})).expect(200, { ok: true });
          expect(fake.count("removeItem")).toBe(0);
        } else {
          expect(res.status).toBe(502);
          expect(res.body).toEqual({ reason: "remove-failed" });
          // The session survives: no cookie clearing.
          const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
          expect(cookies.some((c) => c.startsWith(`${COOKIE_NAME}=`) && /Expires=Thu, 01 Jan 1970/.test(c))).toBe(false);
          // Only the tokens whose removal failed are left at Plaid (gone ones are not).
          expect(fake.connectedTokens.length).toBeLessThanOrEqual(failed);
          // Retry: only the unremoved tokens are tried, and it finishes.
          fake.heal("removeItem");
          fake.reset();
          const retry = await json(agent.post("/api/start-over").send({}));
          expect(retry.status).toBe(200);
          expect(fake.count("removeItem")).toBe(failed);
          expect(fake.connectedTokens).toEqual([]);
          const after = await agent.get("/api/purchases");
          expect(after.status).not.toBe(200);
        }
      }),
      { numRuns: 100 },
    );
  }, 60_000);
});
