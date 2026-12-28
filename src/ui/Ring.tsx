import { useId } from "react";
import { categoryLabel } from "../domain/categories";
import type { CategoryTotal } from "../domain/dashboard";
import { formatMoney, percentOf } from "../domain/money";
import "../styles/ring.css";
import { categoryIconPath } from "./icons";
import { ringPieces } from "./ringPieces";
import { shapePath } from "./shapes";
export type RingView = "worth-it" | "categories";
interface RingProps {
  /** "worth-it": colored by rating. "categories": every piece one blue. */
  view: RingView;
  /** The Ring's totals in whole cents, at most eight. Empty (or all zero) shows the "no ratings yet" ring. */
  ringTotals: readonly CategoryTotal[];
  /** Every category with a rated purchase, not only the pieces. Shown in the Categories middle. */
  categoryCount: number;
  /** The tapped category, or null. The parent owns it. */
  selectedId: string | null;
  /** Called with a category id, or null when the picked one is tapped again. */
  onSelect: (id: string | null) => void;
  /** Categories with purchases waiting, shown gray on the empty ring. Up to five. */
  waiting?: readonly string[];
}
const CENTER = 148;
const RADIUS = 130;
const EDGE = 20;
const FILL = 16;
const THICK_EDGE = 26;
const THICK_FILL = 22;
const DIVIDER = 27;
/** Offset and how much --card-lavender is mixed with white. */
const LAVENDER_STOPS: ReadonlyArray<readonly [number, number]> = [
  [0, 50],
  [0.3, 66],
  [0.52, 29],
  [0.7, 84],
  [1, 100],
];
const shape = shapePath("other");
/** One 44px wavy badge with a category icon. The 7-point shape is the same for every category. */
function Badge({ category, stroke, picked }: { category: string; stroke: string; picked: boolean }) {
  return (
    <>
      <svg aria-hidden="true" className="ring__badge" viewBox="0 0 100 100">
        <path d={shape} fill={picked ? "var(--ink)" : "var(--surface)"} stroke={stroke} strokeWidth="5" strokeLinejoin="round" />
      </svg>
      <svg
        aria-hidden="true"
        className="ring__glyph"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={categoryIconPath(category)} />
      </svg>
    </>
  );
}
const dollars = (cents: number) => formatMoney(cents / 100);
/** The dashboard ring: worth it or not, categories, or empty before the first rating. Flat, with no shadow. */
export function Ring({ view, ringTotals, categoryCount, selectedId, onSelect, waiting = [] }: RingProps) {
  const uid = useId().replace(/:/g, "");
  const lime = `ring-lime-${uid}`;
  const lavender = `ring-lavender-${uid}`;
  const byId = new Map(ringTotals.map((c) => [c.category, c]));
  const pieces = ringPieces(ringTotals.map((c) => ({ id: c.category, worthIt: c.worthCents, notWorthIt: c.notWorthCents })));
  if (pieces.length === 0) {
    const shown = waiting.slice(0, 5);
    return (
      <div className="ring" role="group" aria-label="Worth-it rate" data-state="empty">
        <div className="ring__inner">
          <svg aria-hidden="true" className="ring__svg" viewBox="0 0 296 296" width="296" height="296">
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--empty-ring-edge)" strokeWidth={EDGE} />
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--empty-ring)" strokeWidth={FILL} />
          </svg>
          <div className="ring__middle" aria-live="polite" data-ending-target="">
            <p className="ring__empty-title">No ratings yet</p>
            <p className="ring__empty-note">Rate a purchase to see your worth-it rate</p>
          </div>
          <ul className="ring__icons" aria-hidden="true">
            {shown.map((id, i) => {
              const t = ((36 + (360 / shown.length) * i) * Math.PI) / 180;
              return (
                <li
                  key={id}
                  className="ring__icon"
                  style={{ left: CENTER + RADIUS * Math.sin(t), top: CENTER - RADIUS * Math.cos(t) }}
                >
                  <Badge category={id} stroke="var(--left-out-dot)" picked={false} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }
  const totalWorth = ringTotals.reduce((n, c) => n + c.worthCents, 0);
  const totalAll = ringTotals.reduce((n, c) => n + c.worthCents + c.notWorthCents, 0);
  const selected = selectedId === null ? undefined : byId.get(selectedId);
  const selTotal = selected ? selected.worthCents + selected.notWorthCents : 0;
  const worthView = view === "worth-it";
  let big: string;
  let name: string | null = null;
  let note: string;
  if (selected) {
    name = categoryLabel(selected.category);
    big = worthView ? `${percentOf(selected.worthCents, selTotal)}%` : dollars(selTotal);
    note = worthView
      ? `${dollars(selected.worthCents)} of ${dollars(selTotal)} worth it`
      : `${percentOf(selTotal, totalAll)}% of rated spending`;
  } else if (worthView) {
    big = `${percentOf(totalWorth, totalAll)}%`;
    name = "worth-it rate";
    note = "Tap a category to learn more";
  } else {
    big = dollars(totalAll);
    name = "rated spending";
    note = `${categoryCount} ${categoryCount === 1 ? "category" : "categories"}`;
  }
  return (
    <div className="ring" role="group" aria-label="Rated purchases by category" data-state={view}>
      <div className="ring__inner">
        <svg aria-hidden="true" className="ring__svg" viewBox="0 0 296 296" width="296" height="296">
          <defs>
            <linearGradient id={lime} gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="286" y2="286">
              <stop offset="0" style={{ stopColor: "var(--sheen-lime)" }} />
              <stop offset="1" style={{ stopColor: "var(--sheen-mint)" }} />
            </linearGradient>
            {/* Five stops as on the reference page, mixed from --card-lavender and --surface. */}
            <linearGradient id={lavender} gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="286" y2="286">
              {LAVENDER_STOPS.map(([offset, lavenderPercent]) => (
                <stop
                  key={offset}
                  offset={offset}
                  style={{ stopColor: `color-mix(in srgb, var(--card-lavender) ${lavenderPercent}%, var(--surface))` }}
                />
              ))}
            </linearGradient>
          </defs>
          {pieces.map((p) => {
            const edge = p.id === selectedId ? THICK_EDGE : EDGE;
            const fill = p.id === selectedId ? THICK_FILL : FILL;
            const arc = (d: string, width: number, stroke: string) => (
              <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" />
            );
            if (!worthView) return <g key={p.id}>{arc(p.whole, edge, "var(--graph-blue)")}</g>;
            return (
              <g key={p.id}>
                {p.worthIt && arc(p.worthIt, edge, "var(--worth-it-edge)")}
                {p.worthIt && arc(p.worthIt, fill, `url(#${lime})`)}
                {p.divider && arc(p.divider, DIVIDER, "var(--surface)")}
                {p.notWorthIt && arc(p.notWorthIt, edge, "var(--not-worth-it-edge)")}
                {p.notWorthIt && arc(p.notWorthIt, fill, `url(#${lavender})`)}
              </g>
            );
          })}
        </svg>
        <div className="ring__middle" aria-live="polite" data-ending-target="">
          <p>
            <span className={`ring__big${worthView ? "" : " ring__big--money"}`}>{big}</span>
            <span className="ring__name">{name}</span>
          </p>
          <p className="ring__note">{note}</p>
        </div>
        {pieces.map((p) => {
          const c = byId.get(p.id)!;
          const total = c.worthCents + c.notWorthCents;
          const picked = p.id === selectedId;
          const edge = !worthView ? "var(--graph-blue)" : p.share > 0 ? "var(--worth-it-edge)" : "var(--not-worth-it-edge)";
          return (
            <button
              key={p.id}
              type="button"
              className={`ring__icon${picked ? " ring__icon--picked" : ""}`}
              style={{ left: p.icon.x, top: p.icon.y }}
              aria-pressed={picked}
              aria-label={`${categoryLabel(p.id)}: ${dollars(total)}, ${percentOf(c.worthCents, total)}% worth it`}
              onClick={() => onSelect(picked ? null : p.id)}
            >
              <Badge category={p.id} stroke={edge} picked={picked} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
