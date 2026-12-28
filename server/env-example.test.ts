import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readConfig } from "./config";

const NAMES = ["PORT", "DATA_SOURCE", "PLAID_CLIENT_ID", "PLAID_SECRET", "PLAID_ENV", "TRUST_PROXY", "HOSTED"];

function parse(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(".env.example", "utf8").split("\n")) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}

function ignored(path: string): boolean {
  try {
    execFileSync("git", ["check-ignore", "-q", path]);
    return true;
  } catch {
    return false;
  }
}

describe(".env.example", () => {
  it("lists exactly the variables readConfig reads, all blank", () => {
    const vars = parse();
    expect(Object.keys(vars).sort()).toEqual([...NAMES].sort());
    for (const v of Object.values(vars)) expect(v).toBe("");
  });

  it("gives every variable a comment line above it", () => {
    const lines = readFileSync(".env.example", "utf8").split("\n");
    lines.forEach((l, i) => {
      if (/^[A-Z_]+=/.test(l)) expect(lines[i - 1]).toMatch(/^# \S/);
    });
  });

  it("loads as a valid default config", () => {
    expect(readConfig(parse())).toEqual({ port: 3000, dataSource: "sample", bankAvailable: false, trustProxy: false, hosted: false });
  });

  it("keeps .env ignored and .env.example tracked", () => {
    expect(ignored(".env")).toBe(true);
    expect(ignored(".env.example")).toBe(false);
  });
});
