import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";

/** Intro card colors (welcome-and-introduction requirement 10.2): ink on each reaches 4.5 to 1. */
const tokens = readFileSync("design-reference/tokens.css", "utf8");
const value = (name: string) => tokens.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1] ?? "";

describe("intro card colors", () => {
  for (const name of ["--card-blue", "--card-lavender", "--card-green"]) {
    it(`ink on ${name} reaches 4.5 to 1`, () => {
      expect(value(name)).not.toBe("");
      expect(contrast(value("--ink"), value(name))).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("defines --badge-shade", () => {
    expect(value("--badge-shade")).toBe("#F4F0FF");
  });
});
