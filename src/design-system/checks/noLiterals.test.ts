import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanLiterals } from "./scanLiterals";

/**
 * Repo-wide scan (requirements 1.2, 1.3, 1.4, 1.9): no color, box-shadow or
 * drop-shadow literals in Source_Code. Source_Code is every non-test file under
 * src/, plus design-reference/motion.css and design-reference/helpers.js.
 * tokens.css is not scanned.
 */
const SCANNED = /\.(css|tsx?|jsx?|html?|svg)$/i;
const TEST_FILE = /\.(test|spec)\.[jt]sx?$|(^|\/)test-setup\.ts$/;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const files = [
  ...walk("src").filter((f) => SCANNED.test(f) && !TEST_FILE.test(f)),
  "design-reference/motion.css",
  "design-reference/helpers.js",
].sort();

describe("Source_Code has no color or shadow literals", () => {
  it("scans the app files and the two design-reference files", () => {
    expect(files).toContain("design-reference/motion.css");
    expect(files).toContain("design-reference/helpers.js");
    expect(files.some((f) => f.endsWith(".css"))).toBe(true);
    expect(files.some((f) => f.endsWith(".tsx"))).toBe(true);
    expect(files).not.toContain("design-reference/tokens.css");
  });

  // Files added by the connect-with-plaid spec (Requirement 15.9), and the CSS they use.
  // Named here so a move or rename can't quietly drop one from the scan.
  const CONNECT_WITH_PLAID = [
    "src/screens/setup/ConnectPicture.tsx",
    "src/screens/setup/ProblemPictures.tsx",
    "src/ui/ShredderPicture.tsx",
    "src/screens/setup/DeleteSheet.tsx",
    "src/screens/setup/Screen3_1.tsx",
    "src/setup/deleteRunner.ts",
    "src/setup/clearDevice.ts",
    "src/setup/freshLogin.ts",
    "src/screens/useFreshLogin.ts",
    "src/styles/connect.css",
    "src/styles/problem-screen.css",
    "src/styles/shredder-picture.css",
    "src/styles/delete-sheet.css",
    "src/styles/sheet.css",
    "src/styles/fresh-login-card.css",
  ];
  it("scans every file the connect-with-plaid spec added", () => {
    expect(CONNECT_WITH_PLAID.filter((f) => !files.includes(f))).toEqual([]);
    const hits = CONNECT_WITH_PLAID.flatMap((f) => scanLiterals(f, readFileSync(f, "utf8")));
    expect(hits.map((h) => `${h.file}:${h.line} ${h.kind} ${h.text}`)).toEqual([]);
  });
  // Files added by the reviews spec (Requirement 17.2), and the CSS they use.
  const REVIEWS = [
    "src/screens/review/ReviewIntro.tsx",
    "src/screens/ReviewEnding.tsx",
    "src/screens/review/useCardDrag.ts",
    "src/screens/review/LeavingCard.tsx",
    "src/screens/review/useSwipeHint.ts",
    "src/screens/review/useEndingTimeline.ts",
    "src/domain/ending.ts",
    "src/domain/endingTarget.ts",
    "src/domain/reviewPosition.ts",
    "src/setup/reviewIntro.ts",
    "src/screens/review/review-intro.css",
    "src/styles/review-ending.css",
    "src/styles/review.css",
    "src/styles/rating-buttons.css",
  ];
  it("scans every file the reviews spec added", () => {
    expect(REVIEWS.filter((f) => !files.includes(f))).toEqual([]);
    const hits = REVIEWS.flatMap((f) => scanLiterals(f, readFileSync(f, "utf8")));
    expect(hits.map((h) => `${h.file}:${h.line} ${h.kind} ${h.text}`)).toEqual([]);
  });
  it("finds no literals", () => {
    const hits = files.flatMap((f) => scanLiterals(f, readFileSync(f, "utf8")));
    expect(hits.map((h) => `${h.file}:${h.line} ${h.kind} ${h.text}`)).toEqual([]);
  });
});
