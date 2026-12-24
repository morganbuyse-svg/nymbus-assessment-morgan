import type { ReactNode } from "react";
import "../styles/ui.css";

interface MenuRowProps {
  /** Usually a Back button. Leave empty to keep the space. */
  left?: ReactNode;
  /** Close, skip, pause or manage. Leave empty to keep the space. */
  right?: ReactNode;
  /** Set on picture screens, where the row sits over the picture. */
  overPicture?: boolean;
}

/** The 56px row at the top of every screen. It keeps its space when both slots are empty. */
export function MenuRow({ left, right, overPicture }: MenuRowProps) {
  return (
    <div className={overPicture ? "menu-row menu-row--over-picture" : "menu-row"} data-part="menu-row">
      <div className="menu-row__slot">{left}</div>
      <div className="menu-row__slot menu-row__slot--right">{right}</div>
    </div>
  );
}
