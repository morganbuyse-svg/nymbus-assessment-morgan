/**
 * Which screen to open on start. Pure: no React, no storage, no network.
 * See Property "start screen" in the design.
 */
import { DISCRETIONARY } from "../domain/categories";
import { currentScreen } from "../domain/screen";
import type { Purchase, ReviewState, Screen } from "../domain/types";
import type { SetupRecord } from "./record";

/** Setup screens by their number in `design-reference/screens.md`, then the review spec's screens. */
export type ScreenId = "1.1" | "2.1" | "2.2" | "3.1" | "4.1" | "4.2" | Screen;

/**
 * Pick the first screen the person still needs: intro (1.1), spending types (2.1),
 * values (2.2), source (07), import (4.1), ready to start (4.2). Once the first review has
 * started, the review spec's `currentScreen` decides. `purchases` is only read in
 * that last step, so it may be left out for the setup screens.
 * `bank.available` is part of the design signature. It doesn't change the order here,
 * because screen 3.1 is where an unavailable bank is explained.
 */
export function startScreen(
  rec: SetupRecord,
  review: ReviewState,
  _bank: { available: boolean },
  purchases: readonly Purchase[] = [],
  discretionary: ReadonlySet<string> = DISCRETIONARY,
): ScreenId {
  if (!rec.introDone) return "1.1";
  if (rec.spendingTypes.length === 0) return "2.1";
  if (rec.values.length === 0) return "2.2";
  if (rec.source === null) return "3.1";
  if (!rec.importDone) return "4.1";
  const firstReviewStarted = review.review !== null || review.firstReviewDone;
  if (!firstReviewStarted) return "4.2";
  return currentScreen(review, purchases, discretionary);
}
