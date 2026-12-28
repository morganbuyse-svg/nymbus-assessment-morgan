import type { CSSProperties } from "react";

/** Icon paths on a 24px grid, copied from the design files. Drawn with a 2px rounded line. */
export const ICON_PATHS = {
  back: "m15 18-6-6 6-6",
  next: "m9 18 6-6-6-6",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  check: "M20 6 9 17l-5-5",
  cross: "M18 6 6 18M6 6l12 12",
  leaveOut: "M12 3v12M7 10l5 5 5-5M4 21h16",
} as const;

/** Category icon paths, keyed by category id. */
export const CATEGORY_ICON_PATHS: Record<string, string> = {
  dining: "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7",
  shopping: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0",
  "going-out":
    "M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2",
  rides:
    "M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11M3 11h18v6H3zM6 17v2M18 17v2M7 14h.01M17 14h.01",
  coffee: "M3 8h14v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM17 9h1a3.5 3.5 0 0 1 0 7h-1M6 2v3M10 2v3M14 2v3",
  subscriptions: "m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3",
  fitness: "M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11",
  music: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0M21 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  gift: "M3 8h18v4H3zM12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5",
  star: "m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8z",
  health: "M12 21C5 15.5 2 12 2 8.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.5C22 12 19 15.5 12 21z",
  travel: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  housing: "m3 10 9-7 9 7v11H3zM9 21v-8h6v8",
  groceries:
    "M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H6M8 21h.01M18 21h.01",
  utilities: "M13 2 3 14h9l-1 8 10-12h-9z",
  transit: "M5 3h14v13H5zM5 11h14M12 3v8M8 19l-2 3M18 22l-2-3M8 14h.01M16 14h.01",
  "everything-else": "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  none: "M9 9a3 3 0 0 1 5.8 1c0 2-2.8 2.5-2.8 4M12 17h.01M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20",
};

/** The icon path for a category id. An empty or unknown id gets the "needs a category" icon. */
export function categoryIconPath(id: string): string {
  return Object.hasOwn(CATEGORY_ICON_PATHS, id) ? CATEGORY_ICON_PATHS[id] : CATEGORY_ICON_PATHS.none;
}

interface IconProps {
  /** Pixel size of the square icon. Default 24. */
  size?: number;
  /** Line width on the 24px grid. Default 2. */
  strokeWidth?: number;
  style?: CSSProperties;
}

function Icon({ d, size = 24, strokeWidth = 2, style }: IconProps & { d: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: "none", ...style }}
    >
      <path d={d} />
    </svg>
  );
}

export const BackIcon = (p: IconProps) => <Icon d={ICON_PATHS.back} {...p} />;
export const NextIcon = (p: IconProps) => <Icon d={ICON_PATHS.next} {...p} />;
export const UndoIcon = (p: IconProps) => <Icon d={ICON_PATHS.undo} {...p} />;
export const CheckIcon = (p: IconProps) => <Icon d={ICON_PATHS.check} {...p} />;
export const CrossIcon = (p: IconProps) => <Icon d={ICON_PATHS.cross} {...p} />;
export const LeaveOutIcon = (p: IconProps) => <Icon d={ICON_PATHS.leaveOut} {...p} />;
export const CategoryIcon = ({ id, ...p }: IconProps & { id: string }) => (
  <Icon d={categoryIconPath(id)} {...p} />
);
