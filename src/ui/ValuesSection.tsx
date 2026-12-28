import { useId } from "react";
import { LargeSecondaryButton } from "./Buttons";
import { softSheen } from "./color";
import { shapePath } from "./shapes";
import "../styles/values-section.css";
/** Icon paths on a 24px grid, copied from the Values section of the components page. */
export const VALUE_ICON_PATHS = {
  travel: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  dining: "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7",
  learning: "M12 7v14M3 5h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z",
  health: "M12 21C5 15.5 2 12 2 8.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.5C22 12 19 15.5 12 21z",
  friendsAndFamily:
    "M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.87",
} as const;
export interface ValuePiece {
  /** The words, such as "Good food". Real text. */
  label: string;
  /** Token name for the shape color, such as "--category-coffee". */
  colorToken: string;
  /** Icon path on a 24px grid. See VALUE_ICON_PATHS. */
  iconPath: string;
}
/** The soft white streak over values-purple, from the page. */
const SECTION_BACKGROUND = `${softSheen(0.42)}, var(--values-purple)`;
function Piece({ piece }: { piece: ValuePiece }) {
  const gradientId = useId();
  const d = shapePath("other");
  const stops: Array<[number, number]> = [
    [0, 0.14], [0.28, 0.04], [0.48, 0.26], [0.58, 0.3], [0.66, 0.04], [1, 0],
  ];
  return (
    <li className="your-values__piece">
      <svg aria-hidden="true" viewBox="0 0 100 100" className="your-values__shape">
        <defs>
          <linearGradient id={gradientId} x1="0" y1=".12" x2="1" y2=".88">
            {stops.map(([offset, opacity]) => (
              <stop key={offset} offset={offset} stopOpacity={opacity} style={{ stopColor: "var(--surface)" }} />
            ))}
          </linearGradient>
        </defs>
        <path d={d} style={{ fill: `var(${piece.colorToken})` }} />
        <path d={d} fill={`url(#${gradientId})`} />
        <g transform="translate(25 25) scale(2.08)">
          <path
            d={piece.iconPath}
            fill="none"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ stroke: "var(--ink)" }}
          />
        </g>
      </svg>
      {piece.label}
    </li>
  );
}
/** The person's answers from 2.2 as white pieces, each with a colored shape and an icon. */
export function YourValues({ values, label = "Your values" }: { values: readonly ValuePiece[]; label?: string }) {
  return (
    <ul className="your-values" aria-label={label}>
      {values.map((v) => <Piece key={v.label} piece={v} />)}
    </ul>
  );
}
interface ValuesSectionProps {
  values: readonly ValuePiece[];
  /** Runs when the person taps "Update my values". */
  onUpdate: () => void;
  heading?: string;
  lead?: string;
  buttonLabel?: string;
}
/** The last dashboard section: full width on values-purple, with the person's values and one button. */
export function ValuesSection({
  values,
  onUpdate,
  heading = "Your values",
  lead = "What feels the most rewarding",
  buttonLabel = "Update my values",
}: ValuesSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="values-section" style={{ background: SECTION_BACKGROUND }}>
      <span aria-hidden="true" className="values-section__handle" />
      <h2 id={headingId} className="values-section__heading">{heading}</h2>
      <p className="values-section__lead">{lead}</p>
      <YourValues values={values} label={heading} />
      <div className="values-section__action">
        <LargeSecondaryButton onClick={onUpdate}>{buttonLabel}</LargeSecondaryButton>
      </div>
    </section>
  );
}
