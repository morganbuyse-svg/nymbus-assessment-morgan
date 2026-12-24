import { useEffect, useMemo, useReducer, type Dispatch } from "react";
import { createReviewReducer } from "../domain/reducer";
import { currentScreen, ensureFirstReview } from "../domain/screen";
import { STORAGE_KEY, deserialize, initialState, serialize } from "../domain/storage";
import { savedDiscretionary } from "../setup/spendingTypes";
import type { Action, Purchase, ReviewState, Screen } from "../domain/types";

export interface ReviewStore {
  state: ReviewState;
  dispatch: Dispatch<Action>;
  screen: Screen;
  /** The saved spending types (or the fallback list) that drive the review. */
  discretionary: ReadonlySet<string>;
}

function restore(): ReviewState {
  try {
    return deserialize(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return initialState();
  }
}

/**
 * Owns the review state. Restores from localStorage on the first render, saves after
 * every change, and keeps working from memory if storage fails.
 * Starts the first review by itself once eligible purchases are present.
 */
export function useReviewStore(
  purchases: readonly Purchase[],
  options: { autoStart?: boolean; discretionary?: ReadonlySet<string> } = {},
): ReviewStore {
  const { autoStart = true } = options;
  const reducer = useMemo(() => createReviewReducer(purchases), [purchases]);
  const [state, dispatch] = useReducer(reducer, undefined, restore);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serialize(state));
    } catch {
      // Storage is full or blocked: carry on from memory.
    }
  }, [state]);

  const saved = useMemo(() => savedDiscretionary(), []);
  const discretionary = options.discretionary ?? saved;
  // The setup shell holds the first review back until the person leaves screen 09.
  const start = autoStart ? ensureFirstReview(state, purchases, discretionary) : null;
  useEffect(() => {
    if (start) dispatch(start);
  }, [start?.kind, state.review, state.firstReviewDone, state.niceJobPending, purchases]); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, dispatch, screen: currentScreen(state, purchases, discretionary), discretionary };
}
