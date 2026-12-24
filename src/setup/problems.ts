/**
 * The words and buttons for every problem screen. A fixed table: nothing from a
 * server or Plaid answer is ever read here, so raw error text can't reach a screen.
 */
import type { ProblemKind } from "./importMachine";

export type ProblemButtonId = "try-again" | "connect-different" | "try-sample";

export interface ProblemButton {
  id: ProblemButtonId;
  label: string;
  style: "primary" | "secondary" | "tertiary";
}

export interface ProblemContent {
  /** Screen number in `design-reference/screens.md`. */
  screen: 20 | 21 | 22 | 25 | 26;
  heading: string;
  body: string;
  buttons: readonly ProblemButton[];
}

const TRY_AGAIN: ProblemButton = { id: "try-again", label: "Try again", style: "primary" };
const TRY_SAMPLE: ProblemButton = { id: "try-sample", label: "Try sample data", style: "tertiary" };

const TABLE: Readonly<Record<ProblemKind, ProblemContent>> = Object.freeze({
  closed: {
    screen: 20,
    heading: "No bank connected yet",
    body: "Plaid closed before you finished, so nothing was imported. Pick up again whenever you're ready.",
    buttons: [TRY_AGAIN, TRY_SAMPLE],
  },
  error: {
    screen: 21,
    heading: "That didn't connect",
    body: "Something went wrong between Plaid and your bank. Nothing was imported, so it's safe to try again.",
    buttons: [TRY_AGAIN, TRY_SAMPLE],
  },
  slow: {
    screen: 22,
    heading: "Your bank is taking its time",
    body: "You're connected. Some banks need a few minutes to send purchases, and there's no need to log in again.",
    buttons: [TRY_AGAIN, TRY_SAMPLE],
  },
  "no-recent": {
    screen: 25,
    heading: "Nothing from this week yet",
    body: "Your bank connected fine. New purchases will show up here as you spend.",
    buttons: [
      TRY_AGAIN,
      { id: "connect-different", label: "Connect a different bank", style: "secondary" },
      TRY_SAMPLE,
    ],
  },
  "server-down": {
    screen: 26,
    heading: "We couldn't reach the app",
    body: "Nothing was imported, and your picks are saved on this device. Check your connection, then try again.",
    buttons: [TRY_AGAIN],
  },
});

/** Words and buttons for a problem kind. Takes only the kind, never error text. */
export function problemContent(kind: ProblemKind): ProblemContent {
  return TABLE[kind];
}
