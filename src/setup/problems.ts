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
  screen: "3.2" | "3.3" | "3.4" | "3.5" | "3.6";
  heading: string;
  body: string;
  buttons: readonly ProblemButton[];
  /** Whether the screen has a Back button. Screen 3.4 has none. */
  back: boolean;
}

const TRY_AGAIN: ProblemButton = { id: "try-again", label: "Try again", style: "primary" };
const TRY_SAMPLE: ProblemButton = { id: "try-sample", label: "Try sample data", style: "secondary" };
const TRY_SAMPLE_QUIET: ProblemButton = { ...TRY_SAMPLE, style: "tertiary" };

const TABLE: Readonly<Record<ProblemKind, ProblemContent>> = Object.freeze({
  closed: {
    screen: "3.2",
    heading: "No bank connected yet",
    body: "Plaid closed before you finished, so nothing was imported. Pick up again whenever you're ready.",
    buttons: [TRY_AGAIN, TRY_SAMPLE],
    back: true,
  },
  error: {
    screen: "3.3",
    heading: "That didn't connect",
    body: "Something went wrong between Plaid and your bank. Nothing was imported, so it's safe to try again.",
    buttons: [TRY_AGAIN, TRY_SAMPLE],
    back: true,
  },
  slow: {
    screen: "3.4",
    heading: "Your bank is taking its time",
    body: "You're connected. Some banks need a few minutes to send purchases, and there's no need to log in again.",
    buttons: [TRY_AGAIN, TRY_SAMPLE],
    back: false,
  },
  "no-recent": {
    screen: "3.5",
    heading: "Nothing from this week yet",
    body: "Your bank connected fine. New purchases will show up here as you spend.",
    buttons: [
      TRY_AGAIN,
      { id: "connect-different", label: "Connect a different bank", style: "secondary" },
      TRY_SAMPLE_QUIET,
    ],
    back: true,
  },
  "server-down": {
    screen: "3.6",
    heading: "We couldn't reach the app",
    body: "Nothing was imported, and your picks are saved on this device. Check your connection, then try again.",
    buttons: [TRY_AGAIN],
    back: true,
  },
});

/** Words and buttons for a problem kind. Takes only the kind, never error text. */
export function problemContent(kind: ProblemKind): ProblemContent {
  return TABLE[kind];
}
