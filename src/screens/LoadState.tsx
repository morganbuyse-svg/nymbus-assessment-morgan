import "../styles/components.css";

interface LoadStateProps {
  status: "loading" | "failed";
  onRetry: () => void;
}

/** Loading and failure screen. Announces each state to screen readers. */
export function LoadState({ status, onRetry }: LoadStateProps) {
  return (
    <div className="load-state" data-testid="load-state">
      <div className="load-state__menu-row" data-part="menu-row" />
      {status === "loading" ? (
        <div className="load-state__body" role="status" aria-live="polite">
          <h1 className="load-state__heading">Getting your purchases</h1>
        </div>
      ) : (
        <div className="load-state__body" role="alert">
          <h1 className="load-state__heading">
            We couldn't load your purchases. Your ratings are safe.
          </h1>
          <div className="load-state__actions">
            <button type="button" className="button-primary" onClick={onRetry}>
              Try again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
