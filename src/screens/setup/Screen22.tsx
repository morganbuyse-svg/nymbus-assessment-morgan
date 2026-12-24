import { ProblemScreen } from "./ProblemScreen";
import type { SetupScreenProps } from "./types";

/** Screen 22. A thin wrapper over the shared problem screen. */
export function Screen22({ navigate, dispatchImport }: SetupScreenProps) {
  return <ProblemScreen kind="slow" navigate={navigate} dispatchImport={dispatchImport} />;
}
