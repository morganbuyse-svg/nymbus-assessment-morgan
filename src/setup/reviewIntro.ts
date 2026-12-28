/**
 * The words on 4.2 (Ready to start), and the three spoken steps of 4.1.
 * Pure: no React, no storage, no network.
 */
import type { ImportState } from "./importMachine";
import { lastWeekHeading } from "./lastWeek";

export interface IntroCopy {
  /** The badge heading: "6 purchases last week". */
  heading: string;
  /** The count and the words under it on the badge. */
  badgeCount: string;
  badgeWords: string;
  /** The line under the badge: the question, or "Nothing to review yet". */
  question: string;
  /** The supporting line. */
  line: string;
  button: string;
}

const NUMBER_WORDS = ["", "one", "two", "three", "four", "five"] as const;

/** `count` is the Last_Week_Count. `setSize` is how many purchases the First review holds (0 to 5). */
export function introCopy(count: number, setSize: number): IntroCopy {
  const badgeCount = String(count);
  const badgeWords = count === 1 ? "purchase last week" : "purchases last week";
  const heading = lastWeekHeading(count);
  if (setSize <= 0) {
    return {
      heading,
      badgeCount,
      badgeWords,
      question: "Nothing to review yet",
      line: "New purchases will show up on your dashboard.",
      button: "See my dashboard",
    };
  }
  const line =
    setSize === 1
      ? "See one purchase, and decide if you\u2019d buy it again."
      : `See ${NUMBER_WORDS[Math.min(setSize, 5)]} purchases, one at a time, and decide if you\u2019d buy them again.`;
  return { heading, badgeCount, badgeWords, question: "Ready for your first review?", line, button: "Start my review" };
}

/** The three spoken steps of 4.1, in order. */
export const IMPORT_STEP_WORDS = ["Connecting your bank", "Getting your purchases", "Sorting them into types"] as const;

/** Which spoken step (1 to 3) the import is at. */
export function importStepNumber(state: ImportState): 1 | 2 | 3 {
  if (state.tag === "done") return 3;
  if (state.tag === "importing") return state.ready !== undefined ? 3 : 2;
  return 1;
}
