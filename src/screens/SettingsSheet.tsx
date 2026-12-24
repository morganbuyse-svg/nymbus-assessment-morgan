import { createContext, useContext, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CrossIcon } from "../ui/icons";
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

const ROWS: readonly { choice: SettingsChoice; label: string }[] = [
  { choice: "values", label: "Change my values" },
  { choice: "spending-types", label: "Change my spending types" },
  { choice: "start-over", label: "Start over" },
];

const FOCUSABLE = "button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex='-1'])";

/**
 * The Settings sheet: rises from the bottom over a dark overlay. Focus moves in on open, stays
 * inside while open, and goes back to whatever opened it on close.
 */
export function SettingsSheet({ onChoose, onClose }: SettingsSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !sheetRef.current?.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !sheetRef.current?.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="settings-overlay" data-testid="settings-overlay" onKeyDown={onKeyDown}>
      <div
        className="settings-sheet"
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-sheet-title"
        data-testid="settings-sheet"
      >
        <div className="settings-sheet__head">
          <h2 id="settings-sheet-title">Settings</h2>
          <button type="button" className="icon-button" aria-label="Close" ref={closeRef} onClick={onClose}>
            <CrossIcon size={20} />
          </button>
        </div>
        <ul className="settings-sheet__rows">
          {ROWS.map(({ choice, label }) => (
            <li key={choice}>
              <button type="button" className="settings-sheet__row" onClick={() => onChoose(choice)}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
