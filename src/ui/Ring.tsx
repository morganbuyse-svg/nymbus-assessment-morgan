import { useId } from "react";
import { categoryLabel } from "../domain/categories";
import { formatMoney } from "../domain/stats";
import "../styles/ring.css";
import { categoryIconPath } from "./icons";
import { ringPieces, type RingInput } from "./ringPieces";
import { shapePath } from "./shapes";
export type RingView = "worth-it" | "categories";
interface RingProps {
  /** "worth-it": colored by rating. "categories": every piece one blue. */
  view: RingView;
  /** Rated money per category, in dollars. Empty (or all zero) shows the "no ratings yet" ring. */
  categories: readonly RingInput[];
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
const percent = (part: number, whole: number) => Math.round((part / whole) * 100);
/** The dashboard ring: worth it or not, categories, or empty before the first rating. Flat, with no shadow. */
export function Ring({ view, categories, selectedId, onSelect, waiting = [] }: RingProps) {
  const uid = useId().replace(/:/g, "");
  const lime = `ring-lime-${uid}`;
  const lavender = `ring-lavender-${uid}`;
  const pieces = ringPieces(categories);
  if (pieces.length === 0) {
    const shown = waiting.slice(0, 5);
    return (
      <div className="ring" role="group" aria-label="Worth-it rate" data-state="empty">
        <div className="ring__inner">
          <svg aria-hidden="true" className="ring__svg" viewBox="0 0 296 296" width="296" height="296">
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--empty-ring-edge)" strokeWidth={EDGE} />
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--empty-ring)" strokeWidth={FILL} />
          </svg>
          <div className="ring__middle" aria-live="polite">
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
  const byId = new Map(categories.map((c) => [c.id, c]));
  const totalWorth = categories.reduce((n, c) => n + c.worthIt, 0);
  const totalAll = categories.reduce((n, c) => n + c.worthIt + c.notWorthIt, 0);
  const selected = selectedId === null ? undefined : byId.get(selectedId);
  const selTotal = selected ? selected.worthIt + selected.notWorthIt : 0;
  const worthView = view === "worth-it";
  let big: string;
  let name: string | null = null;
  let note: string;
  if (selected) {
    name = categoryLabel(selected.id);
    big = worthView ? `${percent(selected.worthIt, selTotal)}%` : formatMoney(selTotal);
    note = worthView
      ? `${formatMoney(selected.worthIt)} of ${formatMoney(selTotal)} worth it`
      : `${percent(selTotal, totalAll)}% of rated spending`;
  } else if (worthView) {
    big = `${percent(totalWorth, totalAll)}%`;
    name = "worth-it rate";
    note = "Tap a category to learn more";
  } else {
    big = formatMoney(totalAll);
    name = "rated spending";
    note = `${pieces.length} ${pieces.length === 1 ? "category" : "categories"}`;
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
            <linearGradient id={lavender} gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="286" y2="286">
              <stop offset="0" style={{ stopColor: "var(--not-worth-it)" }} />
              <stop offset="1" style={{ stopColor: "var(--brand-violet)", stopOpacity: 0.35 }} />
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
        <div className="ring__middle" aria-live="polite">
          <p>
            <span className={`ring__big${worthView ? "" : " ring__big--money"}`}>{big}</span>
            <span className="ring__name">{name}</span>
          </p>
          <p className="ring__note">{note}</p>
        </div>
        {pieces.map((p) => {
          const c = byId.get(p.id)!;
          const total = c.worthIt + c.notWorthIt;
          const picked = p.id === selectedId;
          const edge = !worthView ? "var(--graph-blue)" : p.share > 0 ? "var(--worth-it-edge)" : "var(--not-worth-it-edge)";
          return (
            <button
              key={p.id}
              type="button"
              className={`ring__icon${picked ? " ring__icon--picked" : ""}`}
              style={{ left: p.icon.x, top: p.icon.y }}
              aria-pressed={picked}
              aria-label={`${categoryLabel(p.id)}: ${formatMoney(total)}, ${percent(c.worthIt, total)}% worth it`}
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
