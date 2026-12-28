import type { CSSProperties } from "react";
import { useReducedMotion } from "../../ui/useReducedMotion";
import "../../styles/connect.css";
/**
 * The picture on screen 3.1: a blue bank, four purchase cards that stream out of it once
 * (`card-from-bank`), then the three points that pop in after them (`shape-pop-in`).
 * Every color is a token. With reduced motion the finished picture shows at once.
 * Drawn from design-reference/screens/3.1-plaid-connect-your-bank.html.
 */
export const CONNECT_POINTS = ["Read-only", "Masked accounts", "Disconnect anytime"] as const;
/** The 3.1 rows of animations.md: delays in seconds. Cards come first, then the points. */
export const CARD_DELAYS = [0.75, 0.55, 0.35, 0.15] as const;
export const POINT_DELAYS = [0.95, 1.1, 1.25] as const;
const CARD_TIME = "0.9s";

interface CardSpec {
  x: number;
  y: number;
  turn: number;
  w: number;
  h: number;
  fill: string;
}
// Biggest card first, so it is the last to leave the bank (delay 0.75s) and the first in the picture order.
const CARDS: CardSpec[] = [
  { x: 318, y: 92, turn: 12, w: 92, h: 122, fill: "var(--category-coffee)" },
  { x: 318, y: 214, turn: -9, w: 78, h: 104, fill: "var(--category-shopping)" },
  { x: 286, y: 312, turn: 8, w: 62, h: 82, fill: "var(--category-rides)" },
  { x: 254, y: 388, turn: -12, w: 46, h: 60, fill: "var(--worth-it)" },
];

function Card({ c, delay, still }: { c: CardSpec; delay: number; still: boolean }) {
  const hw = c.w / 2;
  const hh = c.h / 2;
  const style: CSSProperties = {
    transformOrigin: "128px 380px",
    animation: still ? undefined : `card-from-bank ${CARD_TIME} var(--ease-settle) ${delay}s backwards`,
  };
  return (
    <g className="motion-once connect-card" style={style} data-card="">
      <g transform={`translate(${c.x} ${c.y}) rotate(${c.turn})`}>
        <rect x={-hw} y={-hh} width={c.w} height={c.h} rx={0.14 * c.w} fill={c.fill} />
        <polygon
          points={`${-0.02 * c.w},${-hh} ${0.24 * c.w},${-hh} ${-0.06 * c.w},${hh} ${-0.32 * c.w},${hh}`}
          fill="var(--surface)"
          fillOpacity=".26"
        />
        <circle cx={-0.28 * c.w} cy={-0.34 * c.h} r={0.09 * c.w} fill="var(--ink)" />
        <rect x={-0.37 * c.w} y={0.16 * c.h} width={0.52 * c.w} height={0.085 * c.h} rx={0.04 * c.h} fill="var(--ink)" />
        <rect
          x={-0.37 * c.w}
          y={0.3 * c.h}
          width={0.34 * c.w}
          height={0.05 * c.h}
          rx={0.025 * c.h}
          fill="var(--ink)"
          fillOpacity=".5"
        />
      </g>
    </g>
  );
}

const ICONS = [
  // eye
  "M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  // lock
  "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  // plug
  "m19 5 3-3M2 22l3-3M6.300 20.300a2.400 2.400 0 0 0 3.400 0L12 18l-6-6-2.300 2.300a2.400 2.400 0 0 0 0 3.400ZM7.500 13.500 10 11M10.500 16.500 13 14M12 6l6 6 2.300-2.300a2.400 2.400 0 0 0 0-3.400l-2.600-2.600a2.400 2.400 0 0 0-3.400 0Z",
];
const ICON_FILLS = ["var(--category-going-out)", "var(--category-rides)", "var(--category-coffee)"];

export function ConnectPicture() {
  const still = useReducedMotion();
  return (
    <div className="connect-picture" data-part="connect-picture" data-still={still ? "true" : undefined}>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 390 440"
        preserveAspectRatio="xMidYMax meet"
        className="connect-art"
      >
        <defs>
          <linearGradient id="connect-bank" gradientUnits="userSpaceOnUse" x1="20" y1="90" x2="190" y2="260">
            <stop offset="0" style={{ stopColor: "var(--plaid-bank-sky)" }} />
            <stop offset=".38" style={{ stopColor: "var(--category-dining)" }} />
            <stop offset=".46" style={{ stopColor: "var(--plaid-bank-blue-light)" }} />
            <stop offset=".56" style={{ stopColor: "var(--category-dining)" }} />
            <stop offset="1" style={{ stopColor: "var(--brand-violet)" }} />
          </linearGradient>
        </defs>
        {CARDS.map((c, i) => (
          <Card key={i} c={c} delay={CARD_DELAYS[i]} still={still} />
        ))}
        <g transform="translate(8 145) scale(1.1)">
          <polygon points="24,150 108,92 192,150" fill="url(#connect-bank)" />
          <circle cx="108" cy="130" r="9" fill="var(--ink)" />
          <rect x="30" y="156" width="156" height="16" rx="5" fill="url(#connect-bank)" />
          {[42, 78, 118, 154].map((x) => (
            <rect key={x} x={x} y="178" width="20" height="58" rx="5" fill="url(#connect-bank)" />
          ))}
          <rect x="22" y="242" width="172" height="18" rx="6" fill="var(--ink)" />
        </g>
      </svg>
      <ul className="connect-points" aria-label="How your data is protected">
        {CONNECT_POINTS.map((p, i) => (
          <li
            key={p}
            className="motion-once connect-point"
            style={
              {
                "--point-top": `${10 + i * 54}px`,
                animation: still ? undefined : `shape-pop-in var(--time-enter) var(--ease-settle) ${POINT_DELAYS[i]}s backwards`,
              } as CSSProperties
            }
          >
            <span className="connect-point-icon" style={{ background: ICON_FILLS[i] }}>
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={ICONS[i]} />
              </svg>
            </span>
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}
