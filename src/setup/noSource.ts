/**
 * What to do when the server says it has no Source for this visitor, for example
 * after a restart or an idle expiry. Pure: no React, no storage, no network.
 * Sample: set the Source again, silently. Bank (or nothing chosen): send the person
 * back to screen 07 by clearing the source and `importDone`. Picks and ratings are kept.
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
  /** The exact words for the notice on screen 07. */
  text: string;
  /** False only when the first review has started and a bank is offered (criterion 19). */
  showSample: boolean;
}

const SESSION_ENDED = "Your session ended, so the bank connection closed. Your picks and ratings are safe.";

/**
 * The notice on screen 07 after the server forgets a Bank connection.
 * Criterion 17: first review not started. Criterion 19: started and a bank is offered,
 * no "Try sample data". Criterion 20: started and no bank is offered, the criterion 17 words.
 */
export function noSourceNotice(args: { reviewStarted: boolean; bankAvailable: boolean }): NoSourceNotice {
  if (args.reviewStarted && args.bankAvailable) {
    return { text: `${SESSION_ENDED} Choose your bank again.`, showSample: false };
  }
  return { text: `${SESSION_ENDED} Choose your bank again, or try sample data.`, showSample: true };
}
