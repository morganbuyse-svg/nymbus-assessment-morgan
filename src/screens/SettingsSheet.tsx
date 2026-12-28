import { createContext, useContext } from "react";
import { Sheet } from "../ui/Sheet";
import "../styles/components.css";
import "../styles/settings-sheet.css";

/** App provides this so any screen can open the sheet (task 11.10 uses it from the Dashboard menu row). */
export const OpenSettingsContext = createContext<() => void>(() => {});
export const useOpenSettings = () => useContext(OpenSettingsContext);

/** The 44px button that opens the Settings sheet. Task 11.10 places it in the Dashboard menu row. */
export function SettingsButton({ onOpen }: { onOpen(): void }) {
  return (
    <button type="button" className="icon-button settings-button" aria-label="Settings" aria-haspopup="dialog" onClick={onOpen}>
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  );
}

export type SettingsChoice = "values" | "spending-types" | "start-over";

interface SettingsSheetProps {
  onChoose(choice: SettingsChoice): void;
  onClose(): void;
}

/**
 * The rows for changing values and spending types are hidden until Onboarding Requirement 6 comes back,
 * so no row opens a screen that is not there. Their choices stay in the type for that day.
 */
const ROWS: readonly { choice: SettingsChoice; label: string }[] = [
  { choice: "start-over", label: "Start over" },
];

/** The Settings sheet, built on the shared Sheet. */
export function SettingsSheet({ onChoose, onClose }: SettingsSheetProps) {
  return (
    <Sheet title="Settings" onClose={onClose}>
      <ul className="settings-sheet__rows">
        {ROWS.map(({ choice, label }) => (
          <li key={choice}>
            <button type="button" className="settings-sheet__row" onClick={() => onChoose(choice)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
