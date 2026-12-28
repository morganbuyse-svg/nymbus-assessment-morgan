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
  "fast-food": "M4 11a8 6 0 0 1 16 0zM3 15h18M5 19h14a1 1 0 0 0 1-1H4a1 1 0 0 0 1 1",
  clothes: "M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0",
  electronics: "M7 2h10v20H7zM11 18h2",
  books: "M12 7v14M3 5h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z",
  games: "M7 7h10a5 5 0 0 1 5 5l-1 5a2.5 2.5 0 0 1-4.5 1L15 16H9l-1.5 2A2.5 2.5 0 0 1 3 17l-1-5a5 5 0 0 1 5-5M7 10v3M5.5 11.5h3M16 11h.01M18 13h.01",
  gifts: "M3 8h18v4H3zM12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5",
  "home-goods": "M8 3h8l3 9H5zM12 12v8M8 21h8",
  "personal-care": "M6 9a3 3 0 1 0 0-6a3 3 0 0 0 0 6M6 21a3 3 0 1 0 0-6a3 3 0 0 0 0 6M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12",
  pets: "M12 12c-2.8 0-5 2.6-5 5a2.5 2.5 0 0 0 3.2 2.4 6.5 6.5 0 0 1 3.6 0A2.5 2.5 0 0 0 17 17c0-2.4-2.2-5-5-5M5 9.5v1M9 5v1.5M15 5v1.5M19 9.5v1",
  "gas-and-parking": "M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10M14 13h2a2 2 0 0 1 2 2v2a1.5 1.5 0 0 0 3 0V9l-3-3",
  none: "M9 9a3 3 0 0 1 5.8 1c0 2-2.8 2.5-2.8 4M12 17h.01M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20",
};

/** Icon paths for the rewards on screen 2.2 that no category uses, copied from that page. Keyed by icon name; `learning` and `gift` reuse the category paths. */
export const REWARD_ICON_PATHS: Record<string, string> = {
  entertainment: "M3 5h18v14H3zM8 5v14M16 5v14M3 12h18M3 8.5h5M3 15.5h5M16 8.5h5M16 15.5h5",
  technology: "M5 4h14v11H5zM2 19h20",
  "friends-and-family": "M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.87",
  savings: "M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5zM9 12l2 2 4-4",
  learning: CATEGORY_ICON_PATHS.books,
  gift: CATEGORY_ICON_PATHS.gifts,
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
