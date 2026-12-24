import { ProblemScreen } from "./ProblemScreen";
import type { SetupScreenProps } from "./types";

/** Screen 20. A thin wrapper over the shared problem screen. */
export function Screen20({ navigate, dispatchImport }: SetupScreenProps) {
  return <ProblemScreen kind="closed" navigate={navigate} dispatchImport={dispatchImport} />;
}
