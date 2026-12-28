import type { AnimationEvent, CSSProperties } from "react";
import { categoryLabel } from "../../domain/categories";
import { formatMoney } from "../../domain/money";
import type { Purchase, Rating } from "../../domain/types";
import { ReviewCardView } from "../../ui/ReviewCardView";
import { SwipeLabel } from "../../ui/SwipeLabel";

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

/** The date line on a card. The account is shown only as ••42 (two bullets and two characters). */
export function cardMeta(purchase: Purchase): string {
  return `${formatDate(purchase.date)}${/^••.{2}$/u.test(purchase.account) ? ` · Card ${purchase.account}` : ""}`;
}

/** How visible each swipe label is, 0 to 1. */
export interface LabelOpacity {
  worthIt: number;
  notWorthIt: number;
  leaveOut: number;
}

interface CardFaceProps {
  purchase: Purchase;
  labels?: LabelOpacity;
  /** Moves the category shape, for example while dragging. */
  shapeStyle?: CSSProperties;
  /** Pop the shape in, then swell it twice. Off under reduced motion. */
  popShape?: boolean;
}

/** One purchase drawn on the shared review card, with the swipe labels when given. */
export function CardFace({ purchase, labels, shapeStyle, popShape }: CardFaceProps) {
  return (
    <ReviewCardView
      category={purchase.category}
      categoryLabel={categoryLabel(purchase.category)}
      store={purchase.store}
      amount={formatMoney(purchase.amount)}
      meta={cardMeta(purchase)}
      shapeStyle={shapeStyle}
      shapeMotionClass={popShape ? "review-card__shape-motion motion-once" : undefined}
    >
      {labels ? (
        <>
          <SwipeLabel kind="worth-it" opacity={labels.worthIt} />
          <SwipeLabel kind="not-worth-it" opacity={labels.notWorthIt} />
          <SwipeLabel kind="leave-out" opacity={labels.leaveOut} />
        </>
      ) : null}
    </ReviewCardView>
  );
}

/**
 * The grey, cut-open look of a card being left out. It fades in over the card as it is dragged down,
 * and is the whole card once it feeds through the shredder.
 */
export function GreyCard({ purchase, opacity, shapeStyle }: { purchase: Purchase; opacity: number; shapeStyle?: CSSProperties }) {
  return (
    <div className="review-grey" aria-hidden="true" data-testid="review-grey" style={{ opacity }}>
      <CardFace purchase={purchase} labels={{ worthIt: 0, notWorthIt: 0, leaveOut: 1 }} shapeStyle={shapeStyle} />
    </div>
  );
}

/** A card that was just rated and is on its way out. */
export interface Leaving {
  key: number;
  purchase: Purchase;
  rating: Rating;
  /** Where the card was let go. 0 for a button or a key. */
  dx: number;
  dy: number;
}

/** Fallback timers (ms), in case animationend never fires. Keep them just over the token lengths in review.css. */
export const EXIT_FALLBACK_MS = 750;
export const SHRED_FALLBACK_MS = 1600;

/** Fourteen clippings with fixed numbers, so each leave out looks the same. */
export const CLIPPING_COUNT = 14;
/** The longest wait between one clipping and the next, in ms (animations.md: up to 0.15s apart). */
const CLIPPING_GAP_MS = 150;
const CLIPPINGS = Array.from({ length: CLIPPING_COUNT }, (_, i) => {
  const r = (n: number) => (((i + 1) * n * 9301 + 49297) % 233280) / 233280;
  return {
    left: 8 + (i / (CLIPPING_COUNT - 1)) * 84,
    driftX: Math.round((r(7) - 0.5) * 120),
    popHeight: Math.round(50 + r(11) * 110),
    tilt: Math.round((r(13) - 0.5) * 720),
    delay: Math.round(r(17) * CLIPPING_GAP_MS),
    size: Math.round(9 + r(19) * 9),
    light: i % 3 === 0,
  };
});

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
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** The slits of the shredder, from the 4.5 page: nine strips and two edges, drawn in white over the card as it feeds through. */
const SLITS = [
  "M38.6 0.0L37.8 19.2L37.2 38.3L36.4 57.5L35.4 76.7L34.2 95.8L33.1 115.0L32.1 134.2L31.4 153.3L31.1 172.5L31.3 191.7L31.9 210.8L32.7 230.0L47.7 230.0L45.9 210.8L44.3 191.7L43.1 172.5L42.4 153.3L42.0 134.2L41.9 115.0L42.0 95.8L41.9 76.7L41.7 57.5L41.2 38.3L40.4 19.2L39.2 0.0Z",
  "M77.5 0.0L76.3 19.2L75.3 38.3L74.3 57.5L73.5 76.7L72.9 95.8L72.7 115.0L72.9 134.2L73.2 153.3L73.6 172.5L73.8 191.7L73.7 210.8L73.0 230.0L88.0 230.0L87.7 210.8L86.9 191.7L85.6 172.5L84.2 153.3L82.8 134.2L81.6 115.0L80.7 95.8L80.1 76.7L79.7 57.5L79.3 38.3L78.9 19.2L78.1 0.0Z",
  "M116.4 0.0L115.2 19.2L114.5 38.3L114.0 57.5L113.9 76.7L113.8 95.8L113.8 115.0L113.5 134.2L112.9 153.3L112.0 172.5L110.6 191.7L108.9 210.8L107.2 230.0L122.2 230.0L122.9 210.8L123.6 191.7L124.0 172.5L124.0 153.3L123.5 134.2L122.7 115.0L121.6 95.8L120.5 76.7L119.4 57.5L118.5 38.3L117.8 19.2L117.0 0.0Z",
  "M155.3 0.0L154.5 19.2L154.1 38.3L153.7 57.5L153.1 76.7L152.4 95.8L151.3 115.0L150.0 134.2L148.7 153.3L147.4 172.5L146.4 191.7L145.8 210.8L145.8 230.0L160.8 230.0L159.9 210.8L159.4 191.7L159.4 172.5L159.7 153.3L160.0 134.2L160.2 115.0L160.1 95.8L159.7 76.7L159.0 57.5L158.1 38.3L157.1 19.2L155.9 0.0Z",
  "M194.1 0.0L193.3 19.2L192.5 38.3L191.5 57.5L190.4 76.7L189.3 95.8L188.4 115.0L187.8 134.2L187.5 153.3L187.7 172.5L188.2 191.7L188.9 210.8L189.5 230.0L204.5 230.0L202.9 210.8L201.2 191.7L199.7 172.5L198.5 153.3L197.7 134.2L197.3 115.0L197.1 95.8L197.0 76.7L196.9 57.5L196.5 38.3L195.9 19.2L194.7 0.0Z",
  "M233.0 0.0L231.8 19.2L230.8 38.3L229.9 57.5L229.4 76.7L229.1 95.8L229.1 115.0L229.3 134.2L229.6 153.3L229.7 172.5L229.4 191.7L228.7 210.8L227.4 230.0L242.4 230.0L242.7 210.8L242.5 191.7L241.7 172.5L240.6 153.3L239.3 134.2L238.0 115.0L236.8 95.8L235.9 76.7L235.3 57.5L234.8 38.3L234.4 19.2L233.6 0.0Z",
  "M271.9 0.0L270.9 19.2L270.3 38.3L270.0 57.5L269.8 76.7L269.7 95.8L269.3 115.0L268.7 134.2L267.7 153.3L266.3 172.5L264.8 191.7L263.2 210.8L261.7 230.0L276.7 230.0L277.2 210.8L277.8 191.7L278.4 172.5L278.7 153.3L278.7 134.2L278.2 115.0L277.4 95.8L276.4 76.7L275.3 57.5L274.3 38.3L273.4 19.2L272.5 0.0Z",
  "M310.8 0.0L310.1 19.2L309.6 38.3L309.0 57.5L308.3 76.7L307.3 95.8L306.1 115.0L304.8 134.2L303.6 153.3L302.7 172.5L302.2 191.7L302.3 210.8L302.8 230.0L317.8 230.0L316.3 210.8L315.3 191.7L314.7 172.5L314.6 153.3L314.7 134.2L314.9 115.0L315.0 95.8L314.9 76.7L314.4 57.5L313.6 38.3L312.7 19.2L311.4 0.0Z",
  "M-20 0L0 0L9 230L-20 230Z",
  "M370 0L350 0L341 230L370 230Z",
];

/**
 * The slits and the soft ground under the shredder. `open` runs 0 to 1: the cuts widen and fade in
 * while the card is dragged down, and are fully open once it feeds through.
 */
export function Shredder({ open = 1 }: { open?: number }) {
  const style = { "--open": open } as CSSProperties;
  return (
    <>
      <svg className="review-leaving__slits" viewBox="0 0 350 230" aria-hidden="true" data-testid="review-slits" style={style}>
        {SLITS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </svg>
      <span className="review-leaving__ground" style={style} />
    </>
  );
}
interface LeavingCardProps {
  leaving: Leaving;
  /** The card has finished leaving (animationend, or the fallback timer in the screen). */
  onDone(): void;
}

/**
 * The leaving copy of a rated card. Worth it and Not worth it fly off toward their side.
 * Leave out turns grey, feeds through the shredder, and throws 14 clippings.
 */
export function LeavingCard({ leaving, onDone }: LeavingCardProps) {
  const { purchase, rating, dx, dy } = leaving;
  const onEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onDone();
  };
  const turn = (dx / 18).toFixed(1);

  if (rating === "left-out") {
    return (
      <>
        <div className="review-leaving review-leaving--shred" aria-hidden="true" data-testid="review-leaving">
          <div
            className="review-card review-card--leaving review-card--shredding motion-once"
            style={{ transform: `translate(0px, ${Math.max(0, dy)}px)` }}
            onAnimationEnd={onEnd}
          >
            <CardFace purchase={purchase} />
            <GreyCard purchase={purchase} opacity={1} />
          </div>
          <Shredder />
        </div>
        <Clippings />
      </>
    );
  }

  const side = rating === "worth-it" ? 1 : -1;
  const style = {
    transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg)`,
    "--exit-x": `${dx + side * 520}px`,
    "--exit-rot": `${side * 18}deg`,
  } as CSSProperties;
  return (
    <div className="review-leaving" aria-hidden="true" data-testid="review-leaving">
      <div className="review-card review-card--leaving review-card--exiting motion-once" style={style} onAnimationEnd={onEnd}>
        <CardFace
          purchase={purchase}
          labels={{ worthIt: rating === "worth-it" ? 1 : 0, notWorthIt: rating === "not-worth-it" ? 1 : 0, leaveOut: 0 }}
        />
      </div>
    </div>
  );
}
