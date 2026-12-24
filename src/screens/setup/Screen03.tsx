import { IntroScene } from "./IntroScene";
import type { SetupScreenProps } from "./types";

/** Screen 03 of the introduction. The app's registry renders all four through `IntroScreen`, so one scene stays mounted. */
export function Screen03(props: SetupScreenProps) {
  return <IntroScene {...props} initialStep={3} />;
}
