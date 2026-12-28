/**
 * Clear this browser for "Delete everything". Removes every key the app wrote, forgets the
 * in-memory copies, then saves a new empty setup record that keeps only the pause choice
 * (Requirement 10.9). Throws if the browser refuses to remove a key.
 */
import { clearArrival } from "./arrival";
import { clearSetupMemory, emptySetup, loadSetup, saveSetup } from "./record";
import { clearVisitPicks } from "./visitPicks";
const PREFIX = "worth-it/";
export function clearDeviceData(): void {
  const motionPaused = loadSetup().motionPaused;
  if (typeof localStorage !== "undefined") {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key !== null && key.startsWith(PREFIX)) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  }
  clearSetupMemory();
  clearVisitPicks();
  clearArrival();
  saveSetup({ ...emptySetup(), motionPaused });
}
