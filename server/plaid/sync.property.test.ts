import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { syncAll } from "./sync";
import { PlaidError } from "./api";
import { FakePlaid, MUTATION_ERROR, txn, type ScriptedPage } from "../../tests/support/fakePlaid";

// Feature: getting-started, Property 13: Sync reads everything before using any of it
// **Validates: Requirements 10.8, 10.9**

const RUNS = { numRuns: 100 };

async function connect(fake: FakePlaid): Promise<string> {
  return (await fake.exchangePublicToken("public-1")).accessToken;
}

/** Split a list into consecutive chunks. `cuts` are positions to cut at. */
function split<T>(items: T[], cuts: number[]): T[][] {
  const points = [...new Set(cuts.map((c) => c % (items.length + 1)))].sort((a, b) => a - b);
  const chunks: T[][] = [];
  let start = 0;
  for (const p of [...points, items.length]) {
    chunks.push(items.slice(start, p));
    start = p;
  }
  return chunks;
}

const ids = (list: { transaction_id: string }[]) => list.map((t) => t.transaction_id);

const updates = fc.record({
  count: fc.integer({ min: 0, max: 12 }),
  modifiedCount: fc.integer({ min: 0, max: 5 }),
  removedCount: fc.integer({ min: 0, max: 5 }),
  cuts: fc.array(fc.nat(30), { maxLength: 6 }),
});

function build(u: { count: number; modifiedCount: number; removedCount: number }) {
  return {
    added: Array.from({ length: u.count }, (_, i) => txn(`a${i}`, { amount: i + 1 })),
    modified: Array.from({ length: u.modifiedCount }, (_, i) => txn(`m${i}`, { amount: 50 + i })),
    removed: Array.from({ length: u.removedCount }, (_, i) => ({ transaction_id: `r${i}` })),
  };
}

/** Pages carrying the three lists, each list cut at its own places. */
function pagesFor(u: ReturnType<typeof build>, cuts: number[]): ScriptedPage[] {
  const a = split(u.added, cuts);
  const m = split(u.modified, cuts.map((c) => c + 1));
  const r = split(u.removed, cuts.map((c) => c + 2));
  const n = Math.max(a.length, m.length, r.length);
  return Array.from({ length: n }, (_, i) => ({
    added: a[i] ?? [],
    modified: m[i] ?? [],
    removed: r[i] ?? [],
  }));
}

describe("Property 13: Sync reads everything before using any of it", () => {
  it("any page split gives the same merged result as one page", async () => {
    await fc.assert(
      fc.asyncProperty(updates, async (input) => {
        const u = build(input);

        const single = new FakePlaid({ rounds: [[{ added: u.added, modified: u.modified, removed: u.removed }]] });
        const expected = await syncAll(single, await connect(single), null);

        const paged = new FakePlaid({ rounds: [pagesFor(u, input.cuts)] });
        const actual = await syncAll(paged, await connect(paged), null);

        expect(ids(actual.added)).toEqual(ids(expected.added));
        expect(ids(actual.modified)).toEqual(ids(expected.modified));
        expect(ids(actual.removed)).toEqual(ids(expected.removed));
        expect(actual.accounts).toEqual(expected.accounts);
        expect(actual.ready).toBe(expected.ready);
        // Every page was read before returning.
        expect(paged.count("syncPage")).toBe(pagesFor(u, input.cuts).length);
      }),
      RUNS,
    );
  });

  it("a mutation error restarts from the first page and nothing from the abandoned attempt leaks", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 4 }), // pages read before the failure
        fc.integer({ min: 1, max: 6 }), // size of the changed data
        async (before, newCount) => {
          const stale = Array.from({ length: before }, (_, i): ScriptedPage => ({ added: [txn(`stale${i}`)] }));
          const fresh = Array.from({ length: newCount }, (_, i): ScriptedPage => ({ added: [txn(`fresh${i}`)] }));
          const fake = new FakePlaid({
            rounds: [[...stale, { fail: MUTATION_ERROR(), replaceRound: fresh }, { added: [txn("tail")] }]],
          });
          const token = await connect(fake);

          const result = await syncAll(fake, token, null);

          const expectedIds = fresh.map((_, i) => `fresh${i}`);
          expect(ids(result.added)).toEqual(expectedIds);
          expect(ids(result.added).some((id) => id.startsWith("stale"))).toBe(false);
          // The restart began again from the original (null) cursor.
          const cursors = fake.calls.filter((c) => c.method === "syncPage").map((c) => c.args[1]);
          expect(cursors[before + 1]).toBeNull();
          expect(result.ready).toBe(true);
        },
      ),
      RUNS,
    );
  });

  it("propagates the mutation error after 3 restarts, and recovers within them", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 6 }), async (failures) => {
        const fake = new FakePlaid({
          rounds: [[{ added: [txn("t1")] }, { fail: MUTATION_ERROR(), times: failures }, { added: [txn("t2")] }]],
        });
        const token = await connect(fake);

        if (failures <= 3) {
          const result = await syncAll(fake, token, null);
          expect(ids(result.added)).toContain("t1");
        } else {
          const error = await syncAll(fake, token, null).catch((e) => e);
          expect(error).toBeInstanceOf(PlaidError);
          expect((error as PlaidError).code).toBe("TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION");
          // First attempt plus exactly 3 restarts, each reading page 1 then failing on page 2.
          expect(fake.count("syncPage")).toBe(8);
        }
      }),
      RUNS,
    );
  });
});
