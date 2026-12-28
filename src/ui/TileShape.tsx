import { useId } from "react";
import type { CategoryShapeKey } from "../domain/categories";
import { shapePath } from "./shapes";
/** How a choice tile draws its shape: the wavy shape key, a CSS color, and a 24px icon path. */
export interface TileLook {
  shape: CategoryShapeKey;
  /** A CSS color, such as `var(--category-dining)`. */
  color: string;
  /** Icon path on a 24px grid. */
  icon: string;
}
interface TileShapeProps extends TileLook {
  /** Pixel size. Default 40, as on the 2.1 and 2.2 pages. */
  size?: number;
}
/** The shape on a choice tile: a color, a soft white gloss (stops .6 and 0) and the icon in ink. */
export function TileShape({ shape, color, icon, size = 40 }: TileShapeProps) {
  const gradientId = useId();
  const d = shapePath(shape);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      style={{ display: "block", width: size, height: size, overflow: "visible" }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopOpacity=".6" style={{ stopColor: "var(--surface)" }} />
          <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--surface)" }} />
        </linearGradient>
      </defs>
      <path d={d} style={{ fill: color }} />
      <path d={d} fill={`url(#${gradientId})`} />
      <g transform="translate(23 23) scale(2.25)">
        <path d={icon} fill="none" stroke="var(--ink)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
