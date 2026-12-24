import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { startOver } from "../../api/client";
import { clearSetupMemory } from "../../setup/record";
import { CrossIcon } from "../../ui/icons";
import "../../styles/components.css";
import "../../styles/settings-sheet.css";
import "../../styles/screen-19.css";
import type { SetupScreenProps } from "./types";

/** The shell provides this. It throws away all app state and shows screen 01 for a new person. */
export const ResetAppContext = createContext<() => void>(() => {});

const PREFIX = "worth-it/";

export const SERVER_FAILED = "We couldn't delete everything. Your data is still here, and nothing was lost. Try again.";
export const DEVICE_FAILED = "We removed your bank connection, but couldn't clear this device. Try again.";

/** Remove every key this app wrote. Throws if the browser refuses. */
export function clearDeviceData(): void {
  clearSetupMemory();
  if (typeof localStorage === "undefined") return;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key !== null && key.startsWith(PREFIX)) keys.push(key);
  }
  for (const key of keys) localStorage.removeItem(key);
}

const FOCUSABLE = "button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex='-1'])";

/** Screen 19: "Delete everything?" A sheet over the dashboard. */
export function Screen19({ navigate }: SetupScreenProps) {
  const reset = useContext(ResetAppContext);
  const sheetRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const runningRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const close = () => {
    if (runningRef.current) return;
    navigate("dashboard");
  };

  const confirm = async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setError(null);
    const result = await startOver();
    if (!result.ok) {
      runningRef.current = false;
      setBusy(false);
      setError(SERVER_FAILED);
      return;
    }
    try {
      clearDeviceData();
    } catch {
      runningRef.current = false;
      setBusy(false);
      setError(DEVICE_FAILED);
      return;
    }
    reset();
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const outside = !sheetRef.current?.contains(active);
    if (e.shiftKey && (active === first || active === headingRef.current || outside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || outside)) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="settings-overlay" data-testid="setup-screen-19" onKeyDown={onKeyDown}>
      <div
        className="settings-sheet screen-19"
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="screen-19-title"
      >
        <div className="settings-sheet__head">
          <h2 id="screen-19-title" ref={headingRef} tabIndex={-1}>
            Delete everything?
          </h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={close}>
            <CrossIcon size={20} />
          </button>
        </div>
        <p className="screen-19__text">
          This ends the bank connection and removes your purchases, categories and ratings. It can't be undone.
        </p>
        {error ? (
          <p className="screen-19__error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="screen-19__buttons">
          <button type="button" className="button-primary" aria-busy={busy ? "true" : undefined} onClick={() => void confirm()}>
            {busy ? "Deleting…" : "Yes, delete my data"}
          </button>
          <button type="button" className="button-secondary" onClick={close}>
            Keep my data
          </button>
        </div>
      </div>
    </div>
  );
}
