/**
 * Picks held for this visit only, in memory. Back keeps them, a reload clears them.
 * Nothing here is saved to the record or to storage.
 */
import type { OnboardingScreenId } from "./onboardingPicks";
const held = new Map<OnboardingScreenId, string[]>();
export function getVisitPicks(screen: OnboardingScreenId): string[] | undefined {
  const picks = held.get(screen);
  return picks ? [...picks] : undefined;
}
export function setVisitPicks(screen: OnboardingScreenId, picks: readonly string[]): void {
  held.set(screen, [...picks]);
}
export function clearVisitPicks(): void {
  held.clear();
}
