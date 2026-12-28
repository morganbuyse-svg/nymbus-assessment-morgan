import { useEffect, useMemo, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent } from "react";
import { categoryLabel, categoryToken } from "../domain/categories";
import { classifyDrag, shapeTransform } from "../domain/drag";
import { progress } from "../domain/progress";
import { formatMoney } from "../domain/stats";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/components.css";
import "../styles/review.css";
import { useReducedMotion, prefersReducedMotion } from "../ui/useReducedMotion";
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

/** A card that was just rated and is on its way out. */
interface Leaving {
  key: number;
  purchase: Purchase;
  rating: Rating;
  dx: number;
  dy: number;
}

interface CardProps {
  purchase: Purchase;
  kind: "current" | "next" | "leaving";
  onRate?: (rating: Rating, from?: { dx: number; dy: number }) => void;
  /** For a leaving card: the rating and where the card was let go. */
  leaving?: Leaving;
  /** Pop the shape in, then swell it twice. Off under reduced motion. */
  popShape?: boolean;
  onExitEnd?: () => void;
}

/** Paper clippings for the shredder: fixed numbers, so each leave out looks the same. */
const CLIPPING_COUNT = 22;
const CLIPPINGS = Array.from({ length: CLIPPING_COUNT }, (_, i) => {
  const r = (n: number) => (((i + 1) * n * 9301 + 49297) % 233280) / 233280;
  return {
    left: 8 + (i / (CLIPPING_COUNT - 1)) * 84,
    driftX: Math.round((r(7) - 0.5) * 120),
    popHeight: Math.round(50 + r(11) * 110),
    tilt: Math.round((r(13) - 0.5) * 720),
    delay: Math.round(r(17) * 280),
    size: Math.round(9 + r(19) * 9),
    light: i % 3 === 0,
  };
});

/** Exit length and fallback timers (ms) are in review.css; keep these in step with the tokens. */
export const EXIT_FALLBACK_MS = 600;
export const SHRED_FALLBACK_MS = 1600;

function Clippings() {
  return (
    <div className="review-clippings" aria-hidden="true" data-testid="review-clippings">
      {CLIPPINGS.map((c, i) => (
        <span
          key={i}
          className={c.light ? "review-clipping review-clipping--light" : "review-clipping"}
          style={
            {
              left: `${c.left}%`,
              width: `${c.size}px`,
              height: `${Math.round(c.size * 1.6)}px`,
              "--drift-x": `${c.driftX}px`,
              "--pop-height": `${c.popHeight}px`,
              "--tilt": `${c.tilt}deg`,
              animationDelay: `${c.delay}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Pointer movement under this many px is a tap, not a drag. */
const DRAG_START = 6;
/** Distance down over which the card turns fully grey. */
const GREY_DISTANCE = 70;
/** Distance sideways at which a rating label is fully shown. */
const LABEL_DISTANCE = 80;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
function ReviewCard({ purchase, kind, onRate, leaving, popShape, onExitEnd }: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [dragPos, setDrag] = useState<{ dx: number; dy: number; active: boolean }>({ dx: 0, dy: 0, active: false });
  const pos = leaving ? { dx: leaving.dx, dy: leaving.dy, active: false } : dragPos;
  const current = kind === "current";
  const isLeaving = kind === "leaving";
  // Move focus to a new current card when it appears (on open and after each change).
  useEffect(() => {
    if (current) ref.current?.focus();
  }, [current, purchase.id]);

  const classes = [
    "review-card",
    current ? "review-card--current" : isLeaving ? "review-card--leaving" : "review-card--next",
    LIGHT_TEXT.has(purchase.category) ? "review-card--light-text" : "",
  ].join(" ");
  const { dx, dy, active } = pos;
  const horizontal = Math.abs(dx) >= dy;
  const rated = leaving?.rating;
  // A card leaving by button or key was never dragged, so its chosen label shows in full.
  const down = rated === "left-out" ? 1 : !horizontal ? clamp01(dy / GREY_DISTANCE) : 0;
  const worthOpacity = rated === "worth-it" ? 1 : horizontal && dx > 0 ? clamp01(dx / LABEL_DISTANCE) : 0;
  const notWorthOpacity = rated === "not-worth-it" ? 1 : horizontal && dx < 0 ? clamp01(-dx / LABEL_DISTANCE) : 0;
  const label = categoryLabel(purchase.category);
  const body = (
    <>
      <span className="review-card__sheen" aria-hidden="true" />
      <span
        className="review-card__shape"
        aria-hidden="true"
        style={active || dx !== 0 || dy !== 0 ? { transform: shapeTransform(dx, dy) } : undefined}
      >
        <span className={popShape ? "review-card__shape-motion motion-once" : undefined}>
          <CategoryShape category={purchase.category} />
        </span>
      </span>
      <div className="review-card__top">
        <span className="review-card__category">{label}</span>
      </div>
      <div className="review-card__spacer" />
      <div className="review-card__bottom">
        <span className="review-card__store">{purchase.store}</span>
        <span className="review-card__amount">{formatMoney(purchase.amount)}</span>
        <span className="review-card__meta">
          {formatDate(purchase.date)}
          {/^••.{2}$/u.test(purchase.account) ? ` · Card ${purchase.account}` : ""}
        </span>
      </div>
      {current || isLeaving ? (
        <>
          <span className="review-card__label review-card__label--worth-it" aria-hidden="true" style={{ opacity: worthOpacity }}>
            <CheckIcon size={24} strokeWidth={3} />
            Worth it
          </span>
          <span className="review-card__label review-card__label--not-worth-it" aria-hidden="true" style={{ opacity: notWorthOpacity }}>
            <CrossIcon size={24} strokeWidth={3} />
            Not worth it
          </span>
          <span className="review-card__label review-card__label--leave-out" aria-hidden="true" style={{ opacity: down }}>
            <LeaveOutIcon size={24} strokeWidth={3} />
            Leave out
          </span>
        </>
      ) : null}
    </>
  );
  const style = { "--card-color": `var(${categoryToken(purchase.category)})` } as React.CSSProperties;
  if (isLeaving && leaving) {
    const shred = leaving.rating === "left-out";
    const side = leaving.rating === "worth-it" ? 1 : -1;
    const moving: React.CSSProperties = {
      ...style,
      transform: `translate(${leaving.dx}px, ${leaving.dy}px) rotate(${(leaving.dx / 20).toFixed(1)}deg)`,
      "--exit-x": `${leaving.dx + side * 520}px`,
      "--exit-rot": `${side * 18}deg`,
    } as React.CSSProperties;
    const onEnd = (e: React.AnimationEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) onExitEnd?.();
    };
    if (shred) {
      return (
        <div className="review-leaving review-leaving--shred" aria-hidden="true" data-testid="review-leaving">
          <div className="shred-mask review-leaving__mask">
            <div className="review-leaving__inner">
              <div
                className={`${classes} review-card--shredding motion-once`}
                style={{ ...style, transform: `translate(0px, ${Math.max(0, leaving.dy)}px)` }}
                onAnimationEnd={onEnd}
              >
                {body}
              </div>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="review-leaving" aria-hidden="true" data-testid="review-leaving">
        <div
          className={`${classes} review-card--exiting motion-once`}
          style={moving}
          onAnimationEnd={onEnd}
        >
          {body}
        </div>
      </div>
    );
  }
  if (!current) {
    return (
      <div className={classes} style={style} aria-hidden="true">
        {body}
      </div>
    );
  }
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const from = start.current;
    if (!from || from.id !== e.pointerId) return;
    const mx = e.clientX - from.x;
    const my = e.clientY - from.y;
    if (!active) {
      if (Math.hypot(mx, my) < DRAG_START) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    setDrag({ dx: mx, dy: my, active: true });
  };
  const finish = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const from = start.current;
    if (!from || from.id !== e.pointerId) return;
    start.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!active) return;
    const rating = cancelled ? null : classifyDrag(e.clientX - from.x, e.clientY - from.y);
    if (rating && onRate) {
      onRate(rating, { dx: e.clientX - from.x, dy: e.clientY - from.y });
    } else {
      setDrag({ dx: 0, dy: 0, active: false });
    }
  };
  const moved = dx !== 0 || dy !== 0;
  const dragStyle: React.CSSProperties = {
    ...style,
    ...(moved
      ? {
          transform: `translate(${dx}px, ${dy}px) rotate(${(dx / 20).toFixed(1)}deg)`,
          filter: down > 0 ? `grayscale(${down})` : undefined,
        }
      : null),
  };
  return (
    <div
      ref={ref}
      className={active ? `${classes} review-card--dragging` : classes}
      style={dragStyle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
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
  const reduced = useReducedMotion();
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const leaveCount = useRef(0);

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
  const startLeavingRef = useRef<(card: Purchase, rating: Rating) => void>(() => {});
  startLeavingRef.current = (card, rating) => startLeaving(card, rating);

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

  const rate = (rating: Rating, from?: { dx: number; dy: number }) => {
    if (!current) return;
    startLeaving(current, rating, from);
    dispatch({ type: "rate", rating });
    setAnnouncement(`${current.store}, ${RATING_WORDS[rating]}`);
  };
  const undo = () => {
    const lastId = review?.rated?.[review.rated.length - 1];
    const purchase = lastId ? byId.get(lastId) : undefined;
    setLeaving(null);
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
      // B8: a focused control outside the card and rating areas keeps its own arrow keys.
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
      <div className="review__stack" data-card-area>
        {next ? <ReviewCard key={next.id} purchase={next} kind="next" /> : null}
        <ReviewCard key={current.id} purchase={current} kind="current" onRate={rate} popShape={!reduced} />
        {leaving && !reduced ? (
          <>
            <ReviewCard
              key={`leaving-${leaving.key}`}
              purchase={leaving.purchase}
              kind="leaving"
              leaving={leaving}
              onExitEnd={() => setLeaving((now) => (now?.key === leaving.key ? null : now))}
            />
            {leaving.rating === "left-out" ? <Clippings key={`clippings-${leaving.key}`} /> : null}
          </>
        ) : null}
      </div>
      <div className="review__buttons" data-card-area>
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
