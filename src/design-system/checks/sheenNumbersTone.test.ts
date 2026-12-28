import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Task 11.6. Requirements 10.17 (sheen), 12.3 (tabular-nums), 12.6 (account),
 * 13.3 (no raw error text).
 */
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const all = walk("src");
const cssFiles = all.filter((f) => f.endsWith(".css"));
const sourceFiles = all.filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|test-setup|\.d\.ts$/.test(f));

type Rule = { file: string; selector: string; body: string };
function rulesOf(file: string): Rule[] {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ file, selector: m[1].trim(), body: m[2] }));
}
const rules = cssFiles.flatMap(rulesOf);

describe("sheen only where the design allows it (10.17)", () => {
  // Banner, rating buttons, review cards, pictures, top of Purchase details, plus the
  // two lime pieces the screens draw (tag, dashboard total) and small icons.
  const ALLOWED =
    /review-card|rate-btn|banner|money-card__icon|purchase-row__rating|rating-mark|lock-body|details-top|problem__streak|shredder-picture__sheen|intro__|import-screen|ending__sheen|fresh-login-card__sheen|white-badge|\.tag\b|dashboard__total|gauge-legend/;
  const SHEEN = /--streak|--sheen-(worth-it|sky|pink|not-worth-it|lime|mint)|--gloss-top/;

  it("finds sheen rules to check", () => {
    expect(rules.filter((r) => SHEEN.test(r.body)).length).toBeGreaterThan(10);
  });

  it("uses sheen only on allowed parts", () => {
    const bad = rules.filter((r) => SHEEN.test(r.body) && !ALLOWED.test(r.selector));
    expect(bad.map((r) => `${r.file}: ${r.selector}`)).toEqual([]);
  });

  it("never puts sheen on a white card or row", () => {
    const bad = rules.filter((r) => SHEEN.test(r.body) && /background[^;]*var\(--(surface|canvas)\)/.test(r.body));
    expect(bad.map((r) => `${r.file}: ${r.selector}`)).toEqual([]);
  });
});

describe("digits line up with tabular-nums (12.3)", () => {
  it("sets tabular-nums on the body in tokens.css", () => {
    expect(readFileSync("design-reference/tokens.css", "utf8")).toMatch(/body\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
  });

  // The `font` shorthand resets font-variant-numeric, so each number rule must set it again.
  const MONEY_NAME = /amount|money-card__amount|rate-number|__big--money|count/;
  it("every rule with a number font, or an amount, sets tabular-nums after `font`", () => {
    const numberRules = rules.filter(
      (r) => /font:\s*var\(--number-/.test(r.body) || (MONEY_NAME.test(r.selector) && /font:/.test(r.body) && !/--pending/.test(r.selector)),
    );
    // The dashboard rate, total and bar rules left with the Gauge, so the count is smaller than it was.
    expect(numberRules.length).toBeGreaterThan(5);
    const bad = numberRules.filter((r) => !/font-variant-numeric:\s*tabular-nums/.test(r.body));
    expect(bad.map((r) => `${r.file}: ${r.selector}`)).toEqual([]);
  });
});

describe("accounts show only as two bullets and two characters (12.6)", () => {
  it("no source shows an account except through the masked field", () => {
    const hits: string[] = [];
    for (const f of sourceFiles) {
      const code = readFileSync(f, "utf8");
      for (const m of code.matchAll(/[^\n]*(account(Id|Number)|account_id|full account)[^\n]*/gi)) {
        if (!/^\s*(\/\/|\*|\/\*)/.test(m[0]) && !f.includes("/api/")) hits.push(`${f}: ${m[0].trim()}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("the review card shows the account only when it is two bullets and two characters", () => {
    const code = readFileSync("src/screens/review/LeavingCard.tsx", "utf8");
    expect(code).toMatch(/\^••\.\{2\}\$[^\n]*test\(purchase\.account\)/);
  });

  it("no bullets are shown with any other digit count", () => {
    const hits: string[] = [];
    for (const f of sourceFiles) {
      for (const m of readFileSync(f, "utf8").matchAll(/••[^\s"'`<]{0,6}/g)) {
        if (!/^••(\d{2})?$/.test(m[0]) && !/^••[\\.{^]/.test(m[0])) hits.push(`${f}: ${m[0]}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("no screen shows raw error text (13.3)", () => {
  it("never renders an error's message, stack or body", () => {
    const hits: string[] = [];
    for (const f of sourceFiles) {
      if (!f.endsWith(".tsx")) continue;
      const code = readFileSync(f, "utf8");
      for (const m of code.matchAll(/\{[^{}\n]*\b(err|error|e|ex)\.(message|stack|body|error_code|error_message)\b[^{}\n]*\}/g)) {
        hits.push(`${f}: ${m[0]}`);
      }
      for (const m of code.matchAll(/\{\s*String\((err|error|e)\)\s*\}/g)) hits.push(`${f}: ${m[0]}`);
    }
    expect(hits).toEqual([]);
  });
});
