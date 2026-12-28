import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDollars, formatMoney } from "../../domain/money";
import { formatListAmount } from "../../ui/purchaseFormat";
/**
 * Task 11.6, second part. Requirements 12.2 (cents in lists, whole dollars in headlines),
 * 12.4 (refund plus sign) and 13.1/13.2 (warm wording).
 */
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const sources = walk("src").filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|test-setup|\.d\.ts$/.test(f));

describe("money formats (12.2, 12.4)", () => {
  it("shows whole dollars for headlines and cents for lists", () => {
    expect(formatDollars(408.2)).toBe("$408");
    expect(formatMoney(408.2)).toBe("$408.20");
    expect(formatListAmount({ amount: 38.75, isRefund: false })).toBe("$38.75");
  });
  it("shows a refund in a list with a plus sign", () => {
    expect(formatListAmount({ amount: -7.25, isRefund: true })).toBe("+$7.25");
  });
  it("builds dollar text only through the shared formatters", () => {
    const hits: string[] = [];
    for (const f of sources) {
      if (f.endsWith("ui/purchaseFormat.ts")) continue;
      for (const m of readFileSync(f, "utf8").matchAll(/[^\n]*(`\$\$\{|"\$"\s*\+|toFixed\(2\)\s*\}?`?\s*\+?)[^\n]*/g)) {
        if (/\$\$\{[^}]*\}/.test(m[0]) && /toFixed\(2\)|Math\.round|\/ 100/.test(m[0])) hits.push(`${f}: ${m[0].trim()}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("warm wording (13.1, 13.2)", () => {
  it("uses no scolding words in copy", () => {
    const SCOLD = /\b(wasted|waste|bad|guilty|irresponsible|overspen[dt]|blew|careless|shame)\b/i;
    const hits: string[] = [];
    for (const f of sources) {
      const code = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
      const copy = [
        ...(code.match(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? []),
        ...[...code.matchAll(/>([^<>{}=;]+)</g)].map((m) => m[1]),
      ];
      for (const t of copy) if (SCOLD.test(t.replaceAll("bad-request", ""))) hits.push(`${f}: ${t.trim().slice(0, 80)}`);
    }
    expect(hits).toEqual([]);
  });
});
