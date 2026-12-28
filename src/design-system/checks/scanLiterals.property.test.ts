// Feature: design-system, Property 1: The literal scanner finds exactly the literals that are there
// **Validates: Requirements 1.2, 1.3, 1.4, 1.8**
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scanLiterals, type LiteralHit } from "./scanLiterals";

const hexDigits = fc.constantFrom(..."0123456789abcdefABCDEF".split(""));
const hexColor = fc
  .constantFrom(3, 6, 8)
  .chain((n) => fc.array(hexDigits, { minLength: n, maxLength: n }).map((d) => "#" + d.join("")));
const channel = fc.integer({ min: 0, max: 255 });
const rgbColor = fc.tuple(channel, channel, channel).map(([r, g, b]) => `rgb(${r} ${g} ${b})`);
const rgbaColor = fc
  .tuple(channel, channel, channel, fc.integer({ min: 0, max: 100 }))
  .map(([r, g, b, a]) => `rgba(${r}, ${g}, ${b}, 0.${a})`);
const hslColor = fc
  .tuple(fc.integer({ min: 0, max: 360 }), fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }))
  .map(([h, s, l]) => `hsl(${h} ${s}% ${l}%)`);
const colorLiteral = fc.oneof(hexColor, rgbColor, rgbaColor, hslColor);

const px = fc.integer({ min: 0, max: 40 });
const boxShadow = fc.tuple(px, px, px, colorLiteral).map(([x, y, b, c]) => `${x}px ${y}px ${b}px ${c}`);
const dropShadow = fc.tuple(px, px, px, colorLiteral).map(([x, y, b, c]) => `drop-shadow(${x}px ${y}px ${b}px ${c})`);

type Line = { text: string; expected?: { kind: "color" | "shadow"; text: string } };

const fillerLine = fc.constantFrom<Line>(
  { text: "  margin: 4px 8px;" },
  { text: "  color: var(--ink);" },
  { text: "  box-shadow: var(--raise-panel);" },
  { text: "  filter: drop-shadow(var(--shadow-x));" },
  { text: "  background: url(#face);" },
  { text: "  /* color: #fff; box-shadow: 0 0 1px red; */" },
  { text: "  /* rgba(0, 0, 0, 0.5) */ padding: 0;" },
  { text: "  -webkit-mask-image: linear-gradient(rgb(0 0 0 / 100%), rgb(0 0 0 / 0%));" },
  { text: "  mask: linear-gradient(#000, transparent);" },
);
const colorLine = colorLiteral.map<Line>((c) => ({
  text: `  background: ${c};`,
  expected: { kind: "color", text: c },
}));
const boxShadowLine = boxShadow.map<Line>((s) => ({
  text: `  box-shadow: ${s};`,
  expected: { kind: "shadow", text: s },
}));
const dropShadowLine = dropShadow.map<Line>((s) => ({
  text: `  filter: ${s};`,
  expected: { kind: "shadow", text: s },
}));
const commentedLiteral = colorLiteral.map<Line>((c) => ({ text: `  /* old: ${c} */` }));

const anyLine = fc.oneof(
  { weight: 3, arbitrary: fillerLine },
  { weight: 1, arbitrary: commentedLiteral },
  { weight: 2, arbitrary: colorLine },
  { weight: 1, arbitrary: boxShadowLine },
  { weight: 1, arbitrary: dropShadowLine },
);
const lines = fc.array(anyLine, { maxLength: 25 });

// Line 1 is the selector (an id, which must not read as a color), so item i sits on line i + 2.
function build(items: Line[]): string {
  return ["#face, .card:hover {", ...items.map((l) => l.text), "}"].join("\n");
}

function expectedHits(file: string, items: Line[]): LiteralHit[] {
  return items.flatMap((l, i) => (l.expected ? [{ file, line: i + 2, ...l.expected }] : []));
}

describe("Feature: design-system, Property 1: The literal scanner finds exactly the literals that are there", () => {
  it("CSS: reports exactly the injected literals at the right file and line", () => {
    fc.assert(
      fc.property(lines, (items) => {
        expect(scanLiterals("src/a.css", build(items))).toEqual(expectedHits("src/a.css", items));
      }),
      { numRuns: 150 },
    );
  });

  it("CSS: reports nothing when no literal was injected", () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(fillerLine, commentedLiteral), { maxLength: 25 }), (items) => {
        expect(scanLiterals("src/a.css", build(items))).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it("script: finds color strings at their lines and skips line comments", () => {
    const scriptLine = fc.oneof(
      colorLiteral.map<Line>((c) => ({ text: `const a = "${c}";`, expected: { kind: "color", text: c } })),
      colorLiteral.map<Line>((c) => ({ text: `// const a = "${c}";` })),
      fc.constant<Line>({ text: 'const b = "var(--ink)";' }),
      fc.constant<Line>({ text: "const c = 1;" }),
    );
    fc.assert(
      fc.property(fc.array(scriptLine, { maxLength: 25 }), (items) => {
        const src = items.map((l) => l.text).join("\n");
        const want = items.flatMap((l, i) => (l.expected ? [{ file: "x.tsx", line: i + 1, ...l.expected }] : []));
        expect(scanLiterals("x.tsx", src)).toEqual(want);
      }),
      { numRuns: 100 },
    );
  });

  it("is a no-op on an empty file", () => {
    expect(scanLiterals("a.css", "")).toEqual([]);
  });
});
