/**
 * What to do when the server says it has no Source for this visitor, for example
 * after a restart or an idle expiry. Pure: no React, no storage, no network.
 * Sample: set the Source again, silently. Bank (or nothing chosen): send the person
 * back to the normal screen 3.1 by clearing the source and `importDone`. Picks and ratings are kept
 * until the person connects again or chooses sample data (the shell then starts the first review over).
 */
import type { SetupRecord } from "./record";

export type NoSourceOutcome =
  | { action: "resume-sample" }
  | { action: "go-to-setup"; record: SetupRecord };

export function resolveNoSource(rec: SetupRecord): NoSourceOutcome {
  if (rec.source === "sample") return { action: "resume-sample" };
  return { action: "go-to-setup", record: { ...rec, source: null, importDone: false } };
}
