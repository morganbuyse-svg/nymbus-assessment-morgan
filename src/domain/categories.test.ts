import { DISCRETIONARY, categoryLabel, categoryShapeKey, categoryToken } from "./categories";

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
