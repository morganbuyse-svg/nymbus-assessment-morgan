/**
 * The contract every setup screen receives. Screens 1.1 to 1.3, 2.1, 2.2, 3.x, 4.1, 4.2, 19 to 22, 25, 26
 * and Settings are all rendered with these same props, so later tasks only fill
 * in the body of their component and never change this shape.
 */
import type { ImportState } from "../../setup/importMachine";
import type { NoSourceNotice } from "../../setup/noSource";
import type { SetupRecord } from "../../setup/record";
import type { ScreenId } from "../../setup/route";

export type SetupScreenId =
  | "1.1" | "1.2" | "1.3" | "2.1" | "2.2" | "3.1" | "4.1" | "4.2"
  | "3.8" | "3.2" | "3.3" | "3.4" | "3.5" | "3.6" | "settings";

/** Everything `navigate` can open: a setup screen, or one of the review spec's screens. */
export type ShellScreen = SetupScreenId | ScreenId;

export const SETUP_SCREEN_IDS: readonly SetupScreenId[] = [
  "1.1", "1.2", "1.3", "2.1", "2.2", "3.1", "4.1", "4.2",
  "3.8", "3.2", "3.3", "3.4", "3.5", "3.6", "settings",
];

/** What a screen may ask the import machine to do. The shell adds the clock. */
export type ScreenImportEvent = { t: "choose-bank" } | { t: "choose-sample" } | { t: "retry" };

export interface SetupScreenProps {
  record: SetupRecord;
  /** Change the setup record. The shell saves it. */
  updateRecord(update: (record: SetupRecord) => SetupRecord): void;
  /** Open a screen. `null` goes back to the screen the record points to. */
  navigate(screen: ShellScreen | null): void;
  importState: ImportState;
  dispatchImport(event: ScreenImportEvent): void;
  bankAvailable: boolean;
  /** Set on screen 07 after the server forgot a Bank connection (Requirement 12, criteria 17 to 20). */
  notice: NoSourceNotice | null;
  /** How many purchases the First review would hold (0 to 5). Left out while purchases load. */
  firstReviewSize?: number;
  /** Let the first review begin (4.2's button). */
  startFirstReview(): void;
}
