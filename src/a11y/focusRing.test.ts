import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Requirement 7.1: a 3px ink focus ring, 3px outside every control, in every state. */
const tokens = readFileSync("design-reference/tokens.css", "utf8");
const dir = "src/styles";
const sheets = readdirSync(dir)
  .filter((f) => f.endsWith(".css"))
  .map((f) => ({ file: f, css: readFileSync(`${dir}/${f}`, "utf8") }));

const rules = (css: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));

describe("focus ring (7.1)", () => {
  it("the base rule draws a 3px ink outline, offset 3px, for every control", () => {
    const base = rules(tokens).find((r) => r.sel === ":focus-visible");
    expect(base).toBeDefined();
    expect(base!.body).toMatch(/outline:\s*3px solid var\(--ink\)/);
    expect(base!.body).toMatch(/outline-offset:\s*3px/);
  });

  it("every :focus-visible rule in the component styles keeps 3px ink and a 3px offset", () => {
    const found = sheets.flatMap(({ file, css }) =>
      rules(css).filter((r) => r.sel.includes(":focus-visible")).map((r) => ({ file, ...r })),
    );
    expect(found.length).toBeGreaterThan(5);
    for (const r of found) {
      expect(r.body, `${r.file} ${r.sel}`).toMatch(/outline:\s*3px solid var\(--ink\)/);
      expect(r.body, `${r.file} ${r.sel}`).toMatch(/outline-offset:\s*3px/);
    }
  });

  it("no style removes the outline unless a :focus-visible rule for the same element puts it back", () => {
    for (const { file, css } of sheets) {
      const all = rules(css);
      for (const r of all) {
        if (/:focus-visible/.test(r.sel)) continue;
        if (!/outline(-style)?:\s*(none|0)\b/.test(r.body)) continue;
        const restored = r.sel.endsWith(":focus") && all.some((o) => o.sel === `${r.sel}-visible`);
        expect(restored, `${file} ${r.sel} removes the outline`).toBe(true);
      }
    }
  });
});
