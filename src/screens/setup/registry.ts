import type { ComponentType } from "react";
import { IntroScreen } from "./IntroScene";
import { Screen05 } from "./Screen05";
import { Screen06 } from "./Screen06";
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

/** One component for each setup screen id. */
export const SETUP_SCREENS: Record<SetupScreenId, ComponentType<SetupScreenProps>> = {
  "01": IntroScreen,
  "02": IntroScreen,
  "03": IntroScreen,
  "04": IntroScreen,
  "05": Screen05,
  "06": Screen06,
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
