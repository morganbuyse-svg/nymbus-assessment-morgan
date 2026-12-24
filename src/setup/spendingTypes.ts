import { DISCRETIONARY } from "../domain/categories";
import { loadSetup, type SetupRecord } from "./record";

/**
 * The categories the person chose to review, as the `discretionary` set for
 * `selectReviewSet`, `currentScreen` and the dashboard's review button.
 *
 * Fallback: until the person has chosen any spending type (no setup record yet,
 * or an empty choice), the old fixed list is used so the app keeps working.
 */
export function discretionaryFromSetup(rec: SetupRecord): ReadonlySet<string> {
  return rec.spendingTypes.length > 0 ? new Set(rec.spendingTypes) : DISCRETIONARY;
}

/** Read the saved setup record and return its review set. */
export function savedDiscretionary(): ReadonlySet<string> {
  return discretionaryFromSetup(loadSetup());
}
