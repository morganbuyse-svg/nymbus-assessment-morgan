/**
 * The setup record: what the person chose while getting started.
 * Stored under `worth-it/setup`, separate from `worth-it/review`.
 * It holds no purchase, token or key. Nothing here throws. If `localStorage`
 * is unavailable, the record lives in memory for the rest of the visit.
 */

import { onboardingFinished } from "./onboardingPicks";
export const SETUP_KEY = "worth-it/setup";
export const SETUP_VERSION = 1;
/** The record accepts up to this many reward ids, one for each of the 12 tiles on screen 2.2. */
const STORED_VALUES_LIMIT = 12;

export type SetupSource = "sample" | "bank";

export type SetupRecord = {
  version: 1;
  introDone: boolean;
  /** Up to 12 reward tile ids (screen 2.2). */
  values: string[];
  /** Category keys the person wants to review. */
  spendingTypes: string[];
  source: SetupSource | null;
  importDone: boolean;
  lastWeekCount: number | null;
  motionPaused: boolean;
};

/** The empty record: nothing chosen yet. */
export function emptySetup(): SetupRecord {
  return {
    version: SETUP_VERSION,
    introDone: false,
    values: [],
    spendingTypes: [],
    source: null,
    importDone: false,
    lastWeekCount: null,
    motionPaused: false,
  };
}

/**
 * Start over: the intro shows again, and the pause choice is kept.
 * The pause choice is a comfort setting, not personal data (Requirement 8.6).
 * Returns a new record. Other fields are carried as they are.
 */
export function clearIntroForStartOver(rec: SetupRecord): SetupRecord {
  return { ...rec, introDone: false };
}
/**
 * Start over when onboarding was left unfinished (Requirement 10.6). An unfinished record has
 * no spending types or no rewards. It goes back to the intro with both picks cleared, and every
 * other field, including the pause choice, is kept. A finished record is returned as it is.
 */
export function startOverIfUnfinished(rec: SetupRecord): SetupRecord {
  if (onboardingFinished(rec)) return rec;
  if (!rec.introDone && rec.spendingTypes.length === 0 && rec.values.length === 0) return rec;
  return { ...clearIntroForStartOver(rec), spendingTypes: [], values: [] };
}
/** Turn a record into stored text. Writes only the record's own keys. */
export function serializeSetup(rec: SetupRecord): string {
  return JSON.stringify({
    version: SETUP_VERSION,
    introDone: rec.introDone,
    values: rec.values,
    spendingTypes: rec.spendingTypes,
    source: rec.source,
    importDone: rec.importDone,
    lastWeekCount: rec.lastWeekCount,
    motionPaused: rec.motionPaused,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUniqueStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string") && new Set(value).size === value.length;
}

/**
 * Read stored text. Anything missing, damaged, of an unknown version or with a
 * field of the wrong type gives the empty record. Never throws.
 */
export function deserializeSetup(text: string | null | undefined): SetupRecord {
  if (typeof text !== "string") return emptySetup();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return emptySetup();
  }
  if (!isRecord(data) || data.version !== SETUP_VERSION) return emptySetup();
  const { introDone, values, spendingTypes, source, importDone, lastWeekCount, motionPaused } = data;
  if (typeof introDone !== "boolean" || typeof importDone !== "boolean" || typeof motionPaused !== "boolean") {
    return emptySetup();
  }
  if (!isUniqueStrings(values) || values.length > STORED_VALUES_LIMIT || !isUniqueStrings(spendingTypes)) return emptySetup();
  if (source !== null && source !== "sample" && source !== "bank") return emptySetup();
  if (
    lastWeekCount !== null &&
    (typeof lastWeekCount !== "number" || !Number.isInteger(lastWeekCount) || lastWeekCount < 0)
  ) {
    return emptySetup();
  }
  return {
    version: SETUP_VERSION,
    introDone,
    values: [...values],
    spendingTypes: [...spendingTypes],
    source,
    importDone,
    lastWeekCount,
    motionPaused,
  };
}

let memoryText: string | null = null;

function getStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Load the saved record. Falls back to the in-memory copy when storage fails. */
export function loadSetup(): SetupRecord {
  try {
    const storage = getStorage();
    if (storage) {
      const text = storage.getItem(SETUP_KEY);
      if (text !== null) return deserializeSetup(text);
    }
  } catch {
    /* use memory */
  }
  return deserializeSetup(memoryText);
}

/** Save the record. Always keeps a memory copy, so a storage failure loses nothing this visit. */
export function saveSetup(rec: SetupRecord): void {
  const text = serializeSetup(rec);
  memoryText = text;
  try {
    getStorage()?.setItem(SETUP_KEY, text);
  } catch {
    /* memory copy is enough */
  }
}

/** Forget the in-memory copy (start over, and tests). */
export function clearSetupMemory(): void {
  memoryText = null;
}
