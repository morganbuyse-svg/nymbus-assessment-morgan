// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import type { DataSource } from "./sources";
/** B10 exploration: a US evening is already tomorrow in UTC. Fails on current code. */
const source: DataSource = { list: async () => [] };
afterEach(() => vi.useRealTimers());
describe("B10: today follows the visitor's local date", () => {
  it("uses the client date on a US evening (9 pm Dec 24 in New York)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-25T02:00:00Z") });
    const agent = request.agent(createApp(source, () => {}));
    await agent.post("/api/source/sample").set("Content-Type", "application/json").send({}).expect(200);
    const res = await agent.get("/api/purchases").set("X-Client-Date", "2026-12-24").expect(200);
    expect(res.body.today).toBe("2026-12-24");
  });
});
