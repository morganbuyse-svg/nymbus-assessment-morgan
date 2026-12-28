import "../styles/shredder-picture.css";
/**
 * The picture above "Delete everything?" (screen 3.8): a card feeding into a shredder.
 * Decorative, so it is hidden from screen readers. Drawn from the 3.8 design page.
 */
const BARS = [
  { x: 117, h: 52 },
  { x: 136, h: 68 },
  { x: 155, h: 44 },
  { x: 174, h: 74 },
  { x: 193, h: 56 },
  { x: 212, h: 64 },
];
export function ShredderPicture() {
  return (
    <div className="shredder-picture" aria-hidden="true" data-part="shredder-picture">
      <svg viewBox="0 0 342 176" preserveAspectRatio="xMidYMid meet" className="shredder-picture__svg">
        <g transform="translate(171 40) rotate(0)">
          <rect x="-56" y="-75" width="112" height="150" rx="15.7" fill="var(--category-dining)" />
          <polygon points="-2.2,-75 26.9,-75 -6.7,75 -35.8,75" fill="var(--surface)" fillOpacity=".26" />
          <circle cx="-31.4" cy="-51" r="10.1" fill="var(--ink)" />
          <rect x="-41.4" y="24" width="58.2" height="12.8" rx="6" fill="var(--ink)" />
          <rect x="-41.4" y="45" width="38.1" height="7.5" rx="3.8" fill="var(--ink)" fillOpacity=".5" />
        </g>
        <rect x="60" y="72" width="222" height="120" fill="var(--category-coffee)" />
        {BARS.map((bar) => (
          <rect key={bar.x} x={bar.x} y="88" width="13" height={bar.h} rx="3" fill="var(--category-dining)" />
        ))}
        <rect x="66" y="66" width="210" height="30" rx="15" fill="var(--ink)" />
        <circle cx="252" cy="81" r="5" fill="var(--worth-it)" />
      </svg>
      <span className="shredder-picture__sheen" />
    </div>
  );
}
