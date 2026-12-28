import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Token usage (design-system requirements 1.5, 1.7).
 * - every `var(--token)` used in src/ and motion.css is defined in tokens.css
 *   (or is a custom property a stylesheet or component sets itself)
 * - every token in tokens.css is used, or its comment says "not used now"
 */

const TOKENS_FILE = "design-reference/tokens.css";
const EXTRA_SOURCES = ["design-reference/motion.css", "design-reference/helpers.js"];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const isTest = (f: string) => /\.(test|property\.test)\.[tj]sx?$/.test(f) || f.endsWith(".a11y.test.tsx");
const sourceFiles = [
  ...walk("src").filter((f) => /\.(css|tsx?|js)$/.test(f) && !isTest(f) && !f.startsWith("src/design-system/")),
  ...EXTRA_SOURCES,
];

const tokensText = readFileSync(TOKENS_FILE, "utf8");

/** Token definitions: name -> the full line, so the comment is visible. */
const definitions = new Map<string, string>();
for (const line of tokensText.split("\n")) {
  // Some lines define two tokens, such as --heading-1 and --heading-1-spacing.
  for (const m of line.matchAll(/(?:^|[\s;{])(--[a-z0-9-]+)\s*:/g)) definitions.set(m[1], line);
}

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const refs = (text: string) => [...strip(text).matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map((m) => m[1]);

/** Custom properties that a source file sets itself, for example `--tint: ...` or style={{ "--tint": ... }}. */
function locallyDefined(): Set<string> {
  const out = new Set<string>();
  for (const f of sourceFiles) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/(?:^|[\s{;"'`\[])(--[a-z0-9-]+)\s*["'`]?(?:\s+as\s+string\])?\s*:/g)) out.add(m[1]);
  }
  return out;
}

/**
 * Parameters that design-reference/motion.css reads and the app sets on an element
 * (the file's own comments say so). They are not tokens.
 */
const MOTION_PARAMETERS = new Set([
  "--ring-angle", "--ring-time", "--ring-speed", "--card-angle", "--card-angle-end",
  "--card-start-x", "--card-start-turn", "--float-time", "--float-delay", "--start-place",
  "--shape-angle", "--shape-turn", "--by",
  // Still read by the lock-* keyframes in motion.css, which drew the old importing picture and are no longer used.
  "--start-x", "--start-y", "--spark-angle",
]);

/**
 * Tokens that no source file uses yet, and that are not marked "not used now".
 * They belong to Parts that tasks 6 to 9 build (banner, ring, money cards, values section,
 * finish screens). Each leaves this list when its Part uses it. The test fails if a token
 * here becomes used, so the list cannot go stale. Reported to the owner, not edited in tokens.css.
 */
const PENDING_UNUSED = new Set([
  "--sheen-sky", "--streak-soft",
  "--sheen-pink", // was the 1.2 background layer in intro.css; the reference pages use light-purple instead (welcome-and-introduction 9.3)
  "--picture-full",
  // Only the old importing picture (import-screens.css, removed with Screen08 and Screen09) used these. The owner decides whether to mark them "not used now".
  "--import-bottom", "--ring-step-active", "--inset-shade",
  // Only the removed dashboard Gauge and share bars used these (Dashboard task 4.1). The owner decides whether to mark them "not used now".
  "--time-data", "--time-gauge",
]);

const sourceTexts = sourceFiles.map((f) => ({ file: f, text: readFileSync(f, "utf8") }));

describe("token usage", () => {
  it("defines tokens", () => {
    expect(definitions.size).toBeGreaterThan(50);
  });

  it("every var(--token) in src/ and the design-reference files is defined", () => {
    const local = new Set([...locallyDefined(), ...MOTION_PARAMETERS]);
    const missing: string[] = [];
    for (const { file, text } of sourceTexts) {
      for (const name of new Set(refs(text))) {
        if (!definitions.has(name) && !local.has(name)) missing.push(`${file}  ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("every token in tokens.css is used, or marked \"not used now\"", () => {
    // Tokens used by another token, such as --font inside --body.
    const tokenBodies = [...definitions.values()].join("\n");
    const used = new Set<string>(refs(tokenBodies));
    for (const { text } of sourceTexts) {
      for (const name of refs(text)) used.add(name);
      // A token named in a string, such as "--category-none" built in src/domain/categories.ts.
      for (const m of strip(text).matchAll(/["'`](--[a-z0-9-]+)/g)) used.add(m[1]);
    }
    // Category colors are chosen by id at run time: `--category-${id}`.
    const dynamicCategories = sourceTexts.some(({ text }) => text.includes("`--category-${"));
    if (dynamicCategories) {
      for (const name of definitions.keys()) if (name.startsWith("--category-")) used.add(name);
    }

    const unmarked = [...definitions]
      .filter(([name, line]) => !used.has(name) && !/not used now/i.test(line))
      .map(([name]) => name);
    expect(unmarked.filter((n) => !PENDING_UNUSED.has(n))).toEqual([]);
    // Keep the pending list honest: a token that is now used or now marked must leave it.
    expect([...PENDING_UNUSED].filter((n) => !unmarked.includes(n))).toEqual([]);
  });
});
