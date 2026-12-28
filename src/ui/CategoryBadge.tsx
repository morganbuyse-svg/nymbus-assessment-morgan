import { useId } from "react";
import { categoryShapeKey, categoryToken } from "../domain/categories";
import { categoryIconPath } from "./icons";
import { shapePath } from "./shapes";

interface CategoryBadgeProps {
  category: string;
  /** Pixel size. Default 44, as in list rows. */
  size?: number;
  /**
   * How much the 24px icon is scaled in the 100 wide box. It is centered. 2.25 in list rows (the default),
   * 2 on the 4.1 and 4.2 picture, and 23/12 on the 4.6 and 6.4 to 6.6 endings, as the pages draw them.
   */
  iconScale?: number;
  /** Icon line width in the 24px grid. 1.9 by default, 2 on the 4.1 and 4.2 picture. */
  iconStroke?: number;
}
/** The category shape with the lighter sheen from screen 12: list rows, and the pictures on 4.1, 4.2 and the endings. */
export function CategoryBadge({ category, size = 44, iconScale = 2.25, iconStroke = 1.9 }: CategoryBadgeProps) {
  const iconOffset = (100 - 24 * iconScale) / 2;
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
      <g transform={`translate(${iconOffset} ${iconOffset}) scale(${iconScale})`}>
        <path
          d={categoryIconPath(category)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={iconStroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
