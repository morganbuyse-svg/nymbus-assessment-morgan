// @vitest-environment node
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { chooseToday } from "./today";

const DAY_MS = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const utcDay = (ms: number) => Math.floor(ms / DAY_MS);

describe("Feature: adversarial-review-fixes, Property 5: Today is the valid browser date, else UTC", () => {
  const serverMs = fc.integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2099, 11, 31) });

  /** **Validates: Requirements 2.18** */
  it("a real date is used when within one day of the server UTC date, else UTC wins", () => {
    fc.assert(
      fc.property(serverMs, fc.integer({ min: -5, max: 5 }), (now, offset) => {
        const client = iso((utcDay(now) + offset) * DAY_MS);
        const expected = Math.abs(offset) <= 1 ? client : iso(now);
        expect(chooseToday(client, new Date(now))).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });

  /** **Validates: Requirements 2.18** */
  it("a far-away real date falls back to UTC", () => {
    fc.assert(
      fc.property(
        serverMs,
        fc.integer({ min: Date.UTC(1990, 0, 1), max: Date.UTC(2110, 0, 1) }),
        (now, other) => {
          const client = iso(other);
          const near = Math.abs(utcDay(other) - utcDay(now)) <= 1;
          expect(chooseToday(client, new Date(now))).toBe(near ? client : iso(now));
        },
      ),
      { numRuns: 200 },
    );
  });

  /** **Validates: Requirements 2.18** */
  it("a missing, malformed, or impossible date falls back to UTC", () => {
    const bad = fc.oneof(
      fc.constant(undefined),
      fc.constant(null),
      fc.integer(),
      fc.string(),
      fc.constantFrom("2024-02-30", "2023-02-29", "2024-13-01", "2024-00-10", "2024-04-31", "2024-1-5", "20240105", " 2024-01-05", "2024-01-05 ", "2024-01-05T00:00:00Z", "２０２４-01-05"),
      fc
        .tuple(fc.integer({ min: 0, max: 9999 }), fc.integer({ min: 0, max: 99 }), fc.integer({ min: 0, max: 99 }))
        .map(([y, m, d]) => `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`),
    );
    fc.assert(
      fc.property(serverMs, bad, (now, value) => {
        const result = chooseToday(value, new Date(now));
        const utc = iso(now);
        // Any accepted value must be a real date within one day of the server date.
        if (result !== utc) {
          expect(typeof value).toBe("string");
          expect(iso(Date.parse(`${value}T00:00:00.000Z`))).toBe(value);
          expect(Math.abs(utcDay(Date.parse(`${value}T00:00:00.000Z`)) - utcDay(now))).toBeLessThanOrEqual(1);
        }
      }),
      { numRuns: 300 },
    );
    expect(chooseToday("2024-02-30", new Date(Date.UTC(2024, 2, 1)))).toBe("2024-03-01");
    expect(chooseToday(undefined, new Date(Date.UTC(2024, 2, 1)))).toBe("2024-03-01");
  });
});
