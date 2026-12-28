import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { problemContent } from "../../setup/problems";
import { INTRO_COPY } from "../../screens/setup/IntroScene";
import { introCopy } from "../../setup/reviewIntro";
import { countWords } from "./countWords";

/**
 * Requirement 6.8: primary and secondary button labels are four words or fewer.
 * Labels come from two places: JSX in src/screens (a <button> with the
 * button-primary or button-secondary class, or a PrimaryButton, SecondaryButton
 * or SecondaryOnColorButton), and the copy tables those screens read at run time.
 */
const MAX_WORDS = 4;
const TEST_FILE = /\.(test|spec)\.[jt]sx?$/;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

/** Text a reader sees in JSX children: plain text, plus every string literal inside {...}. */
function labelsIn(children: string): string[] {
  const out: string[] = [];
  let text = "";
  let depth = 0;
  let expr = "";
  for (const ch of children) {
    if (ch === "{") {
      if (depth === 0) expr = "";
      else expr += ch;
      depth += 1;
    } else if (ch === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0) {
        for (const m of expr.matchAll(/"([^"]*)"|'([^']*)'|`([^`$]*)`/g)) out.push(m[1] ?? m[2] ?? m[3] ?? "");
      } else expr += ch;
    } else if (depth > 0) expr += ch;
    else text += ch;
  }
  const plain = text.replace(/\s+/g, " ").trim();
  if (plain) out.push(plain);
  return out.filter((s) => s.trim() !== "");
}

interface Found { where: string; label: string }

function scanFile(file: string): Found[] {
  const src = readFileSync(file, "utf8");
  const found: Found[] = [];
  const add = (index: number, children: string) => {
    const line = src.slice(0, index).split("\n").length;
    for (const label of labelsIn(children)) found.push({ where: `${file}:${line}`, label });
  };
  // <button ... className="... button-primary|secondary ..."> ... </button>
  for (const m of src.matchAll(/<button\b([^>]*?(?:=>[^>]*?)*)>/gs)) {
    if (!/button-(primary|secondary)\b/.test(m[1])) continue;
    const start = m.index! + m[0].length;
    const end = src.indexOf("</button>", start);
    add(m.index!, src.slice(start, end));
  }
  // <PrimaryButton ...> ... </PrimaryButton> and the secondary parts
  for (const m of src.matchAll(/<(PrimaryButton|SecondaryButton|SecondaryOnColorButton)\b([^>]*?(?:=>[^>]*?)*)>/gs)) {
    const start = m.index! + m[0].length;
    const end = src.indexOf(`</${m[1]}>`, start);
    if (end > start) add(m.index!, src.slice(start, end));
  }
  return found;
}

const files = walk("src/screens").filter((f) => /\.tsx$/.test(f) && !TEST_FILE.test(f)).sort();
const jsxLabels = files.flatMap(scanFile);

const tableLabels: Found[] = [
  ...Object.values(INTRO_COPY).map((c) => ({ where: "INTRO_COPY", label: c.button })),
  ...(["closed", "error", "slow", "no-recent", "server-down"] as const).flatMap((kind) =>
    problemContent(kind)
      .buttons.filter((b) => b.style !== "tertiary")
      .map((b) => ({ where: `problemContent(${kind})`, label: b.label })),
  ),
  // 4.2 shows one of these two, chosen by the size of the First review.
  ...[1, 0].map((size) => ({ where: `introCopy(${size})`, label: introCopy(3, size).button })),
  // reviewButton() in src/domain/screen.ts returns only these labels, shown on the Dashboard button.
  ...["Keep rating"].map((label) => ({ where: "reviewButton", label })),
];

describe("primary and secondary button labels (requirement 6.8)", () => {
  it("finds the labels it is meant to check", () => {
    const labels = jsxLabels.map((f) => f.label);
    expect(labels).toContain("Yes, delete my data");
    expect(labels).toContain("Keep my data");
    expect(labels.length).toBeGreaterThanOrEqual(6);
    expect(tableLabels.map((f) => f.label)).toEqual(expect.arrayContaining(["Start my review", "See my dashboard"]));
    expect(tableLabels.map((f) => f.label)).toContain("Connect a different bank");
  });

  it("keeps every label to four words or fewer", () => {
    const offenders = [...jsxLabels, ...tableLabels]
      .filter((f) => countWords(f.label) > MAX_WORDS)
      .map((f) => `${f.where} "${f.label}" (${countWords(f.label)} words)`);
    expect(offenders).toEqual([]);
  });
});
