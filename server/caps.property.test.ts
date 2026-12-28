// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { createLimiter, createSessionStore, IDLE_MS, type Session } from "./session";

describe("Feature: adversarial-review-fixes, Property 3: Session and limiter maps stay within their caps", () => {
  /** **Validates: Requirements 2.12** */
  it("sessions: never over the cap, expired evicted before refusing, live never evicted", () => {
    const op = fc.oneof(
      fc.record({ kind: fc.constant("advance" as const), by: fc.integer({ min: 0, max: IDLE_MS }) }),
      fc.record({ kind: fc.constant("create" as const) }),
      fc.record({ kind: fc.constant("touch" as const), pick: fc.nat() }),
      fc.record({ kind: fc.constant("bank" as const), pick: fc.nat() }),
    );
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), fc.array(op, { maxLength: 60 }), (cap, ops) => {
        let now = 1_000_000;
        const store = createSessionStore(null, () => now, cap);
        const all: Session[] = [];
        const stored = () => all.filter((s) => store.has(s.id));
        const expired = (s: Session) => now - s.lastSeen >= IDLE_MS;
        for (const o of ops) {
          if (o.kind === "advance") now += o.by;
          else if (o.kind === "touch" || o.kind === "bank") {
            const list = stored();
            if (list.length === 0) continue;
            const s = list[o.pick % list.length]!;
            if (o.kind === "touch") s.lastSeen = now;
            else s.connection = { accessToken: "t", cursor: null, needsLogin: false };
          } else {
            const before = stored();
            const liveBefore = before.filter((s) => !expired(s));
            const evictable = before.filter((s) => expired(s) && !s.connection && s.retryRemoval.length === 0);
            const made = store.create();
            if (made) all.push(made);
            // a live session is never evicted to make room
            for (const s of liveBefore) expect(store.has(s.id)).toBe(true);
            // refused only when nothing was evictable and the store was full
            if (!made) {
              expect(evictable.length).toBe(0);
              expect(before.length).toBe(cap);
            } else if (before.length >= cap) {
              expect(evictable.length).toBeGreaterThan(0);
            }
          }
          expect(stored().length).toBeLessThanOrEqual(cap);
        }
      }),
      { numRuns: 200 },
    );
  });

  /** **Validates: Requirements 2.12** */
  it("limiter: never over the cap, expired keys evicted before refusing a new key, live keys never evicted", () => {
    const WINDOW = 1000;
    const op = fc.record({
      advance: fc.integer({ min: 0, max: 1500 }),
      key: fc.integer({ min: 0, max: 8 }),
    });
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 1, max: 3 }),
        fc.array(op, { maxLength: 80 }),
        (maxKeys, limit, ops) => {
          let now = 0;
          const limiter = createLimiter(limit, () => now, WINDOW, maxKeys);
          const hits = new Map<number, number[]>();
          const recent = (k: number) => (hits.get(k) ?? []).filter((h) => now - h < WINDOW);
          for (const o of ops) {
            now += o.advance;
            const liveKeys = [...hits.keys()].filter((k) => recent(k).length > 0);
            const isLive = liveKeys.includes(o.key);
            let expected: boolean;
            if (isLive) expected = recent(o.key).length < limit; // a live key is never lost to the cap
            else expected = liveKeys.length < maxKeys; // expired keys make room, else refuse
            expect(limiter.take(o.key.toString())).toBe(expected);
            if (expected) hits.set(o.key, [...recent(o.key), now]);
            const liveAfter = [...hits.keys()].filter((k) => recent(k).length > 0);
            expect(liveAfter.length).toBeLessThanOrEqual(maxKeys);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
