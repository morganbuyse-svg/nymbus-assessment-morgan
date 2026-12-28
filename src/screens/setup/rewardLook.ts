/** How each Reward tile on screen 2.2 is drawn: shape, color and icon, copied from the 2.2 page. */
import type { TileLook } from "../../ui/TileShape";
import { CATEGORY_ICON_PATHS, REWARD_ICON_PATHS } from "../../ui/icons";
/** Icon by name: a category's icon when it has one, otherwise the reward icons that no category uses. */
const iconPath = (name: string): string => REWARD_ICON_PATHS[name] ?? CATEGORY_ICON_PATHS[name];
const look = (shape: TileLook["shape"], color: string, icon: string): TileLook => ({
  shape,
  color: `var(${color})`,
  icon: iconPath(icon),
});
/** Keyed by reward id (the ids in the setup record). */
export const REWARD_LOOKS: Readonly<Record<string, TileLook>> = {
  home: look("other", "--brand-violet", "housing"),
  "good-food": look("dining", "--category-dining", "dining"),
  "getting-around": look("rides", "--category-rides", "rides"),
  health: look("other", "--category-health", "health"),
  entertainment: look("coffee", "--category-coffee", "entertainment"),
  technology: look("dining", "--brand-sky", "technology"),
  travel: look("other", "--category-travel", "travel"),
  style: look("shopping", "--category-shopping", "shopping"),
  learning: look("rides", "--reward-learning", "learning"),
  "friends-and-family": look("coffee", "--category-coffee", "friends-and-family"),
  giving: look("dining", "--category-going-out", "gift"),
  savings: look("shopping", "--category-rides", "savings"),
};
