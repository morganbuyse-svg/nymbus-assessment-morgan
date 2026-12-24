/** Picks for the values (05) and spending types (06) setup screens. */

export type PickId = string;

/** The most values a person can pick. Spending types have no limit. */
export const MAX_VALUES = 5;

/** The 12 value tiles on screen 05, in display order. */
export const VALUE_TILES: ReadonlyArray<{ id: PickId; label: string }> = [
  { id: "home", label: "Home" },
  { id: "good-food", label: "Good food" },
  { id: "getting-around", label: "Getting around" },
  { id: "health", label: "Health" },
  { id: "entertainment", label: "Entertainment" },
  { id: "technology", label: "Technology" },
  { id: "travel", label: "Travel" },
  { id: "style", label: "Style" },
  { id: "learning", label: "Learning" },
  { id: "friends-and-family", label: "Friends and family" },
  { id: "giving", label: "Giving" },
  { id: "savings", label: "Savings" },
];

/** The 13 spending types on screen 06, in display order. Ids match the app's category keys. */
export const SPENDING_TYPES: ReadonlyArray<{ id: PickId; label: string }> = [
  { id: "dining", label: "Dining out" },
  { id: "shopping", label: "Shopping" },
  { id: "going-out", label: "Going out" },
  { id: "rides", label: "Rides" },
  { id: "coffee", label: "Coffee" },
  { id: "subscriptions", label: "Subscriptions" },
  { id: "health", label: "Health" },
  { id: "travel", label: "Travel" },
  { id: "housing", label: "Housing" },
  { id: "groceries", label: "Groceries" },
  { id: "utilities", label: "Utilities" },
  { id: "transit", label: "Transit" },
  { id: "everything-else", label: "Everything else" },
];

/**
 * Turns a pick on or off. A picked id is removed. An unpicked id is added unless
 * `max` is reached, in which case nothing changes. `max` is null for no limit.
 * Returns a new array and never leaves duplicates.
 */
export function togglePick(picked: PickId[], id: PickId, max: number | null): PickId[] {
  if (picked.includes(id)) return picked.filter((p) => p !== id);
  if (max !== null && picked.length >= max) return picked;
  return [...picked, id];
}

/** The Next button is enabled once at least one id is picked. */
export function canAdvance(picked: PickId[]): boolean {
  return picked.length >= 1;
}
