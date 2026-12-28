/**
 * The one-time arrival flag. The introduction's Launch sets it, and screen 2.1 reads
 * it to play the opening circle and rising tiles. Memory only, so a reload never replays.
 */
let arrivedFromLaunch = false;
/** Called by the introduction after the Launch ran. */
export function markArrivalFromLaunch(): void {
  arrivedFromLaunch = true;
}
/** Read the flag without clearing it. */
export function peekArrivalFromLaunch(): boolean {
  return arrivedFromLaunch;
}
export function clearArrival(): void {
  arrivedFromLaunch = false;
}
