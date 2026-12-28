import type { ComponentType } from "react";
import { IntroScene, IntroScreen } from "./IntroScene";
import { RewardsScreen, SpendingTypesScreen } from "./PicksScreen";
import { Screen07 } from "./Screen07";
import { Screen08 } from "./Screen08";
import { Screen09 } from "./Screen09";
import { Screen19 } from "./Screen19";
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
  "07": Screen07,
  "08": Screen08,
  "09": Screen09,
  "19": Screen19,
  "20": Screen20,
  "21": Screen21,
  "22": Screen22,
  "25": Screen25,
  "26": Screen26,
  settings: SettingsScreen,
};
