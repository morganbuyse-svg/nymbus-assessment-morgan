import type { CSSProperties } from "react";
import { categoryToken } from "../domain/categories";
import "../styles/facts-list.css";

/** Icon paths on a 24px grid, copied from the Facts section of the components page. */
export const FACT_ICON_PATHS = {
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  plug: "m19 5 3-3M2 22l3-3M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4ZM7.5 13.5 10 11M10.5 16.5 13 14M12 6l6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z",
} as const;

export interface Fact {
  /** The words, such as "Read-only". Real text, so a screen reader reads it. */
  label: string;
  /** Category id whose color fills the round icon, such as "going-out". */
  category: string;
  /** Icon path on a 24px grid. See FACT_ICON_PATHS. */
  iconPath: string;
}

interface FactsListProps {
  /** The points, in order. */
  facts: readonly Fact[];
  /** Spoken name for the list. */
  label?: string;
  className?: string;
}

/** A real list of short points: a white pill with a colored round icon and one line of text. */
export function FactsList({ facts, label = "What to know", className }: FactsListProps) {
  return (
    <ul className={`facts-list${className ? ` ${className}` : ""}`} aria-label={label}>
      {facts.map((f) => (
        <li key={f.label} className="facts-list__item">
          <span
            aria-hidden="true"
            className="facts-list__icon"
            style={{ "--fact-color": `var(${categoryToken(f.category)})` } as CSSProperties}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d={f.iconPath} />
            </svg>
          </span>
          {f.label}
        </li>
      ))}
    </ul>
  );
}
