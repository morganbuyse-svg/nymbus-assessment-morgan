import type { OnboardingScreenId } from "../../setup/onboardingPicks";
import type { ShellScreen } from "./types";
export interface OnboardingScreenCopy {
  heading: string;
  text: string;
  /** Spoken name of the list of tiles. */
  listLabel: string;
  /** Words beside the progress bar, such as "1 of 3". */
  words: string;
  step: 1 | 2;
  next: ShellScreen;
  back: ShellScreen;
}
/** The words and links of screens 2.1 and 2.2, from `design-reference/screens.md`. */
export const ONBOARDING_SCREENS: Record<OnboardingScreenId, OnboardingScreenCopy> = {
  "2.1": {
    heading: "Which of these feel like a choice?",
    text: "This is your discretionary spending: things you buy by choice. We picked the usual ones, so add or remove any you like.",
    listLabel: "Spending types",
    words: "1 of 3",
    step: 1,
    next: "2.2",
    back: "1.3",
  },
  "2.2": {
    heading: "What feels the most rewarding?",
    text: "Pick anything you’re glad to spend on.",
    listLabel: "Rewards",
    words: "2 of 3",
    step: 2,
    next: "3.1",
    back: "2.1",
  },
};
/** Shown above the button when "Next" is pressed with nothing picked. */
export const PICK_MESSAGE = "Pick at least one to keep going";
