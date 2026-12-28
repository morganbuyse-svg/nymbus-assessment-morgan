/**
 * What to do when the server says it has no Source for this visitor, for example
 * after a restart or an idle expiry. Pure: no React, no storage, no network.
 * Sample: set the Source again, silently. Bank (or nothing chosen): send the person
 * back to screen 3.1 by clearing the source and `importDone`. Picks and ratings are kept.
 */
import type { SetupRecord } from "./record";

export type NoSourceOutcome =
  | { action: "resume-sample" }
  | { action: "go-to-setup"; record: SetupRecord };

export function resolveNoSource(rec: SetupRecord): NoSourceOutcome {
  if (rec.source === "sample") return { action: "resume-sample" };
  return { action: "go-to-setup", record: { ...rec, source: null, importDone: false } };
}

export interface NoSourceNotice {
  /** The exact words for the notice on screen 3.1. */
  text: string;
  /** False only when the first review has started and a bank is offered (criterion 19). */
  showSample: boolean;
}

const SESSION_ENDED = "Your bank connection ended, so you'll need to connect and rate again. Your picks are safe.";

/**
 * The notice on screen 3.1 after the server forgets a Bank connection (Requirement 11).
 * The words are the same in every case, because the buttons are on the screen.
 * "Try sample data" is hidden only when the first review has started and a bank is offered.
 */
export function noSourceNotice(args: { reviewStarted: boolean; bankAvailable: boolean }): NoSourceNotice {
  return { text: SESSION_ENDED, showSample: !(args.reviewStarted && args.bankAvailable) };
}
