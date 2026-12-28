import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanLiterals } from "./scanLiterals";

/**
 * Repo-wide scan (requirements 1.2, 1.3, 1.4, 1.9): no color, box-shadow or
 * drop-shadow literals in Source_Code. Source_Code is every non-test file under
 * src/, plus design-reference/motion.css and design-reference/helpers.js.
 * tokens.css is not scanned.
 */
const SCANNED = /\.(css|tsx?|jsx?|html?|svg)$/i;
const TEST_FILE = /\.(test|spec)\.[jt]sx?$|(^|\/)test-setup\.ts$/;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const files = [
  ...walk("src").filter((f) => SCANNED.test(f) && !TEST_FILE.test(f)),
  "design-reference/motion.css",
  "design-reference/helpers.js",
].sort();

describe("Source_Code has no color or shadow literals", () => {
  it("scans the app files and the two design-reference files", () => {
    expect(files).toContain("design-reference/motion.css");
    expect(files).toContain("design-reference/helpers.js");
    expect(files.some((f) => f.endsWith(".css"))).toBe(true);
    expect(files.some((f) => f.endsWith(".tsx"))).toBe(true);
    expect(files).not.toContain("design-reference/tokens.css");
  });

  it("finds no literals", () => {
    const hits = files.flatMap((f) => scanLiterals(f, readFileSync(f, "utf8")));
    expect(hits.map((h) => `${h.file}:${h.line} ${h.kind} ${h.text}`)).toEqual([]);
  });
});
