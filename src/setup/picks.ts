/** Shared pick helpers for the onboarding screens. The tile lists are in `onboardingPicks.ts`. */
export type PickId = string;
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
