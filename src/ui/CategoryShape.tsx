import { useId } from "react";
import { categoryShapeKey, categoryToken } from "../domain/categories";
import { categoryIconPath } from "./icons";
import { shapePath } from "./shapes";

interface CategoryShapeProps {
  /** Category id such as "dining". Empty or unknown ids use the neutral shape. */
  category: string;
  /** Pixel size. Default 178, as on the review card. */
  size?: number;
}

/** The wavy category shape in the category color, with a white sheen and the category icon on top. */
export function CategoryShape({ category, size = 178 }: CategoryShapeProps) {
  const gradientId = useId();
  const d = shapePath(categoryShapeKey(category));
  const color = `var(${categoryToken(category)})`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      style={{ display: "block", width: size, height: size, overflow: "visible" }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity=".32" />
        </linearGradient>
      </defs>
      <path d={d} fill={color} />
      <path d={d} fill={`url(#${gradientId})`} />
      <g transform="translate(29 29) scale(1.75)">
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
