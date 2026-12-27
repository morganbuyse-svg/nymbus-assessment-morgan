import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
/** B9 exploration: raw hex values in the listed files. Fails on current code. */
const files = ["src/screens/setup/ProblemScreen.tsx", "src/styles/import-screens.css"];
describe("B9: no raw hex values in the listed files", () => {
  it.each(files)("%s has none", (file) => {
    const found = readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) => [...line.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].map((m) => `${i + 1}: ${m[0]}`));
    expect(found).toEqual([]);
  });
});
