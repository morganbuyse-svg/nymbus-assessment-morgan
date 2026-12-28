import { useId, type ReactNode } from "react";
import { CheckIcon, CrossIcon } from "./icons";
import "../styles/dashboard-parts.css";

/** The "cards" icon on the banner, 24px grid, copied from components.html. */
const CARDS_PATH =
  "M12.65 7.65a2 2 0 0 1 2.629-1.046l5.51 2.374a2 2 0 0 1 1.046 2.628l-3.957 9.184a2 2 0 0 1-2.628 1.046l-5.51-2.374a2 2 0 0 1-1.046-2.628zM18 7.777V4a2 2 0 0 0-2-2h-6a2 2 0 0 0-2 2v10a2 2 0 0 0 1.137 1.805M8 4.389l-4.364.809a2 2 0 0 0-1.602 2.33l1.822 9.833a2 2 0 0 0 2.331 1.602l2.542-.47";

function Arrow({ size }: { size: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: "none" }}
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export interface BannerProps {
  /** The action, such as "Keep rating" or "Start rating". */
  title: string;
  /** The second line, such as "5 purchases are ready". */
  detail: string;
  onClick?: () => void;
}

/** The dashboard's main action. 72px tall, and the whole banner is one button. */
export function Banner({ title, detail, onClick }: BannerProps) {
  return (
    <button type="button" className="banner" aria-label={`${title}, ${detail}`} onClick={onClick}>
      <svg
        aria-hidden="true"
        className="banner__icon"
        width={46}
        height={46}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={CARDS_PATH} />
      </svg>
      <span className="banner__text" aria-hidden="true">
        <span className="banner__title">{title}</span>
        <span className="banner__detail">{detail}</span>
      </span>
      <span className="banner__arrow" aria-hidden="true">
        <Arrow size={21} />
      </span>
    </button>
  );
}

export type MoneyRating = "worth-it" | "not-worth-it";

export interface MoneyCardProps {
  /** The amount, already formatted in whole dollars, such as "$408". */
  amount: string;
  rating: MoneyRating;
  /** Shown beside the rating icon. Defaults to "Worth it" or "Not worth it". */
  label?: string;
}

const DEFAULT_LABEL: Record<MoneyRating, string> = { "worth-it": "Worth it", "not-worth-it": "Not worth it" };

/** A white card with one amount and a small rating icon with its label. */
export function MoneyCard({ amount, rating, label }: MoneyCardProps) {
  const worth = rating === "worth-it";
  const Icon = worth ? CheckIcon : CrossIcon;
  return (
    <div className="money-card">
      <span className="money-card__amount">{amount}</span>
      <span className="money-card__label">
        <span
          aria-hidden="true"
          className={worth ? "money-card__icon money-card__icon--worth-it" : "money-card__icon money-card__icon--not-worth-it"}
        >
          <Icon size={14} strokeWidth={3} />
        </span>
        {label ?? DEFAULT_LABEL[rating]}
      </span>
    </div>
  );
}

/** The two money cards side by side, 10px apart on the page. */
export function MoneyCards({ children }: { children: ReactNode }) {
  return <div className="money-cards">{children}</div>;
}

export interface AllTransactionsCardProps {
  /** How many purchases so far, such as 19. */
  count: number;
  /** The month, such as "December". */
  month: string;
}

/** One little falling card in the picture: a category-colored rectangle with a streak, a dot and two bars. */
function MiniCard({ x, y, rot, scale, fill, hover }: { x: number; y: number; rot: number; scale: number; fill: string; hover: string }) {
  const w = 31 * scale;
  const h = 40.9 * scale;
  return (
    <g className={`all-tx__hover ${hover}`}>
      <g transform={`translate(${x} ${y}) rotate(${rot})`}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4.4 * scale} fill={fill} />
        <polygon
          points={`${-0.7 * scale},${-h / 2} ${7.4 * scale},${-h / 2} ${-1.7 * scale},${h / 2} ${-9.8 * scale},${h / 2}`}
          fill="var(--surface)"
          fillOpacity={0.3}
        />
        <circle cx={-8.8 * scale} cy={-13.8 * scale} r={2.8 * scale} fill="var(--ink)" />
        <rect x={-11.5 * scale} y={5.7 * scale} width={16.2 * scale} height={3.7 * scale} rx={1.7 * scale} fill="var(--ink)" />
        <rect x={-11.5 * scale} y={12.1 * scale} width={10.4 * scale} height={2.4 * scale} rx={scale} fill="var(--ink)" fillOpacity={0.5} />
      </g>
    </g>
  );
}

/** A white card, 132px tall, with the bank picture and an arrow. The arrow is only a picture: no button, not focusable, nothing happens on tap. */
export function AllTransactionsCard({ count, month }: AllTransactionsCardProps) {
  const gid = `all-tx-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const fill = `url(#${gid})`;
  return (
    <div className="all-tx">
      <svg aria-hidden="true" className="all-tx__picture" viewBox="0 0 350 124" width={350} height={124}>
        <defs>
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="20" y1="90" x2="190" y2="260">
            <stop offset="0" style={{ stopColor: "color-mix(in srgb, var(--surface) 40%, var(--category-dining))" }} />
            <stop offset=".38" style={{ stopColor: "var(--category-dining)" }} />
            <stop offset=".46" style={{ stopColor: "color-mix(in srgb, var(--surface) 25%, var(--category-dining))" }} />
            <stop offset=".56" style={{ stopColor: "var(--category-dining)" }} />
            <stop offset="1" style={{ stopColor: "var(--brand-violet)" }} />
          </linearGradient>
        </defs>
        <MiniCard x={312} y={26} rot={14} scale={1} fill="var(--category-coffee)" hover="all-tx__hover--1" />
        <MiniCard x={262} y={24} rot={-10} scale={0.84} fill="var(--category-rides)" hover="all-tx__hover--2" />
        <MiniCard x={224} y={42} rot={9} scale={0.68} fill="var(--worth-it)" hover="all-tx__hover--3" />
        <g transform="translate(222 2) scale(.44)">
          <polygon points="24,150 108,92 192,150" fill={fill} />
          <circle cx="108" cy="130" r="9" fill="var(--ink)" />
          <rect x="30" y="156" width="156" height="16" rx="5" fill={fill} />
          <rect x="42" y="178" width="20" height="58" rx="5" fill={fill} />
          <rect x="78" y="178" width="20" height="58" rx="5" fill={fill} />
          <rect x="118" y="178" width="20" height="58" rx="5" fill={fill} />
          <rect x="154" y="178" width="20" height="58" rx="5" fill={fill} />
          <rect x="22" y="242" width="172" height="18" rx="6" fill="var(--ink)" />
        </g>
      </svg>
      <span className="all-tx__text">
        <span className="all-tx__title">
          All{" "}
          <br />
          transactions
        </span>
        <span className="all-tx__meta">
          <span className="all-tx__arrow" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
          <span>
            {count} in {month}
          </span>
        </span>
      </span>
    </div>
  );
}
