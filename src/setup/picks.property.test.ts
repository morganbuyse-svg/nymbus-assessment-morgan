// Feature: getting-started, Property 3: togglePick keeps its limit when one is given, and has none for null
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canAdvance, togglePick } from "./picks";
const ids = Array.from({ length: 24 }, (_, i) => `id${i}`);
describe("Feature: getting-started, Property 3", () => {
  it("with a limit: never over it, no duplicates, exactly the odd-toggled accepted ids", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), fc.array(fc.constantFrom(...ids), { maxLength: 60 }), (max, toggles) => {
        let picked: string[] = [];
        const counts = new Map<string, number>();
        for (const id of toggles) {
          const next = togglePick(picked, id, max);
          if (!picked.includes(id) && picked.length >= max) expect(next).toEqual(picked);
          else counts.set(id, (counts.get(id) ?? 0) + 1);
          picked = next;
          expect(picked.length).toBeLessThanOrEqual(max);
          expect(new Set(picked).size).toBe(picked.length);
          expect(canAdvance(picked)).toBe(picked.length >= 1);
        }
        const odd = [...counts].filter(([, n]) => n % 2 === 1).map(([id]) => id).sort();
        expect([...picked].sort()).toEqual(odd);
      }),
      { numRuns: 200 },
    );
  });
  it("with no limit: exactly the odd-toggled ids", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...ids), { maxLength: 60 }), (toggles) => {
        const picked = toggles.reduce<string[]>((p, id) => togglePick(p, id, null), []);
        const odd = ids.filter((id) => toggles.filter((t) => t === id).length % 2 === 1);
        expect([...picked].sort()).toEqual([...odd].sort());
      }),
      { numRuns: 200 },
    );
  });
});
