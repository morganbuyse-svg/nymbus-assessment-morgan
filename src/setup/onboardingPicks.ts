/**
 * The pick logic for the onboarding screens 2.1 (spending types) and 2.2 (rewards).
 * Pure: no React, no storage, no timers.
 */
import { categoryLabel } from "../domain/categories";
import type { SetupRecord } from "./record";
import { togglePick } from "./picks";
export type OnboardingScreenId = "2.1" | "2.2";
export interface PickTile {
  id: string;
  label: string;
}
const SPENDING_IDS = [
  "dining",
  "fast-food",
  "coffee",
  "going-out",
  "shopping",
  "clothes",
  "electronics",
  "books",
  "games",
  "rides",
  "subscriptions",
  "gifts",
  "home-goods",
  "personal-care",
  "fitness",
  "pets",
  "health",
  "travel",
  "groceries",
  "housing",
  "utilities",
  "gas-and-parking",
  "transit",
  "everything-else",
] as const;
/** The 24 spending types in the order of screen 2.1. Ids are the app's category ids. */
export const SPENDING_TYPES: ReadonlyArray<PickTile> = SPENDING_IDS.map((id) => ({ id, label: categoryLabel(id) }));
/** The usual spending types, picked when a person first opens 2.1: the first 12 tiles. */
export const DEFAULT_TYPE_IDS: readonly string[] = SPENDING_IDS.slice(0, 12);
/** The 12 rewards in the order of screen 2.2. */
export const REWARDS: ReadonlyArray<PickTile> = [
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
/** The tiles a screen offers. */
export function tilesFor(screen: OnboardingScreenId): ReadonlyArray<PickTile> {
  return screen === "2.1" ? SPENDING_TYPES : REWARDS;
}
/** Keep only ids this screen can draw, once each, in the order given. */
function onlyKnown(ids: readonly string[], screen: OnboardingScreenId): string[] {
  const known = new Set(tilesFor(screen).map((t) => t.id));
  return [...new Set(ids)].filter((id) => known.has(id));
}
/**
 * The picks to show when a screen opens: this visit's picks, else the record's,
 * else the defaults (2.1) or none (2.2). Ids the screen has no tile for are dropped.
 */
export function startingPicks(rec: SetupRecord, screen: OnboardingScreenId, visit?: readonly string[]): string[] {
  if (visit) return onlyKnown(visit, screen);
  const saved = onlyKnown(screen === "2.1" ? rec.spendingTypes : rec.values, screen);
  if (saved.length > 0) return saved;
  return screen === "2.1" ? [...DEFAULT_TYPE_IDS] : [];
}
/** Turn one tile on or off. No limit, no duplicates. */
export function togglePicks(picked: string[], id: string): string[] {
  return togglePick(picked, id, null);
}
/** The line above the button on 2.2: "N picked", or "Pick as many as you like" when none. */
export function pickLine(count: number): string {
  return count === 0 ? "Pick as many as you like" : `${count} picked`;
}
export type MainButtonResult = { kind: "stay" } | { kind: "advance"; picks: string[] };
/** What the main button does: stay with nothing picked, otherwise go on with the picks. */
export function mainButton(picks: string[]): MainButtonResult {
  return picks.length === 0 ? { kind: "stay" } : { kind: "advance", picks: [...picks] };
}
/** Write picks to the record. Changes only the screen's own field. Called on Next only. */
export function writePicks(rec: SetupRecord, screen: OnboardingScreenId, picks: string[]): SetupRecord {
  return screen === "2.1" ? { ...rec, spendingTypes: [...picks] } : { ...rec, values: [...picks] };
}
/** True when both spendingTypes and values are not empty. */
export function onboardingFinished(rec: SetupRecord): boolean {
  return rec.spendingTypes.length > 0 && rec.values.length > 0;
}
