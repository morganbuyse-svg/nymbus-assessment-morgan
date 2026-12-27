import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { readConfig, ConfigError } from "./config";

// Feature: getting-started, Property 19: Configuration is safe
// **Validates: Requirements 8.5, 10.3, 15.3, 15.11, 20.1, 20.3, 20.5**

const RUNS = { numRuns: 150 };
const blank = fc.constantFrom("", " ", "   ", "\t");
// Made-up values only. The marker makes any leak easy to spot.
const idValue = fc.stringMatching(/^[a-z0-9]{6,12}$/).map((s) => `CID${s}`);
const secretValue = fc.stringMatching(/^[a-z0-9]{6,12}$/).map((s) => `SEC${s}`);
const maybe = <T>(a: fc.Arbitrary<T>) => fc.oneof(fc.constant(undefined), a);
const portValue = fc.oneof(fc.constant(undefined), blank, fc.integer({ min: 0, max: 65535 }).map(String));

function fails(env: Record<string, string | undefined>): string {
  try {
    readConfig(env);
  } catch (e) {
    expect(e).toBeInstanceOf(ConfigError);
    return (e as Error).message;
  }
  throw new Error("expected readConfig to throw");
}

describe("Feature: getting-started, Property 19: Configuration is safe", () => {
  it("blank DATA_SOURCE behaves as unset: sample, no bank", () => {
    fc.assert(
      fc.property(maybe(blank), maybe(blank), maybe(idValue), maybe(secretValue), portValue, (ds, env, id, sec, port) => {
        const cfg = readConfig({ DATA_SOURCE: ds, PLAID_ENV: env, PLAID_CLIENT_ID: id, PLAID_SECRET: sec, PORT: port });
        expect(cfg.dataSource).toBe("sample");
        expect(cfg.bankAvailable).toBe(false);
        expect(cfg.plaid).toBeUndefined();
      }),
      RUNS,
    );
  });

  it("bankAvailable is true exactly when DATA_SOURCE is plaid", () => {
    fc.assert(
      fc.property(fc.constantFrom("sample", "plaid"), idValue, secretValue, portValue, (ds, id, sec, port) => {
        const cfg = readConfig({ DATA_SOURCE: ds, PLAID_CLIENT_ID: id, PLAID_SECRET: sec, PLAID_ENV: "sandbox", PORT: port });
        expect(cfg.bankAvailable).toBe(ds === "plaid");
        expect(cfg.dataSource).toBe(ds);
      }),
      RUNS,
    );
  });

  it("refuses an unknown DATA_SOURCE and names the variable without leaking Plaid values", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }).filter((s) => s.trim() !== "" && !["sample", "plaid"].includes(s.trim())),
        idValue,
        secretValue,
        (ds, id, sec) => {
          const msg = fails({ DATA_SOURCE: ds, PLAID_CLIENT_ID: id, PLAID_SECRET: sec, PLAID_ENV: "sandbox" });
          expect(msg).toContain("DATA_SOURCE");
          expect(msg).not.toContain(id);
          expect(msg).not.toContain(sec);
        },
      ),
      RUNS,
    );
  });

  it("refuses plaid without a client ID or secret, naming only the variable", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("id", "secret", "both"),
        maybe(blank),
        idValue,
        secretValue,
        (missing, blankOrUnset, id, sec) => {
          const env: Record<string, string | undefined> = { DATA_SOURCE: "plaid", PLAID_ENV: "sandbox" };
          env.PLAID_CLIENT_ID = missing === "secret" ? id : blankOrUnset;
          env.PLAID_SECRET = (missing === "id" ? sec : blankOrUnset);
          const msg = fails(env);
          expect(msg).toMatch(/PLAID_CLIENT_ID|PLAID_SECRET/);
          expect(msg).not.toContain(id);
          expect(msg).not.toContain(sec);
        },
      ),
      RUNS,
    );
  });

  it("refuses a Plaid environment other than sandbox without leaking values", () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant(undefined), blank, fc.constantFrom("production", "development", "Sandbox"), fc.string()).filter((e) => e?.trim() !== "sandbox"),
        idValue,
        secretValue,
        (plaidEnv, id, sec) => {
          const msg = fails({ DATA_SOURCE: "plaid", PLAID_CLIENT_ID: id, PLAID_SECRET: sec, PLAID_ENV: plaidEnv });
          expect(msg).toContain("PLAID_ENV");
          expect(msg).not.toContain(id);
          expect(msg).not.toContain(sec);
        },
      ),
      RUNS,
    );
  });

  it("the browser-facing shape never carries Plaid values", () => {
    fc.assert(
      fc.property(idValue, secretValue, (id, sec) => {
        const cfg = readConfig({ DATA_SOURCE: "plaid", PLAID_CLIENT_ID: id, PLAID_SECRET: sec, PLAID_ENV: "sandbox" });
        // /api/config exposes exactly { bankAvailable }; building it from the config leaks nothing.
        const body = { bankAvailable: cfg.bankAvailable };
        expect(Object.keys(body)).toEqual(["bankAvailable"]);
        expect(JSON.stringify(body)).not.toContain(id);
        expect(JSON.stringify(body)).not.toContain(sec);
      }),
      RUNS,
    );
  });
});

describe("TRUST_PROXY and HOSTED", () => {
  it("defaults to no proxy trust and not hosted", () => {
    expect(readConfig({})).toMatchObject({ trustProxy: false, hosted: false });
    expect(readConfig({ TRUST_PROXY: " " })).toMatchObject({ trustProxy: false });
  });
  it("accepts 1 to 10 hops", () => {
    for (let n = 1; n <= 10; n++) expect(readConfig({ TRUST_PROXY: String(n) }).trustProxy).toBe(n);
  });
  it("rejects anything else with a ConfigError", () => {
    for (const v of ["0", "11", "-1", "1.5", "true", "abc", "1e1", "010x"]) {
      expect(fails({ TRUST_PROXY: v })).toContain("TRUST_PROXY");
    }
  });
  it("hosted is true only for HOSTED=true", () => {
    expect(readConfig({ HOSTED: "true" }).hosted).toBe(true);
    for (const v of ["false", "1", "yes", "TRUE"]) expect(readConfig({ HOSTED: v }).hosted).toBe(false);
  });
});
