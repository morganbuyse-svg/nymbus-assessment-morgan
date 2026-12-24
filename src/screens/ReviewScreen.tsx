import { useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import { categoryLabel, categoryToken } from "../domain/categories";
import { progress } from "../domain/progress";
import { formatMoney } from "../domain/stats";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import "../styles/components.css";
import "../styles/review.css";
import { BackIcon, CheckIcon, CrossIcon, LeaveOutIcon, UndoIcon } from "../ui/icons";
import { CategoryShape } from "../ui/CategoryShape";
import { MenuRow } from "../ui/MenuRow";
import { Tag } from "../ui/Tag";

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

/** Categories whose color needs white text. */
const LIGHT_TEXT = new Set(["subscriptions", "utilities"]);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-21" as "Mon, Dec 21". Read as a calendar date, so the time zone can't shift it. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const weekday = DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${MONTHS[month - 1]} ${day}`;
}

interface CardProps {
  purchase: Purchase;
  kind: "current" | "next";
}

function ReviewCard({ purchase, kind }: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const current = kind === "current";
  // Move focus to a new current card when it appears (on open and after each change).
  useEffect(() => {
    if (current) ref.current?.focus();
  }, [current, purchase.id]);

  const classes = [
    "review-card",
    current ? "review-card--current" : "review-card--next",
    LIGHT_TEXT.has(purchase.category) ? "review-card--light-text" : "",
  ].join(" ");
  const label = categoryLabel(purchase.category);
  const body = (
    <>
      <span className="review-card__sheen" aria-hidden="true" />
      <span className="review-card__shape" aria-hidden="true">
        <CategoryShape category={purchase.category} />
      </span>
      <div className="review-card__top">
        <span className="review-card__category">{label}</span>
      </div>
      <div className="review-card__spacer" />
      <div className="review-card__bottom">
        <span className="review-card__store">{purchase.store}</span>
        <span className="review-card__amount">{formatMoney(purchase.amount)}</span>
        <span className="review-card__meta">
          {formatDate(purchase.date)} · Card {purchase.account}
        </span>
      </div>
    </>
  );
  const style = { "--card-color": `var(${categoryToken(purchase.category)})` } as React.CSSProperties;
  if (!current) {
    return (
      <div className={classes} style={style} aria-hidden="true">
        {body}
      </div>
    );
  }
  return (
    <div
      ref={ref}
      className={classes}
      style={style}
      tabIndex={0}
      role="group"
      aria-label={`${purchase.store}, ${formatMoney(purchase.amount)}, ${label}. Right arrow for worth it, left arrow for not worth it, down arrow to leave out.`}
    >
      {body}
    </div>
  );
}

/** Screen 10: one purchase at a time, rated by buttons or arrow keys. */
export function ReviewScreen({ state, dispatch, purchases }: ReviewScreenProps) {
  const { review, ratings } = state;
  const byId = useMemo(() => new Map(purchases.map((p) => [p.id, p])), [purchases]);
  const [announcement, setAnnouncement] = useState("");

  const info = review ? progress(review, purchases, ratings) : null;
  const current = info?.current ? byId.get(info.current) : undefined;
  const nextId = review && info?.current
    ? review.ids
        .slice(review.ids.indexOf(info.current) + 1)
        .find((id) => byId.has(id) && !Object.hasOwn(ratings, id))
    : undefined;
  const next = nextId ? byId.get(nextId) : undefined;
  const canUndo = (review?.rated?.length ?? 0) > 0;

  // The latest values for the key listener, so it is added once.
  const latest = useRef({ current, dispatch });
  latest.current = { current, dispatch };

  const rate = (rating: Rating) => {
    if (!current) return;
    dispatch({ type: "rate", rating });
    setAnnouncement(`${current.store}, ${RATING_WORDS[rating]}`);
  };
  const undo = () => {
    const lastId = review?.rated?.[review.rated.length - 1];
    const purchase = lastId ? byId.get(lastId) : undefined;
    dispatch({ type: "undo" });
    setAnnouncement(purchase ? `${purchase.store}, rating undone` : "Rating undone");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const rating = KEY_RATINGS[e.key];
      if (!rating || e.repeat || e.defaultPrevented) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      const { current: card, dispatch: send } = latest.current;
      if (!card) return;
      e.preventDefault();
      send({ type: "rate", rating });
      setAnnouncement(`${card.store}, ${RATING_WORDS[rating]}`);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!review || !info || !current) return null;

  const back = review.kind === "later" ? (
    <button
      type="button"
      className="icon-button"
      aria-label="Back to dashboard"
      onClick={() => dispatch({ type: "back" })}
    >
      <BackIcon />
    </button>
  ) : null;

  return (
    <div className="review" data-testid="review-screen">
      <MenuRow left={back} />
      <div className="review__header">
        <Tag>
          {info.position} of {info.total}
        </Tag>
        <h1 className="review__heading">Would you buy it again?</h1>
      </div>
      <div className="review__steps" aria-hidden="true">
        {Array.from({ length: info.total }, (_, i) => (
          <span
            key={i}
            className={i < info.reviewedCount ? "review__step review__step--done" : "review__step"}
          />
        ))}
      </div>
      <div className="review__stack">
        {next ? <ReviewCard key={next.id} purchase={next} kind="next" /> : null}
        <ReviewCard key={current.id} purchase={current} kind="current" />
      </div>
      <div className="review__buttons">
        <button type="button" className="rating-button rating-button--not-worth-it" onClick={() => rate("not-worth-it")}>
          <CrossIcon size={22} strokeWidth={2.5} />
          Not worth it
        </button>
        <button type="button" className="rating-button rating-button--leave-out" onClick={() => rate("left-out")}>
          <LeaveOutIcon size={20} />
          Leave out
        </button>
        <button type="button" className="rating-button rating-button--worth-it" onClick={() => rate("worth-it")}>
          <CheckIcon size={22} strokeWidth={2.5} />
          Worth it
        </button>
      </div>
      <div className="review__aside">
        {canUndo ? (
          <button type="button" className="review__undo" onClick={undo}>
            <UndoIcon size={18} />
            Undo last
          </button>
        ) : (
          <span className="review__hint">Swipe the card, or use the buttons</span>
        )}
      </div>
      <div className="visually-hidden" aria-live="polite" data-testid="review-live-region">
        {announcement}
      </div>
    </div>
  );
}
