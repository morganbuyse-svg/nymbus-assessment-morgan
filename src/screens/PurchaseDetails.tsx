import { useEffect, type Dispatch } from "react";
import { formatMoney, type GaugePiece } from "../domain/stats";
import type { Action, Purchase, Rating } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/components.css";
import "../styles/purchase-details.css";
import { BackIcon, NextIcon } from "../ui/icons";

interface PurchaseDetailsProps {
  /** Pieces in gauge order. */
  pieces: readonly GaugePiece[];
  purchases: ReadonlyMap<string, Purchase>;
  selectedId: string | null;
  dispatch: Dispatch<Action>;
}

const PANEL_ID = "purchase-details";

/**
 * The "Purchase details" button and, when open, the card for the selected purchase.
 * Open means a gauge piece is selected, so sliding the gauge and pressing the button agree.
 */
export function PurchaseDetails({ pieces, purchases, selectedId, dispatch }: PurchaseDetailsProps) {
  const index = pieces.findIndex((p) => p.id === selectedId);
  const piece = index >= 0 ? pieces[index] : undefined;
  const purchase = piece ? purchases.get(piece.id) : undefined;
  const open = Boolean(piece && purchase);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey) return;
      dispatch({ type: "close" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dispatch]);

  if (pieces.length === 0) return null;

  const toggle = () => {
    if (open) dispatch({ type: "close" });
    else dispatch({ type: "select", id: pieces[0].id });
  };
  /** Kiro's choice: previous and next wrap around, so neither button is ever disabled. */
  const step = (by: number) => {
    const next = pieces[(index + by + pieces.length) % pieces.length];
    dispatch({ type: "select", id: next.id });
  };

  const rating: Rating | undefined = piece?.rating;
  const worthIt = rating === "worth-it";
  const flipTo: Rating = worthIt ? "not-worth-it" : "worth-it";

  return (
    <>
      <button
        type="button"
        className="button-tertiary purchase-details__toggle"
        aria-expanded={open}
        aria-controls={PANEL_ID}
        onClick={toggle}
      >
        <span className="purchase-details__label">Purchase details</span>
        <span className="purchase-details__chevron" aria-hidden="true">
          <NextIcon size={16} strokeWidth={2.5} />
        </span>
      </button>
      <div id={PANEL_ID} className={open ? "purchase-details motion-once" : undefined} hidden={!open}>
        {open && piece && purchase && (
          <>
            <span className="purchase-details__caret" aria-hidden="true" />
            <div className="purchase-details__row">
              <button type="button" className="icon-button" aria-label="Previous purchase" onClick={() => step(-1)}>
                <BackIcon size={20} strokeWidth={2.5} />
              </button>
              <div className="purchase-details__info" aria-live="polite">
                <span className="purchase-details__store">{purchase.store}</span>
                <span className="purchase-details__amount">
                  {formatMoney(purchase.amount)} · {worthIt ? "worth it" : "not worth it"}
                </span>
              </div>
              <button type="button" className="icon-button" aria-label="Next purchase" onClick={() => step(1)}>
                <NextIcon size={20} strokeWidth={2.5} />
              </button>
            </div>
            <button
              type="button"
              className="button-secondary purchase-details__mark"
              onClick={() => dispatch({ type: "changeRating", id: piece.id, rating: flipTo })}
            >
              {worthIt ? "Mark not worth it" : "Mark worth it"}
            </button>
          </>
        )}
      </div>
    </>
  );
}
