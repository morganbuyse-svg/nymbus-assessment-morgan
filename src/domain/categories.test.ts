import { readFileSync } from "node:fs";
import { categoryIconPath } from "../ui/icons";
import { DISCRETIONARY, categoryLabel, isKnownCategory, categoryShapeKey, categoryToken } from "./categories";

describe("categoryLabel", () => {
  it("shows dining as Dining out", () => {
    expect(categoryLabel("dining")).toBe("Dining out");
  });

  it("gives readable names to hyphenated ids", () => {
    expect(categoryLabel("going-out")).toBe("Going out");
    expect(categoryLabel("everything-else")).toBe("Everything else");
  });

  it("names every category in tokens.css", () => {
    const ids = [...DISCRETIONARY, "health", "travel", "housing", "groceries", "utilities", "transit", "everything-else"];
    expect(ids).toHaveLength(13);
    for (const id of ids) expect(categoryLabel(id)).toMatch(/^[A-Z][a-z]+( [a-z]+)?$/);
  });
});

describe("category maps", () => {
  it("maps ids to CSS tokens and shape keys", () => {
    expect(categoryToken("going-out")).toBe("--category-going-out");
    expect(categoryToken("")).toBe("--category-none");
    expect(categoryShapeKey("going-out")).toBe("goingOut");
    expect(categoryShapeKey("coffee")).toBe("coffee");
    expect(categoryShapeKey("health")).toBe("other");
  });
});

const ORIGINAL_13: Record<string, { name: string; token: string }> = {
  dining: { name: "Dining out", token: "--category-dining" },
  shopping: { name: "Shopping", token: "--category-shopping" },
  "going-out": { name: "Going out", token: "--category-going-out" },
  rides: { name: "Rides", token: "--category-rides" },
  coffee: { name: "Coffee", token: "--category-coffee" },
  subscriptions: { name: "Subscriptions", token: "--category-subscriptions" },
  health: { name: "Health", token: "--category-health" },
  travel: { name: "Travel", token: "--category-travel" },
  housing: { name: "Housing", token: "--category-housing" },
  groceries: { name: "Groceries", token: "--category-groceries" },
  utilities: { name: "Utilities", token: "--category-utilities" },
  transit: { name: "Transit", token: "--category-transit" },
  "everything-else": { name: "Everything else", token: "--category-everything-else" },
};
const ALL_24 = [
  ...Object.keys(ORIGINAL_13),
  "fast-food", "clothes", "electronics", "books", "games", "gifts",
  "home-goods", "personal-care", "fitness", "pets", "gas-and-parking",
];
describe("the 24 categories (onboarding Requirements 1.7, 8.1, 8.3, 8.5, 8.6)", () => {
  const tokens = readFileSync("design-reference/tokens.css", "utf8");
  const noneIcon = categoryIconPath("none");
  it("has 24 distinct ids", () => {
    expect(ALL_24).toHaveLength(24);
    expect(new Set(ALL_24).size).toBe(24);
  });
  it("gives each id a name, its own icon and its own color token", () => {
    const seenTokens = new Set<string>();
    const seenIcons = new Set<string>();
    for (const id of ALL_24) {
      expect(isKnownCategory(id)).toBe(true);
      expect(categoryLabel(id).length).toBeGreaterThan(0);
      const icon = categoryIconPath(id);
      expect(icon).not.toBe(noneIcon);
      const token = categoryToken(id);
      expect(token).not.toBe("--category-none");
      expect(tokens).toMatch(new RegExp(`${token}:\\s*#`));
      expect(seenTokens.has(token)).toBe(false);
      seenTokens.add(token);
      seenIcons.add(icon);
    }
    expect(seenIcons.size).toBe(24);
  });
  it("keeps the original 13 ids, names and tokens as they were", () => {
    for (const [id, { name, token }] of Object.entries(ORIGINAL_13)) {
      expect(categoryLabel(id)).toBe(name);
      expect(categoryToken(id)).toBe(token);
    }
  });
  it("draws the 11 new categories with the generic shape", () => {
    for (const id of ALL_24.slice(13)) expect(categoryShapeKey(id)).toBe("other");
  });
});
