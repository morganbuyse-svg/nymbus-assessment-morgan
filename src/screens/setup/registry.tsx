import type { ComponentType } from "react";
import { IntroScene, IntroScreen } from "./IntroScene";
import { RewardsScreen, SpendingTypesScreen } from "./PicksScreen";
import { Screen3_1 } from "./Screen3_1";
import { ReviewIntro } from "../review/ReviewIntro";
import { DeleteSheet } from "./DeleteSheet";
import { Screen20 } from "./Screen20";
import { Screen21 } from "./Screen21";
import { Screen22 } from "./Screen22";
import { Screen25 } from "./Screen25";
import { Screen26 } from "./Screen26";
import { SettingsScreen } from "./SettingsScreen";
import type { SetupScreenId, SetupScreenProps } from "./types";

/** Back from 2.1 opens the last introduction screen, 1.3 (Onboarding Requirement 5.6). */
function IntroAtWhy(props: SetupScreenProps) {
  return <IntroScene {...props} initialScreen="1.3" />;
}
/** One component for each setup screen id. */
export const SETUP_SCREENS: Record<SetupScreenId, ComponentType<SetupScreenProps>> = {
  "1.1": IntroScreen,
  "1.2": IntroScreen,
  "1.3": IntroAtWhy,
  "2.1": SpendingTypesScreen,
  "2.2": RewardsScreen,
  "3.1": Screen3_1,
  // 4.1 and 4.2 are one component, so the badge stays mounted when 4.1 turns into 4.2.
  "4.1": ReviewIntro,
  "4.2": ReviewIntro,
  "3.8": DeleteSheet,
  "3.2": Screen20,
  "3.3": Screen21,
  "3.4": Screen22,
  "3.5": Screen25,
  "3.6": Screen26,
  settings: SettingsScreen,
};
