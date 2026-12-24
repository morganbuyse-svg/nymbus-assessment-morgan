import { usePurchases } from "./data/usePurchases";
import { AppFrame } from "./screens/AppFrame";
import { Dashboard } from "./screens/Dashboard";
import { LoadState } from "./screens/LoadState";
import { NiceJobScreen } from "./screens/NiceJobScreen";
import { ReviewScreen } from "./screens/ReviewScreen";
import { useReviewStore } from "./state/useReviewStore";

export function App() {
  const { status, purchases, retry } = usePurchases();
  const { state, dispatch, screen } = useReviewStore(purchases);
  return (
    <AppFrame>
      {status !== "ready" ? (
        <LoadState status={status} onRetry={retry} />
      ) : screen === "review" ? (
        <ReviewScreen state={state} dispatch={dispatch} purchases={purchases} />
      ) : screen === "nice-job" ? (
        <NiceJobScreen state={state} dispatch={dispatch} purchases={purchases} />
      ) : (
        <Dashboard state={state} dispatch={dispatch} purchases={purchases} />
      )}
    </AppFrame>
  );
}
