// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { FakePlaid } from "../tests/support/fakePlaid";
import { PlaidError } from "./plaid/api";
import type { Config } from "./config";

const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };

type Op =
  | { kind: "linkToken" }
  | { kind: "exchange"; token: number }
  | { kind: "armRemovalFailure" }
  | { kind: "armExchangeFailure" };

const exchangeOp: fc.Arbitrary<Op> = fc.integer({ min: 0, max: 3 }).map((token): Op => ({ kind: "exchange", token }));

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.constant<Op>({ kind: "linkToken" }),
  exchangeOp,
  exchangeOp,
  fc.constant<Op>({ kind: "armRemovalFailure" }),
  fc.constant<Op>({ kind: "armExchangeFailure" }),
);

const json = (r: request.Test) => r.set("Content-Type", "application/json");

describe("Feature: getting-started, Property 15: One connection, exchanged once", () => {
  /** **Validates: Requirements 13.1, 13.2, 13.3, 13.8** */
  it("keeps at most one live connection and exchanges each public token once", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { minLength: 1, maxLength: 12 }), async (ops) => {
        const fake = new FakePlaid();
        const app = createApp(pickSource({}), () => {}, undefined, { config: bankConfig, plaid: fake });
        const agent = request.agent(app);
        await json(agent.post("/api/plaid/link-token").send({})).expect(200);

        const exchanged = new Set<number>();
        let hasConnection = false;
        let removalArmed = false;
        let exchangeArmed = false;
        let expectedExchangeCalls = 0;
        let expectedRemoveCalls = 0;
        let failedRemovals = 0;

        for (const op of ops) {
          if (op.kind === "linkToken") {
            await json(agent.post("/api/plaid/link-token").send({})).expect(200);
          } else if (op.kind === "armRemovalFailure") {
            fake.fail("removeItem", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), 1);
            removalArmed = true;
          } else if (op.kind === "armExchangeFailure") {
            fake.fail("exchangePublicToken", new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), 1);
            exchangeArmed = true;
          } else {
            const res = await json(agent.post("/api/plaid/exchange").send({ publicToken: `pub-${op.token}` }));
            if (exchanged.has(op.token)) {
              // A repeated public token gives the same result with no call at Plaid.
              expect(res.status).toBe(200);
              expect(res.body).toEqual({ ok: true });
            } else {
              expectedExchangeCalls += 1;
              if (exchangeArmed) {
                exchangeArmed = false;
                expect(res.status).toBe(502);
                expect(res.body).toEqual({ reason: "exchange-failed" });
              } else {
                expect(res.status).toBe(200);
                // A failing removal is never shown to the person.
                expect(res.body).toEqual({ ok: true });
                exchanged.add(op.token);
                if (hasConnection) {
                  expectedRemoveCalls += 1;
                  if (removalArmed) {
                    removalArmed = false;
                    failedRemovals += 1;
                  }
                }
                hasConnection = true;
              }
            }
          }
          expect(fake.count("exchangePublicToken")).toBe(expectedExchangeCalls);
          expect(fake.count("removeItem")).toBe(expectedRemoveCalls);
          // One live connection, plus any old Item whose removal failed and waits to be retried.
          expect(fake.connectedTokens).toHaveLength((hasConnection ? 1 : 0) + failedRemovals);
        }
      }),
      { numRuns: 100 },
    );
  }, 60_000);
});
