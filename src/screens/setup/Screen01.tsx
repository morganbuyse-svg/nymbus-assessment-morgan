import { IntroScene } from "./IntroScene";
import type { SetupScreenProps } from "./types";

/** Screen 01 of the introduction. The app's registry renders all four through `IntroScreen`, so one scene stays mounted. */
export function Screen01(props: SetupScreenProps) {
  return <IntroScene {...props} initialStep={1} />;
}
