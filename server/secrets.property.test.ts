// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import request from "supertest";
import { createApp } from "./app";
import { pickSource } from "./sources";
import { FakePlaid } from "../tests/support/fakePlaid";
import { PlaidError } from "./plaid/api";
import type { Config } from "./config";
import {
  plantedSecretsArbitrary,
  scanForSecrets,
  captureLogs,
  createFlowRecorder,
  readBuiltBrowserCode,
  type PlantedSecrets,
} from "../tests/support/secretScan";

const REASONS = new Set([
  "link-token-failed",
  "exchange-failed",
  "remove-failed",
  "not-configured",
  "bad-request",
  "no-source",
  "rate-limited",
  "busy",
]);

const json = (r: request.Test) => r.set("Content-Type", "application/json");

// A Plaid error whose message, body and extra fields are stuffed with the planted secrets.
function leakyError(secrets: PlantedSecrets, shape: number, noise: string): PlaidError {
  const all = Object.values(secrets).join(" ");
  const err = new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR");
  Object.defineProperty(err, "message", { value: `${noise} ${all}`, configurable: true });
  Object.assign(err, {
    response: { status: 500, data: { error_message: all, request_id: noise, body: secrets } },
    config: { url: "/x", data: JSON.stringify({ client_id: secrets.clientId, secret: (secrets.secret) }) },
  });
  if (shape % 2 === 1) err.stack = `PlaidError: ${all}\n    at ${noise}`;
  return err;
}

describe("Feature: getting-started, Property 18: Secrets never leave the server", () => {
  /** **Validates: Requirements 15.5, 15.6, 15.7, 15.8** */
  it("answers failing Plaid calls with fixed reason codes and leaks no secret anywhere", async () => {
    const browserCode = readBuiltBrowserCode();
    await fc.assert(
      fc.asyncProperty(
        plantedSecretsArbitrary,
        fc.integer({ min: 0, max: 3 }),
        fc.string({ maxLength: 40 }),
        async (secrets, shape, noise) => {
          const config: Config = {
            port: 0,
            dataSource: "plaid",
            bankAvailable: true,
            plaid: { clientId: secrets.clientId, secret: (secrets.secret) },
          };
          const fake = new FakePlaid();
          const lines: string[] = [];
          const capture = captureLogs();
          const bodies: string[] = [];
          const headers: Array<Record<string, unknown>> = [];
          const cookies: string[] = [];
          const statuses: Array<{ status: number; body: Record<string, unknown> }> = [];
          const note = (res: request.Response) => {
            bodies.push(res.text ?? "");
            headers.push(res.headers);
            const sc = res.headers["set-cookie"] as unknown as string[] | undefined;
            if (sc) cookies.push(...sc);
            statuses.push({ status: res.status, body: res.body as Record<string, unknown> });
            return res;
          };
          try {
            const app = createApp(pickSource({}), (l) => lines.push(l), undefined, { config, plaid: fake });
            const agent = request.agent(app);
            const err = () => leakyError(secrets, shape, noise);

            // Link token fails.
            fake.fail("createLinkToken", err());
            note(await json(agent.post("/api/plaid/link-token").send({})));
            fake.heal("createLinkToken");
            note(await json(agent.post("/api/plaid/link-token").send({})));

            // Exchange fails, with a planted public token in the request.
            fake.fail("exchangePublicToken", err());
            note(await json(agent.post("/api/plaid/exchange").send({ publicToken: (secrets.publicToken) })));
            fake.heal("exchangePublicToken");
            note(await json(agent.post("/api/plaid/exchange").send({ publicToken: (secrets.publicToken) })));

            // Sync fails.
            fake.fail("syncPage", err());
            note(await json(agent.post("/api/import/check").send({})));
            fake.heal("syncPage");
            note(await json(agent.post("/api/import/check").send({})));
            note(await agent.get("/api/purchases"));
            note(await agent.get("/api/config"));

            // Removal fails during start over, then works.
            fake.fail("removeItem", err());
            note(await json(agent.post("/api/start-over").send({})));
            fake.heal("removeItem");
            note(await json(agent.post("/api/start-over").send({})));
          } finally {
            capture.restore();
          }

          // Failed calls answer with fixed reason codes only.
          const failing = statuses.filter((s) => s.status >= 400);
          expect(failing.length).toBeGreaterThanOrEqual(3);
          for (const s of failing) {
            expect(Object.keys(s.body)).toEqual(["reason"]);
            expect(REASONS.has(s.body.reason as string)).toBe(true);
          }
          expect(statuses[0].body).toEqual({ reason: "link-token-failed" });
          expect(statuses.some((s) => s.body.reason === "exchange-failed")).toBe(true);
          expect(statuses.some((s) => s.body.reason === "remove-failed")).toBe(true);
          expect(statuses.some((s) => s.body.status === "failed")).toBe(true);

          const hits = scanForSecrets(
            { bodies, headers, cookies, logs: [...lines, ...capture.lines], browserCode },
            { planted: secrets },
          );
          expect(hits).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  }, 120_000);
});

describe("Feature: connect-with-plaid, secret scan over a needs-login flow", () => {
  /** **Validates: Requirements 2.7, 12.1, 12.5** */
  it("leaks no link, public or access token across connect, needs-login, update and recheck", async () => {
    const browserCode = readBuiltBrowserCode();
    await fc.assert(
      fc.asyncProperty(plantedSecretsArbitrary, fc.integer({ min: 0, max: 3 }), fc.string({ maxLength: 40 }), async (secrets, shape, noise) => {
        const config: Config = {
          port: 0,
          dataSource: "plaid",
          bankAvailable: true,
          plaid: { clientId: secrets.clientId, secret: secrets.secret },
        };
        const fake = new FakePlaid();
        const lines: string[] = [];
        const capture = captureLogs();
        const rec = createFlowRecorder();
        let linkToken = "";
        try {
          const app = createApp(pickSource({}), (l) => lines.push(l), undefined, { config, plaid: fake });
          const agent = request.agent(app);
          const err = () => leakyError(secrets, shape, noise);

          const first = rec.note(await json(agent.post("/api/plaid/link-token").send({})), true);
          linkToken = String(first.body.linkToken);
          rec.note(await json(agent.post("/api/plaid/exchange").send({ publicToken: secrets.publicToken })));
          rec.note(await json(agent.post("/api/import/check").send({})));

          // A leaky Plaid failure, then the bank needs a fresh login.
          fake.fail("syncPage", err(), 1);
          expect(rec.note(await json(agent.post("/api/import/check").send({}))).body).toEqual({ status: "failed" });
          fake.heal("syncPage");
          fake.requireLogin(1);
          expect(rec.note(await json(agent.post("/api/import/check").send({}))).body).toEqual({ status: "needs-login" });

          // Update window: a failing token request, then a good one. A planted public token in the body is ignored.
          fake.fail("createLinkToken", err());
          const failed = rec.note(await json(agent.post("/api/plaid/update-link-token").send({ publicToken: secrets.publicToken, accessToken: secrets.accessToken })));
          expect(failed.status).toBe(502);
          expect(failed.body).toEqual({ reason: "link-token-failed" });
          fake.heal("createLinkToken");
          const update = rec.note(await json(agent.post("/api/plaid/update-link-token").send({})), true);
          expect(update.status).toBe(200);
          expect(fake.updateTokens).toHaveLength(1);
          linkToken = linkToken + " " + String(update.body.linkToken);

          fake.fixLogin();
          expect(rec.note(await json(agent.post("/api/import/check").send({}))).body.status).toBe("ready");
          rec.note(await agent.get("/api/purchases"));
          rec.note(await json(agent.post("/api/start-over").send({})));
        } finally {
          capture.restore();
        }

        // The real values the server made, as well as the planted ones.
        const made = fake.calls.flatMap((c) => c.args.filter((a): a is string => typeof a === "string"));
        const accessToken = made.find((a) => a.startsWith("fake-access-token")) ?? "";
        const tokens = linkToken.split(" ");
        const planted = {
          ...secrets,
          accessToken: secrets.accessToken,
          realAccessToken: accessToken,
          realLinkToken: tokens[0],
          realUpdateLinkToken: tokens[1] ?? "",
        };
        expect(accessToken).not.toBe("");
        const logs = [...lines, ...capture.lines];
        // Link tokens appear only in the two successful link-token bodies. Nothing else may carry a token.
        const noLink = Object.fromEntries(Object.entries(planted).filter(([k]) => !/linkToken|LinkToken/i.test(k)));
        expect(rec.scan({ ...noLink, linkToken: "" }, logs, browserCode)).toEqual([]);
        const linkOnly = scanForSecrets(
          { bodies: rec.bodies, headers: rec.headers, cookies: rec.cookies, logs, browserCode },
          { planted: { link: tokens[0], update: tokens[1] ?? "" } },
        );
        expect(linkOnly).toEqual([]);
      }),
      { numRuns: 50 },
    );
  }, 120_000);
});
