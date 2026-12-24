import { ProblemScreen } from "./ProblemScreen";
import type { SetupScreenProps } from "./types";

/** Screen 25. A thin wrapper over the shared problem screen. */
export function Screen25({ navigate, dispatchImport }: SetupScreenProps) {
  return <ProblemScreen kind="no-recent" navigate={navigate} dispatchImport={dispatchImport} />;
}
