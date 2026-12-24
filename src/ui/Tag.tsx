import type { ReactNode } from "react";
import "../styles/ui.css";

/** The glossy pill above a heading, such as "1 of 5". */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>;
}
