import { ProblemScreen } from "./ProblemScreen";
import type { SetupScreenProps } from "./types";

/** Screen 21. A thin wrapper over the shared problem screen. */
export function Screen21({ navigate, dispatchImport }: SetupScreenProps) {
  return <ProblemScreen kind="error" navigate={navigate} dispatchImport={dispatchImport} />;
}
