import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { progress } from "./progress";
import type { Rating, Ratings } from "./types";

const ratingArb: fc.Arbitrary<Rating> = fc.constantFrom("worth-it", "not-worth-it", "left-out");

/** Saved ids, each purchase present or missing, and ratings on some of the present ids. */
const scenarioArb = fc
  .uniqueArray(fc.string({ minLength: 1, maxLength: 8 }).filter((s) => s !== "__proto__"), {
    maxLength: 15,
  })
  .chain((ids) =>
    fc.record({
      ids: fc.constant(ids),
      present: fc.array(fc.boolean(), { minLength: ids.length, maxLength: ids.length }),
      rated: fc.array(fc.option(ratingArb, { nil: undefined }), {
        minLength: ids.length,
        maxLength: ids.length,
      }),
      extras: fc.uniqueArray(fc.string({ minLength: 1, maxLength: 8 }), { maxLength: 3 }),
    }),
  )
  .map(({ ids, present, rated, extras }) => {
    const purchases = ids
      .filter((_, i) => present[i])
      .concat(extras.filter((e) => !ids.includes(e) && e !== "__proto__"))
      .map((id) => ({ id }));
    const ratings: Ratings = {};
    ids.forEach((id, i) => {
      const r = rated[i];
      if (r !== undefined) ratings[id] = r;
    });
    return { ids, purchases, ratings, present: new Set(purchases.map((p) => p.id)) };
  });

describe("Feature: review-and-dashboard, Property 14: Missing purchases never block a review", () => {
  it("counts missing ids as done and never returns one as current", () => {
    fc.assert(
      fc.property(scenarioArb, ({ ids, purchases, ratings, present }) => {
        const p = progress({ ids }, purchases, ratings);
        const missing = ids.filter((id) => !present.has(id));
        for (const id of missing) expect(p.done).toContain(id);
        if (p.current !== null) expect(present.has(p.current)).toBe(true);
        expect(p.reviewedCount).toBe(p.done.length);
        expect(p.total).toBe(ids.length);
      }),
      { numRuns: 200 },
    );
  });

  it("is complete exactly when every present id is rated", () => {
    fc.assert(
      fc.property(scenarioArb, ({ ids, purchases, ratings, present }) => {
        const p = progress({ ids }, purchases, ratings);
        const allDone = ids.every((id) => !present.has(id) || Object.hasOwn(ratings, id));
        expect(p.complete).toBe(allDone);
        if (allDone) {
          expect(p.current).toBeNull();
          expect(p.reviewedCount).toBe(ids.length);
          expect(p.position).toBe(ids.length);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("is complete when all saved ids are missing", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 8 }).filter((s) => s !== "__proto__"), {
          maxLength: 15,
        }),
        (ids) => {
          const p = progress({ ids }, [], {});
          expect(p.complete).toBe(true);
          expect(p.current).toBeNull();
          expect(p.reviewedCount).toBe(ids.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});
