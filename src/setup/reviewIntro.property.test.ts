import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { introCopy } from "./reviewIntro";

// Feature: reviews, Property 17: The intro words follow the counts
// **Validates: Requirements 2.3, 2.6, 2.7, 2.8**
describe("Feature: reviews, Property 17: The intro words follow the counts", () => {
  const WORDS = ["", "one", "two", "three", "four", "five"];
  it("words the heading by the last-week count and the line by the set size", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 500 }), fc.integer({ min: 0, max: 5 }), (count, size) => {
        const c = introCopy(count, size);
        expect(c.heading).toBe(count === 1 ? "1 purchase last week" : `${count} purchases last week`);
        expect(`${c.badgeCount} ${c.badgeWords}`).toBe(c.heading);
        if (size === 0) {
          expect(c.question).toBe("Nothing to review yet");
          expect(c.line).toBe("New purchases will show up on your dashboard.");
          expect(c.button).toBe("See my dashboard");
        } else {
          expect(c.question).toBe("Ready for your first review?");
          expect(c.button).toBe("Start my review");
          expect(c.line).toBe(
            size === 1
              ? "See one purchase, and decide if you\u2019d buy it again."
              : `See ${WORDS[size]} purchases, one at a time, and decide if you\u2019d buy them again.`,
          );
        }
      }),
      { numRuns: 200 },
    );
  });
});
