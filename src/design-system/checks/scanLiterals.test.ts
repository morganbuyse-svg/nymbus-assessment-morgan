import { describe, expect, it } from "vitest";
import { scanLiterals } from "./scanLiterals";

describe("scanLiterals (CSS)", () => {
  it("reports colors and shadows with file, line, kind and text", () => {
    const css = [
      ".a {",
      "  color: #FFF;",
      "  background: rgb(18 20 19 / 8%);",
      "  box-shadow: 0 1px 2px #000;",
      "  filter: drop-shadow(0 8px 10px rgba(0,0,0,.3));",
      "}",
    ].join("\n");
    expect(scanLiterals("a.css", css)).toEqual([
      { file: "a.css", line: 2, kind: "color", text: "#FFF" },
      { file: "a.css", line: 3, kind: "color", text: "rgb(18 20 19 / 8%)" },
      { file: "a.css", line: 4, kind: "shadow", text: "0 1px 2px #000" },
      { file: "a.css", line: 5, kind: "shadow", text: "drop-shadow(0 8px 10px rgba(0,0,0,.3))" },
    ]);
  });

  it("ignores selectors, comments, var() references and token shadows", () => {
    const css = [
      "#face, .b:hover { color: var(--ink); }",
      "/* color: #fff; box-shadow: 0 0 1px red; */",
      ".c { box-shadow: var(--raise-panel); filter: drop-shadow(var(--x)); background: url(#face); }",
    ].join("\n");
    expect(scanLiterals("a.css", css)).toEqual([]);
  });

  it("ignores color inside mask declarations, but not elsewhere", () => {
    const css = [
      ".m { -webkit-mask-image: linear-gradient(#000, transparent); mask: url(\"data:image/svg+xml;utf8,<svg fill='#000'/>\"); }",
      ".n { color: #000; }",
    ].join("\n");
    expect(scanLiterals("a.css", css)).toEqual([{ file: "a.css", line: 2, kind: "color", text: "#000" }]);
  });
});

describe("scanLiterals (TSX)", () => {
  it("reads SVG color attributes and skips ids and comments", () => {
    const tsx = [
      '<stop stopColor="#FFFFFF" />',
      '<use href="#face" />',
      '<path fill="url(#face)" />',
      "// stroke=\"#000\"",
      '<path fill="var(--ink)" />',
    ].join("\n");
    expect(scanLiterals("a.tsx", tsx)).toEqual([{ file: "a.tsx", line: 1, kind: "color", text: "#FFFFFF" }]);
  });
});
