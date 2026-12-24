import { useId, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { Purchase } from "../domain/types";
import { sliderLabel, type GaugePiece } from "../domain/stats";
import "../styles/gauge.css";
import { gaugePiece } from "./gaugePiece";

interface GaugeProps {
  /** Pieces from computeStats(...).gauge, in gauge order. */
  pieces: readonly GaugePiece[];
  /** Worth-it rate, whole percent. */
  rate: number;
  /** Looks a purchase up by id. */
  purchases: ReadonlyMap<string, Purchase>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Which piece sits under a point, from its angle around the center (150, 150) of the half circle. */
function pieceAt(pieces: readonly GaugePiece[], x: number, y: number, box: DOMRect): GaugePiece | undefined {
  const scale = box.width / 300;
  const dx = x - (box.left + 150 * scale);
  const dy = box.top + 150 * scale - y;
  // Below the center line counts as the nearer end of the arc.
  const angle = dy >= 0 ? Math.atan2(dy, dx) : dx < 0 ? Math.PI : 0;
  const percent = (1 - angle / Math.PI) * 100;
  return pieces.find((p) => percent >= p.start && percent < p.end) ?? (percent >= 100 ? pieces[pieces.length - 1] : undefined);
}

export function Gauge({ pieces, rate, purchases, selectedId, onSelect }: GaugeProps) {
  const uid = useId().replace(/:/g, "");
  const lime = `gauge-lime-${uid}`;
  const lavender = `gauge-lavender-${uid}`;
  const boxRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const index = pieces.findIndex((p) => p.id === selectedId);
  const selected = index >= 0 ? pieces[index] : undefined;
  const purchase = selected ? purchases.get(selected.id) : undefined;
  const valueText = selected && purchase ? sliderLabel(purchase, selected.rating) : `${rate}% worth-it rate`;
  const hasSelection = Boolean(selected);

  const pick = (i: number) => {
    const piece = pieces[Math.max(0, Math.min(pieces.length - 1, i))];
    if (piece) onSelect(piece.id);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || pieces.length === 0) return;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = index < 0 ? 0 : Math.min(pieces.length - 1, index + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = index < 0 ? pieces.length - 1 : Math.max(0, index - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = pieces.length - 1;
    if (next === null) return;
    e.preventDefault();
    pick(next);
  };
  const choose = (e: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    const piece = pieceAt(pieces, e.clientX, e.clientY, box);
    if (piece && piece.id !== selectedId) onSelect(piece.id);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    // Start only on the ring, so the rate text in the middle is not a target.
    const scale = box.width / 300;
    const radius = Math.hypot(e.clientX - (box.left + 150 * scale), e.clientY - (box.top + 150 * scale)) / scale;
    if (radius < 90 || radius > 148) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    choose(e);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) choose(e);
  };
  const endDrag = () => {
    dragging.current = false;
  };

  return (
    <div className="gauge-frame">
    <div
      ref={boxRef}
      className="gauge"
      data-testid="worth-it-gauge"
      tabIndex={0}
      role="slider"
      aria-label="Worth-it gauge. Use the arrow keys to look at each purchase."
      aria-valuemin={0}
      aria-valuemax={pieces.length}
      aria-valuenow={index + 1}
      aria-valuetext={valueText}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {pieces.map((piece) => {
        const isSelected = piece.id === selectedId;
        const { d, strokeWidth } = gaugePiece(piece.start, piece.end, isSelected);
        const paint = `url(#${piece.rating === "worth-it" ? lime : lavender})`;
        return (
          <svg key={piece.id} className="gauge__piece" aria-hidden="true" viewBox="0 0 300 172">
            <path
              d={d}
              fill={paint}
              stroke={paint}
              strokeWidth={strokeWidth.toFixed(2)}
              strokeLinejoin="round"
              opacity={hasSelection && !isSelected ? 0.35 : 1}
            />
          </svg>
        );
      })}
      <svg className="gauge__knob-layer" aria-hidden="true" viewBox="0 0 300 172">
        <defs>
          <linearGradient id={lime} gradientUnits="userSpaceOnUse" x1="20" y1="60" x2="280" y2="150">
            <stop offset="0" style={{ stopColor: "var(--sheen-lime)" }} />
            <stop offset="0.42" style={{ stopColor: "var(--surface)", stopOpacity: 0.7 }} />
            <stop offset="1" style={{ stopColor: "var(--sheen-mint)" }} />
          </linearGradient>
          <linearGradient id={lavender} gradientUnits="userSpaceOnUse" x1="60" y1="20" x2="280" y2="150">
            <stop offset="0" style={{ stopColor: "var(--not-worth-it)" }} />
            <stop offset="0.6" style={{ stopColor: "var(--surface)", stopOpacity: 0.5 }} />
            <stop offset="1" style={{ stopColor: "var(--not-worth-it-data)" }} />
          </linearGradient>
        </defs>
        <g className="gauge__knob motion-once" style={{ transform: `rotate(${((rate / 100) * 180).toFixed(1)}deg)` }}>
          <circle cx="30" cy="150" r="17" fill="var(--surface)" stroke="var(--ink)" strokeWidth="6" />
        </g>
      </svg>
    </div>
    {/* The page heading. It sits outside the slider, over the same spot, and lets pointers through. */}
    <h1 className="gauge__rate">
      <span className="gauge__rate-number">{rate}%</span> <span className="gauge__rate-label">worth-it rate</span>
    </h1>
    </div>
  );
}

/** The two-swatch key under the gauge. */
export function GaugeLegend() {
  return (
    <div className="gauge-legend">
      <span className="gauge-legend__item">
        <span className="gauge-legend__swatch gauge-legend__swatch--worth-it" aria-hidden="true" />
        Worth it
      </span>
      <span className="gauge-legend__item">
        <span className="gauge-legend__swatch gauge-legend__swatch--not-worth-it" aria-hidden="true" />
        Not worth it
      </span>
    </div>
  );
}
