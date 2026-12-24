// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "./app";
import { pickSource } from "./sources";

const APPROVED = ["account", "amount", "category", "date", "id", "isRefund", "needsCategory", "pending", "store"];

let dist: string;
beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), "worth-it-dist-"));
  writeFileSync(join(dist, "index.html"), '<!doctype html><div id="root">screens</div>');
});
afterAll(() => rmSync(dist, { recursive: true, force: true }));

describe("server integration", () => {
  it("serves purchases from sample data with an empty environment, approved fields only", async () => {
    const app = createApp(pickSource({}), () => {}, dist);
    const agent = request.agent(app);
    await agent.post("/api/source/sample").set("Content-Type", "application/json").send({}).expect(200);
    const res = await agent.get("/api/purchases").expect(200);
    const { purchases } = res.body as { purchases: Record<string, unknown>[] };
    expect(purchases.length).toBeGreaterThan(0);
    for (const p of purchases) {
      expect(Object.keys(p).sort()).toEqual(APPROVED);
      expect(p.account).toMatch(/^••\d{2}$/);
    }
  });

  it("serves the screens at / and falls back to them for app paths", async () => {
    const app = createApp(pickSource({}), () => {}, dist);
    const root = await request(app).get("/").expect(200);
    expect(root.text).toContain('id="root"');
    const deep = await request(app).get("/spending").expect(200);
    expect(deep.text).toContain('id="root"');
    await request(app).get("/api/nope").expect(404);
  });

  it("fails safely on an unknown DATA_SOURCE", () => {
    let message = "";
    try {
      pickSource({ DATA_SOURCE: "plaid-prod", PLAID_SECRET: "not-a-real-value" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("not supported");
    expect(message).not.toContain("not-a-real-value");
    expect(() => pickSource({ DATA_SOURCE: "sample" })).not.toThrow();
    expect(() => pickSource({ DATA_SOURCE: "  " })).not.toThrow();
  });

  it("logs paths, statuses and counts, with no store names", async () => {
    const lines: string[] = [];
    const app = createApp(pickSource({}), (l) => lines.push(l), dist);
    const agent = request.agent(app);
    await agent.post("/api/source/sample").set("Content-Type", "application/json").send({}).expect(200);
    const res = await agent.get("/api/purchases?q=Starbucks").expect(200);
    await new Promise((r) => setTimeout(r, 20));
    expect(lines.some((l) => /GET \/api\/purchases 200 purchases=\d+ dropped=\d+/.test(l))).toBe(true);
    const log = lines.join("\n");
    expect(log).not.toContain("Starbucks");
    for (const p of res.body.purchases as { store: string }[]) {
      expect(log).not.toContain(p.store);
    }
  });
});
