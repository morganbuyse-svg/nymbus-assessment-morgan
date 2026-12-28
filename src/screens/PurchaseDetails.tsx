import { useEffect, useRef, useState, type Dispatch } from "react";
import type { Action, Purchase, Rating } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/purchase-details.css";
import { DetailRows } from "../ui/DetailRows";
import { PurchaseDetailsTop } from "../ui/PurchaseDetailsTop";
import { formatLongDate } from "../ui/purchaseFormat";
import { LeaveOutPill, RatingButton, RatingButtons } from "../ui/RatingButtons";
interface PurchaseDetailsProps {
  purchase: Purchase;
  /** The saved Rating, or undefined when the purchase waits to be rated. */
  rating: Rating | undefined;
  dispatch: Dispatch<Action>;
  /** Back to the Dashboard. The Dashboard restores scroll and focus. */
  onBack: () => void;
}
const SPOKEN: Record<"worth-it" | "not-worth-it", string> = {
  "worth-it": "Changed to worth it",
  "not-worth-it": "Changed to not worth it",
};
/**
 * Screen 5.4: one purchase, with the two rating tiles. It slides in over the Dashboard (the slide is
 * switched off by the global reduced motion guard). The category can't be changed here.
 */
export function PurchaseDetails({ purchase, rating, dispatch, onBack }: PurchaseDetailsProps) {
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLDivElement>(null);
  // Focus goes to Back when the page opens, so keyboard and screen reader people start at the top.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".details-top__back")?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.ctrlKey && !e.metaKey && !e.altKey) onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);
  const tap = (tile: "worth-it" | "not-worth-it") => {
    if (rating === tile) {
      dispatch({ type: "clearRating", id: purchase.id });
      setAnnouncement("Rating cleared. This purchase is waiting to be rated again");
    } else {
      dispatch({ type: "changeRating", id: purchase.id, rating: tile });
      setAnnouncement(SPOKEN[tile]);
    }
  };
  const leaveOut = () => {
    dispatch({ type: "leaveOut", id: purchase.id });
    setAnnouncement("Left out. This purchase is not in your numbers");
  };
  return (
    <div
      ref={root}
      className="purchase-details motion-once"
      role="dialog"
      aria-modal="true"
      aria-label="Purchase details"
      data-testid="purchase-details"
    >
      <PurchaseDetailsTop purchase={purchase} onBack={onBack} />
      <div className="purchase-details__body">
        <section>
          <h2 className="purchase-details__question">Would you buy it again?</h2>
          <RatingButtons>
            <RatingButton rating="not-worth-it" chosen={rating === "not-worth-it"} onClick={() => tap("not-worth-it")} />
            <RatingButton rating="worth-it" chosen={rating === "worth-it"} onClick={() => tap("worth-it")} />
          </RatingButtons>
          <div className="purchase-details__leave">
            <LeaveOutPill pressed={rating === "left-out"} onClick={leaveOut} />
          </div>
        </section>
        <DetailRows
          rows={[
            { label: "Date", value: formatLongDate(purchase.date) },
            { label: "Card", value: purchase.account },
            { label: "Status", value: purchase.pending ? "Pending" : "Cleared" },
          ]}
        />
      </div>
      <div className="visually-hidden" aria-live="polite" role="status">
        {announcement}
      </div>
    </div>
  );
}
