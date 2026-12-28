import { createContext, useContext, useRef, useState } from "react";
import { startOver } from "../../api/client";
import { clearDeviceData } from "../../setup/clearDevice";
import { failureMessage, runDelete } from "../../setup/deleteRunner";
import { Sheet } from "../../ui/Sheet";
import { ShredderPicture } from "../../ui/ShredderPicture";
import "../../styles/components.css";
import "../../styles/delete-sheet.css";
import type { SetupScreenProps } from "./types";

/** The shell provides this. It throws away all app state and shows screen 1.1 for a new person. */
export const ResetAppContext = createContext<() => void>(() => {});

/** Screen 3.8: "Delete everything?" A sheet over the dashboard. */
export function DeleteSheet({ navigate }: SetupScreenProps) {
  const reset = useContext(ResetAppContext);
  const runningRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (runningRef.current) return;
    navigate("dashboard");
  };

  const confirm = async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setError(null);
    const outcome = await runDelete({
      server: async () => (await startOver()).ok,
      device: () => {
        clearDeviceData();
        return true;
      },
    });
    if (outcome.kind === "done") {
      reset();
      return;
    }
    runningRef.current = false;
    setBusy(false);
    setError(failureMessage(outcome));
  };

  return (
    <>
      <Sheet title="Delete everything?" onClose={close} picture={<ShredderPicture />} testId="setup-screen-3.8">
        <p className="delete-sheet__text">
          This ends the bank connection and removes your purchases, categories and ratings. It can't be undone.
        </p>
        {error ? (
          <p className="delete-sheet__error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="button" className="button-primary" aria-busy={busy ? "true" : undefined} onClick={() => void confirm()}>
          {busy ? "Deleting…" : "Yes, delete my data"}
        </button>
        <button type="button" className="button-secondary" onClick={close}>
          Keep my data
        </button>
      </Sheet>
    </>
  );
}
