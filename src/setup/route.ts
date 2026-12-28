/**
 * Which screen to open on start. Pure: no React, no storage, no network.
 * See Property "start screen" in the design.
 */
import { DISCRETIONARY } from "../domain/categories";
import { currentScreen } from "../domain/screen";
import type { Purchase, ReviewState, Screen } from "../domain/types";
import type { SetupRecord } from "./record";

/** Setup screens by their number in `design-reference/screens.md`, then the review spec's screens. */
export type ScreenId = "1.1" | "05" | "06" | "07" | "08" | "09" | Screen;

/**
 * Pick the first screen the person still needs: intro (01), values (05), spending
 * types (06), source (07), import (08), last week (09). Once the first review has
 * started, the review spec's `currentScreen` decides. `purchases` is only read in
 * that last step, so it may be left out for the setup screens.
 * `bank.available` is part of the design signature. It doesn't change the order here,
 * because screen 07 is where an unavailable bank is explained.
 */
export function startScreen(
  rec: SetupRecord,
  review: ReviewState,
  _bank: { available: boolean },
  purchases: readonly Purchase[] = [],
  discretionary: ReadonlySet<string> = DISCRETIONARY,
): ScreenId {
  if (!rec.introDone) return "1.1";
  if (rec.values.length === 0) return "05";
  if (rec.spendingTypes.length === 0) return "06";
  if (rec.source === null) return "07";
  if (!rec.importDone) return "08";
  const firstReviewStarted = review.review !== null || review.firstReviewDone;
  if (!firstReviewStarted) return "09";
  return currentScreen(review, purchases, discretionary);
}
