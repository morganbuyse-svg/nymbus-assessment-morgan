import { ProblemScreen } from "./ProblemScreen";
import type { SetupScreenProps } from "./types";

/** Screen 26. A thin wrapper over the shared problem screen. */
export function Screen26({ navigate, dispatchImport }: SetupScreenProps) {
  return <ProblemScreen kind="server-down" navigate={navigate} dispatchImport={dispatchImport} />;
}
