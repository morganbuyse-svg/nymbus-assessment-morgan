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

type Op = "config" | "sample" | "check" | "purchases";
const opArb: fc.Arbitrary<Op> = fc.constantFrom<Op>("config", "sample", "check", "purchases");

function run(agent: ReturnType<typeof request.agent>, op: Op): request.Test {
  switch (op) {
    case "config":
      return agent.get("/api/config");
    case "sample":
      return json(agent.post("/api/source/sample").send({}));
    case "check":
      return json(agent.post("/api/import/check").send({}));
    case "purchases":
      return agent.get("/api/purchases");
  }
}

function build(fake: FakePlaid) {
  return createApp(pickSource({}), () => {}, undefined, { config: bankConfig, plaid: fake });
}

describe("sample path", () => {
  // Feature: getting-started, Property 20: The sample path never touches Plaid
  // **Validates: Requirements 9.3, 9.4**
  it("Property 20: sample-path calls make zero Plaid calls when no connection exists", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { minLength: 1, maxLength: 8 }), async (ops) => {
        const fake = new FakePlaid();
        const agent = request.agent(build(fake));
        for (const op of ops) await run(agent, op);
        expect(fake.totalCalls).toBe(0);
      }),
      { numRuns: 100 },
    );
  }, 30_000);

  // Feature: getting-started, Property 20: The sample path never touches Plaid
  // **Validates: Requirements 9.3, 9.4**
  it("Property 20: choosing sample with a connection removes the Item first, then serves only sample data", async () => {
    const baseline = await (async () => {
      const agent = request.agent(build(new FakePlaid()));
      await json(agent.post("/api/source/sample").send({})).expect(200);
      return (await agent.get("/api/purchases").expect(200)).body;
    })();

    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { maxLength: 6 }), async (ops) => {
        const fake = new FakePlaid();
        const agent = request.agent(build(fake));
        await json(agent.post("/api/plaid/link-token").send({})).expect(200);
        await json(agent.post("/api/plaid/exchange").send({ publicToken: "pub-1" })).expect(200);
        expect(fake.connectedTokens).toHaveLength(1);
        const before = fake.totalCalls;

        await json(agent.post("/api/source/sample").send({})).expect(200);
        expect(fake.count("removeItem")).toBe(1);
        expect(fake.connectedTokens).toEqual([]);
        const afterChoice = fake.totalCalls;
        expect(afterChoice).toBe(before + 1);

        for (const op of ops) await run(agent, op);
        // Only the one removal; nothing else after it.
        expect(fake.totalCalls).toBe(afterChoice);
        expect(fake.count("removeItem")).toBe(1);

        const res = await agent.get("/api/purchases").expect(200);
        expect(res.body).toEqual(baseline);
      }),
      { numRuns: 100 },
    );
  }, 30_000);
});
