import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Requirement 14.3: the words "wasted" and "bad" never describe a purchase. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts") ? [path] : [];
  });
}

function withoutComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}

/** String literals and JSX text, which is where copy lives. */
function copyIn(code: string): string[] {
  const clean = withoutComments(code);
  const strings = clean.match(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? [];
  const jsx = [...clean.matchAll(/>([^<>{}=;]+)</g)].map((m) => m[1]);
  return [...strings, ...jsx];
}

const BANNED = /\b(wasted|bad)\b/i;

describe("tone (14.3)", () => {
  it("finds source files to scan", () => {
    expect(sourceFiles("src").length).toBeGreaterThan(10);
  });

  it("uses neither 'wasted' nor 'bad' in any copy", () => {
    const hits: string[] = [];
    for (const file of sourceFiles("src")) {
      for (const text of copyIn(readFileSync(file, "utf8"))) {
        // "bad-request" is a fixed wire code from the server, never shown on screen.
        if (BANNED.test(text.replaceAll("bad-request", ""))) hits.push(`${file}: ${text.trim().slice(0, 80)}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("the scanner itself catches a banned word", () => {
    expect(copyIn(`const a = "That was wasted";`).some((t) => BANNED.test(t))).toBe(true);
    expect(copyIn(`<p>Bad choice</p>`).some((t) => BANNED.test(t))).toBe(true);
    expect(copyIn(`const a = "badge"; // bad`).some((t) => BANNED.test(t))).toBe(false);
  });
});
