/**
 * Runs "Delete everything" in order: the server step, then the browser step.
 * Plain TypeScript with no React, so tests drive it directly.
 * A call while one is running joins the run that is already going (Requirement 10.8).
 */
export type DeleteStep = () => Promise<boolean>;
export type DeleteOutcome = { kind: "done" } | { kind: "server-failed" } | { kind: "device-failed" };
export interface DeleteSteps {
  /** Ends the connection and the session. Resolves true when it worked. */
  server: DeleteStep;
  /** Clears the browser. Returns false, or throws, when the browser refuses. */
  device: () => boolean;
}
export const SERVER_FAILED = "We couldn't delete everything. Your data is still here, and nothing was lost. Try again.";
export const DEVICE_FAILED = "We removed your bank connection, but couldn't clear this device. Try again.";
/** The message to show for a failed outcome. */
export function failureMessage(outcome: DeleteOutcome): string | null {
  if (outcome.kind === "server-failed") return SERVER_FAILED;
  if (outcome.kind === "device-failed") return DEVICE_FAILED;
  return null;
}
let running: Promise<DeleteOutcome> | null = null;
export function runDelete(steps: DeleteSteps): Promise<DeleteOutcome> {
  if (running) return running;
  const run = (async (): Promise<DeleteOutcome> => {
    let serverOk = false;
    try {
      serverOk = await steps.server();
    } catch {
      serverOk = false;
    }
    if (!serverOk) return { kind: "server-failed" };
    try {
      return steps.device() ? { kind: "done" } : { kind: "device-failed" };
    } catch {
      return { kind: "device-failed" };
    }
  })();
  running = run;
  const release = () => {
    if (running === run) running = null;
  };
  void run.then(release, release);
  return run;
}
