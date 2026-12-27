// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { createSessionStore, IDLE_MS } from "./session";

describe("Feature: adversarial-review-fixes, Property 1: Expired sessions are missing, active sessions are kept", () => {
  /** **Validates: Requirements 2.2, 3.1** */
  it("store.get returns the session when idle < IDLE_MS, else undefined without touching lastSeen", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2_000_000_000_000 }), // creation time
        fc.integer({ min: 0, max: 5 * IDLE_MS }), // idle time at the moment of get
        (start, idle) => {
          let now = start;
          const store = createSessionStore(null, () => now);
          const session = store.create()!;
          const seenBefore = session.lastSeen;
          now = start + idle;

          const found = store.get(session.id);
          if (idle < IDLE_MS) {
            expect(found).toBe(session);
          } else {
            expect(found).toBeUndefined();
          }
          expect(session.lastSeen).toBe(seenBefore);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("the boundary is exact: IDLE_MS - 1 is kept, IDLE_MS is missing", () => {
    let now = 1000;
    const store = createSessionStore(null, () => now);
    const s = store.create()!;
    now = 1000 + IDLE_MS - 1;
    expect(store.get(s.id)).toBe(s);
    now = 1000 + IDLE_MS;
    expect(store.get(s.id)).toBeUndefined();
  });
});
