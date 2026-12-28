import { useId } from "react";
import { categoryShapeKey, categoryToken } from "../domain/categories";
import { categoryIconPath } from "./icons";
import { shapePath } from "./shapes";

/** The small category shape used in list rows (44px by default), with the lighter sheen from screen 12. */
export function CategoryBadge({ category, size = 44 }: { category: string; size?: number }) {
  const gradientId = useId();
  const d = shapePath(categoryShapeKey(category));
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      style={{ display: "block", width: size, height: size, overflow: "visible", flex: "none" }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopOpacity=".6" style={{ stopColor: "var(--surface)" }} />
          <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--surface)" }} />
        </linearGradient>
      </defs>
      <path d={d} fill={`var(${categoryToken(category)})`} />
      <path d={d} fill={`url(#${gradientId})`} />
      <g transform="translate(23 23) scale(2.25)">
        <path
          d={categoryIconPath(category)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
