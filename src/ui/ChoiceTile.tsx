import "../styles/choice-tile.css";
import { CategoryShape } from "./CategoryShape";
import { CheckIcon } from "./icons";

interface ChoiceTileProps {
  /** Words on the tile, such as "Dining out". */
  label: string;
  /** Category id for the shape and icon, such as "dining". */
  category: string;
  /** True when the person has picked this tile. */
  picked: boolean;
  /** Called when the tile is pressed. The parent owns the picked state. */
  onToggle: () => void;
  /** Dims an unpicked tile once the limit is reached. */
  faded?: boolean;
}

/** A 66px choice tile. Picked: 2.5px ink edge, ink check on the top right corner, aria-pressed. */
export function ChoiceTile({ label, category, picked, onToggle, faded = false }: ChoiceTileProps) {
  const cls = `choice-tile${picked ? " choice-tile--picked" : ""}${faded ? " choice-tile--faded" : ""}`;
  return (
    <button type="button" className={cls} aria-pressed={picked} onClick={onToggle}>
      <span aria-hidden="true" className="choice-tile__shape">
        <CategoryShape category={category} size={40} />
      </span>
      <span className="choice-tile__label">{label}</span>
      {picked && (
        <span aria-hidden="true" className="choice-tile__check" data-testid="choice-tile-check">
          <CheckIcon size={15} strokeWidth={3.6} />
        </span>
      )}
    </button>
  );
}
