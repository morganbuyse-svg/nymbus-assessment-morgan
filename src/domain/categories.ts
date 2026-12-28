/** The app's categories: display names, review eligibility, CSS tokens and shape keys. */

/** Categories that can be put up for review. */
export const DISCRETIONARY: ReadonlySet<string> = new Set([
  "dining",
  "shopping",
  "going-out",
  "rides",
  "coffee",
  "subscriptions",
]);

/** Display names for the 24 categories in `design-reference/tokens.css`. */
const LABELS: Record<string, string> = {
  dining: "Dining out",
  shopping: "Shopping",
  "going-out": "Going out",
  rides: "Rides",
  coffee: "Coffee",
  subscriptions: "Subscriptions",
  health: "Health",
  travel: "Travel",
  housing: "Housing",
  groceries: "Groceries",
  utilities: "Utilities",
  transit: "Transit",
  "everything-else": "Everything else",
  "fast-food": "Fast food",
  clothes: "Clothes",
  electronics: "Electronics",
  books: "Books",
  games: "Games",
  gifts: "Gifts and giving",
  "home-goods": "Home goods",
  "personal-care": "Personal care",
  fitness: "Fitness",
  pets: "Pets",
  "gas-and-parking": "Gas and parking",
};

/** Display name for a category id. An unknown id falls back to "Everything else". */
export function categoryLabel(id: string): string {
  return LABELS[id] ?? LABELS["everything-else"];
}

/** True when the id is one of the app's 24 categories. */
export function isKnownCategory(id: string): boolean {
  return Object.hasOwn(LABELS, id);
}

/** The CSS custom property that holds a category's color. Unknown or empty ids use `--category-none`. */
export function categoryToken(id: string): string {
  return isKnownCategory(id) ? `--category-${id}` : "--category-none";
}

/** Keys of `CATEGORY_SHAPES` in `design-reference/helpers.js`. */
export type CategoryShapeKey =
  | "dining"
  | "shopping"
  | "goingOut"
  | "rides"
  | "coffee"
  | "subscriptions"
  | "other";

/** The `CATEGORY_SHAPES` key for a category id. Everything without its own shape uses `other`. */
export function categoryShapeKey(id: string): CategoryShapeKey {
  switch (id) {
    case "dining":
    case "shopping":
    case "rides":
    case "coffee":
    case "subscriptions":
      return id;
    case "going-out":
      return "goingOut";
    default:
      return "other";
  }
}
