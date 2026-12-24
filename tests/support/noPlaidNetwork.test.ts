import { describe, expect, it } from "vitest";
import { takePlaidViolations } from "./noPlaidNetwork";

describe("noPlaidNetwork", () => {
  it("has no PLAID_* variables", () => {
    expect(Object.keys(process.env).filter((n) => n.startsWith("PLAID_"))).toEqual([]);
  });

  it("rejects a fetch to a plaid.com host with a clear message", async () => {
    await expect(fetch("https://sandbox.plaid.com/link/token/create")).rejects.toThrow(/must not reach Plaid/);
    expect(takePlaidViolations()).toHaveLength(1);
  });

  it("rejects Plaid's script", () => {
    const script = document.createElement("script");
    script.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    expect(takePlaidViolations()).toHaveLength(1);
  });

  it("lets other hosts through to the real fetch", async () => {
    await fetch("http://127.0.0.1:1/").catch(() => undefined);
    expect(takePlaidViolations()).toEqual([]);
  });
});
