// Feature: getting-started, Property 3: Picks respect their limits
// **Validates: Requirements 3.3, 3.4, 3.5, 3.6, 4.4**
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canAdvance, MAX_VALUES, SPENDING_TYPES, togglePick, VALUE_TILES } from "./picks";

const valueIds = VALUE_TILES.map((t) => t.id);
const spendingIds = SPENDING_TYPES.map((t) => t.id);

describe("Feature: getting-started, Property 3", () => {
  it("values: never over five, no duplicates, exactly the odd-toggled accepted ids", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...valueIds), { maxLength: 60 }), (toggles) => {
        let picked: string[] = [];
        const counts = new Map<string, number>();
        for (const id of toggles) {
          const next = togglePick(picked, id, MAX_VALUES);
          if (!picked.includes(id) && picked.length >= MAX_VALUES) {
            expect(next).toEqual(picked); // rejected at the limit
          } else {
            counts.set(id, (counts.get(id) ?? 0) + 1);
          }
          picked = next;
          expect(picked.length).toBeLessThanOrEqual(MAX_VALUES);
          expect(new Set(picked).size).toBe(picked.length);
          expect(canAdvance(picked)).toBe(picked.length >= 1);
        }
        const odd = [...counts].filter(([, n]) => n % 2 === 1).map(([id]) => id).sort();
        expect([...picked].sort()).toEqual(odd);
      }),
      { numRuns: 200 },
    );
  });

  it("spending types: no limit", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...spendingIds), { maxLength: 60 }), (toggles) => {
        const picked = toggles.reduce<string[]>((p, id) => togglePick(p, id, null), []);
        const odd = spendingIds.filter((id) => toggles.filter((t) => t === id).length % 2 === 1);
        expect([...picked].sort()).toEqual([...odd].sort());
      }),
      { numRuns: 200 },
    );
  });
});
