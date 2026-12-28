import "../styles/choice-tile.css";
import { categoryShapeKey, categoryToken } from "../domain/categories";
import { CheckIcon, categoryIconPath } from "./icons";
import { TileShape, type TileLook } from "./TileShape";
interface ChoiceTileBase {
  /** Words on the tile, such as "Dining out". */
  label: string;
  /** True when the person has picked this tile. */
  picked: boolean;
  /** Called when the tile is pressed. The parent owns the picked state. */
  onToggle: () => void;
  /** Dims an unpicked tile. Screens 2.1 and 2.2 never use it: nothing fades there. */
  faded?: boolean;
}
/** Give exactly one of `category` (the shape, color and icon of a category) or `look` (a Reward's own drawing). */
export type ChoiceTileProps = ChoiceTileBase &
  ({ category: string; look?: never } | { look: TileLook; category?: never });
/** A 66px choice tile. Picked: 2.5px ink edge, ink check on the top right corner, aria-pressed. */
export function ChoiceTile({ label, category, look, picked, onToggle, faded = false }: ChoiceTileProps) {
  const cls = `choice-tile${picked ? " choice-tile--picked" : ""}${faded ? " choice-tile--faded" : ""}`;
  const drawing: TileLook =
    look ?? {
      shape: categoryShapeKey(category),
      color: `var(${categoryToken(category)})`,
      icon: categoryIconPath(category),
    };
  return (
    <button type="button" className={cls} aria-pressed={picked} onClick={onToggle}>
      <span aria-hidden="true" className="choice-tile__shape">
        <TileShape {...drawing} />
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
