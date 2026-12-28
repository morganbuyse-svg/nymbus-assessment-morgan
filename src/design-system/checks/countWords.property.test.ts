import * as fc from "fast-check";
import { describe, it } from "vitest";
import { countWords } from "./countWords";

const WORD_LIMIT = 4;

// A word is one or more non-whitespace characters. Whitespace runs mix spaces, tabs, newlines and no-break spaces.
const word = fc.stringMatching(/^[A-Za-z0-9'’&.,!?-]{1,12}$/);
const whitespace = fc
  .array(fc.constantFrom(" ", "\t", "\n", "\r", "\u00A0", "\u2003"), { minLength: 1, maxLength: 5 })
  .map((parts) => parts.join(""));
const optionalWhitespace = fc.oneof(fc.constant(""), whitespace);

describe("countWords", () => {
  // Feature: design-system, Property 3: The word counter counts words, whatever separates them
  it("Feature: design-system, Property 3: counts words whatever whitespace separates them", () => {
    fc.assert(
      fc.property(
        fc.array(word, { minLength: 0, maxLength: 10 }),
        fc.array(whitespace, { minLength: 10, maxLength: 10 }),
        optionalWhitespace,
        optionalWhitespace,
        (words, separators, lead, trail) => {
          const body = words.map((w, i) => (i === 0 ? w : separators[i - 1] + w)).join("");
          const label = words.length === 0 ? lead + trail : lead + body + trail;
          const count = countWords(label);
          return count === words.length && (count <= WORD_LIMIT) === (words.length <= WORD_LIMIT);
        },
      ),
      { numRuns: 200 },
    );
  });
});
