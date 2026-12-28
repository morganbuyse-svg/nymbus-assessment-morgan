import { useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch } from "react";
import { categoryLabel } from "../domain/categories";
import { pullToward, shapeTransform } from "../domain/drag";
import { progress } from "../domain/progress";
import { monthLine, sessionFill, sessionWords, stepWords } from "../domain/reviewPosition";
import { formatMoney } from "../domain/money";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/components.css";
import "../styles/review.css";
import { BackIcon } from "../ui/icons";
import { IconButton, QuietPill } from "../ui/Buttons";
import { MenuRow } from "../ui/MenuRow";
import { ProgressBar } from "../ui/ProgressBar";
import { LeaveOutPill, RatingButton, RatingButtons } from "../ui/RatingButtons";
import { prefersReducedMotion, useReducedMotion } from "../ui/useReducedMotion";
import { CardFace, EXIT_FALLBACK_MS, formatDate, GreyCard, LeavingCard, SHRED_FALLBACK_MS, Shredder, type Leaving } from "./review/LeavingCard";
import { clamp01, DRAG_START, GREY_DISTANCE, LABEL_DISTANCE, useCardDrag } from "./review/useCardDrag";
import { useSwipeHint } from "./review/useSwipeHint";

interface ReviewScreenProps {
  state: ReviewState;
  dispatch: Dispatch<Action>;
  purchases: readonly Purchase[];
}

const RATING_WORDS: Record<Rating, string> = {
  "worth-it": "worth it",
  "not-worth-it": "not worth it",
  "left-out": "left out",
};

const KEY_RATINGS: Record<string, Rating> = {
  ArrowRight: "worth-it",
  ArrowLeft: "not-worth-it",
  ArrowDown: "left-out",
};

export { EXIT_FALLBACK_MS, SHRED_FALLBACK_MS, formatDate };

/** 4.3 to 4.5 (First review) and 6.1 to 6.3 (Later review): one purchase at a time, rated by swipe, tile or arrow key. */
export function ReviewScreen({ state, dispatch, purchases }: ReviewScreenProps) {
  const { review, ratings } = state;
  const byId = useMemo(() => new Map(purchases.map((p) => [p.id, p])), [purchases]);
  const [announcement, setAnnouncement] = useState("");
  const reduced = useReducedMotion();
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const leaveCount = useRef(0);

  const info = review ? progress(review, purchases, ratings) : null;
  const current = info?.current ? byId.get(info.current) : undefined;
  const nextId =
    review && info?.current
      ? review.ids.slice(review.ids.indexOf(info.current) + 1).find((id) => byId.has(id) && !Object.hasOwn(ratings, id))
      : undefined;
  const next = nextId ? byId.get(nextId) : undefined;
  const ratedCount = review?.rated?.length ?? 0;
  const later = review?.kind === "later";

  // The latest values for the key listener, so it is added once.
  const latest = useRef({ current, dispatch });
  latest.current = { current, dispatch };
  const startLeavingRef = useRef<(card: Purchase, rating: Rating) => void>(() => {});

  // Fallback: jsdom and some browsers never fire animationend, so the leaving copy always goes.
  useEffect(() => {
    if (!leaving) return;
    const ms = leaving.rating === "left-out" ? SHRED_FALLBACK_MS : EXIT_FALLBACK_MS;
    const timer = window.setTimeout(() => setLeaving(null), ms);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const startLeaving = (card: Purchase, rating: Rating, from?: { dx: number; dy: number }) => {
    if (prefersReducedMotion()) return;
    leaveCount.current += 1;
    setLeaving({ key: leaveCount.current, purchase: card, rating, dx: from?.dx ?? 0, dy: from?.dy ?? 0 });
  };
  startLeavingRef.current = (card, rating) => startLeaving(card, rating);

  const rate = (rating: Rating, from?: { dx: number; dy: number }) => {
    if (!current) return;
    startLeaving(current, rating, from);
    dispatch({ type: "rate", rating });
    setAnnouncement(`${current.store}, ${RATING_WORDS[rating]}`);
  };
  const { drag, handlers, reset: resetDrag } = useCardDrag(rate);

  const back = () => {
    const lastId = review?.rated?.[ratedCount - 1];
    const purchase = lastId ? byId.get(lastId) : undefined;
    setLeaving(null);
    resetDrag();
    dispatch({ type: "back" });
    if (ratedCount > 0) setAnnouncement(purchase ? `${purchase.store}, rating undone` : "Rating undone");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const rating = KEY_RATINGS[e.key];
      if (!rating || e.repeat || e.defaultPrevented) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      // A focused control outside the card and rating areas keeps its own arrow keys.
      const control = target?.closest("button, a, [role='button'], select, summary");
      if (control && !control.closest("[data-card-area]")) return;
      const { current: card, dispatch: send } = latest.current;
      if (!card) return;
      e.preventDefault();
      startLeavingRef.current(card, rating);
      send({ type: "rate", rating });
      setAnnouncement(`${card.store}, ${RATING_WORDS[rating]}`);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Move focus to a new current card when it appears (on open and after each change).
  const cardRef = useRef<HTMLDivElement>(null);
  const currentId = current?.id;
  useEffect(() => {
    if (currentId) cardRef.current?.focus();
  }, [currentId]);

  const hintPlaying = useSwipeHint({
    eligible: !!current && review?.kind === "first" && ratedCount === 0 && !state.hintSeen && !reduced,
    onSeen: () => dispatch({ type: "hintSeen" }),
  });

  if (!review || !info || !current) return null;

  const { dx, dy, active } = drag;
  const horizontal = Math.abs(dx) >= dy;
  const down = !horizontal ? clamp01(dy / GREY_DISTANCE) : 0;
  const labels = {
    worthIt: horizontal && dx > 0 ? clamp01(dx / LABEL_DISTANCE) : 0,
    notWorthIt: horizontal && dx < 0 ? clamp01(-dx / LABEL_DISTANCE) : 0,
    leaveOut: 0,
  };
  const pull = active ? pullToward(dx, dy) : { worthIt: 0, notWorthIt: 0 };
  const movedCard = dx !== 0 || dy !== 0;
  const leavingOut = !reduced && leaving?.rating === "left-out";

  const cardStyle: CSSProperties | undefined = movedCard
    ? { transform: `translate(${dx}px, ${dy}px) rotate(${(dx / 18).toFixed(1)}deg)` }
    : undefined;
  const shapeStyle: CSSProperties | undefined = movedCard ? { transform: shapeTransform(dx, dy) } : undefined;

  const backLabel = later && ratedCount === 0 ? "Back to dashboard" : ratedCount === 0 ? "Back to last week" : "Back to the last purchase";
  const backButton = (
    <IconButton label={backLabel} onClick={back}>
      <BackIcon size={20} />
    </IconButton>
  );
  const label = categoryLabel(current.category);

  return (
    <div className={hintPlaying ? "review review--hint" : "review"} data-testid="review-screen">
      <div className="review__header">
        <MenuRow
          left={backButton}
          right={later ? <QuietPill onClick={() => dispatch({ type: "done" })}>Done</QuietPill> : undefined}
        >
          {later ? (
            <ProgressBar
              steps="continuous"
              current={sessionFill(info.reviewedCount, info.total) * 100}
              label={sessionWords(info.reviewedCount, info.total)}
            />
          ) : (
            <ProgressBar
              steps={info.total}
              current={info.position}
              currentFill={0.5}
              words={`${info.position} of ${info.total}`}
              ariaLabel={stepWords(info.position, info.total)}
            />
          )}
        </MenuRow>
        <h1 className="review__heading">Would you buy it again?</h1>
        {later ? (
          <p className="review__support" aria-live="polite">
            {monthLine(current.date, info.position, info.total)}
          </p>
        ) : (
          <p className="review__support">Swipe the card, or use the buttons</p>
        )}
      </div>
      <div className="review__stack" data-card-area>
        {next ? (
          <div className="review-card review-card--next" aria-hidden="true">
            <CardFace purchase={next} />
          </div>
        ) : null}
        <div
          key={current.id}
          ref={cardRef}
          className={active ? "review-card review-card--current review-card--dragging" : "review-card review-card--current"}
          style={cardStyle}
          tabIndex={0}
          role="group"
          aria-label={`${current.store}, ${formatMoney(current.amount)}, ${label}. Right arrow for worth it, left arrow for not worth it, down arrow to leave out.`}
          {...handlers}
        >
          <CardFace purchase={current} labels={labels} shapeStyle={shapeStyle} popShape={!reduced} />
          {down > 0 ? <GreyCard purchase={current} opacity={down} shapeStyle={shapeStyle} /> : null}
        </div>
        {down > 0 && !reduced ? (
          <div className="review-shredder" aria-hidden="true" data-testid="review-shredder">
            <Shredder open={down} />
          </div>
        ) : null}
        {leaving && !reduced ? (
          <LeavingCard
            key={`leaving-${leaving.key}`}
            leaving={leaving}
            onDone={() => setLeaving((now) => (now?.key === leaving.key ? null : now))}
          />
        ) : null}
      </div>
      <div
        className={leavingOut ? "review__controls review__controls--hidden" : down > 0 ? "review__controls review__controls--following" : "review__controls"}
        style={down > 0 && !leavingOut ? { opacity: 1 - down } : undefined}
        data-card-area
      >
        <RatingButtons>
          <RatingButton rating="not-worth-it" pull={pull.notWorthIt} onClick={() => rate("not-worth-it")} />
          <RatingButton rating="worth-it" pull={pull.worthIt} onClick={() => rate("worth-it")} />
        </RatingButtons>
        <div className="review__pill-row">
          <span />
          <LeaveOutPill dragged={active && dy > Math.abs(dx) && dy >= DRAG_START} onClick={() => rate("left-out")} />
          <span />
        </div>
      </div>
      <div className="visually-hidden" aria-live="polite" data-testid="review-live-region">
        {announcement}
      </div>
    </div>
  );
}
