import { sampleSource, type DataSource } from "./sample";

export type { DataSource };

/** DATA_SOURCE unset, blank or "sample" gives sample data. Anything else throws a safe message. */
export function pickSource(env: NodeJS.ProcessEnv): DataSource {
  const value = env.DATA_SOURCE?.trim() ?? "";
  if (value === "" || value === "sample") return sampleSource();
  // Only the setting's name and the allowed value go in the message, never anything else from the environment.
  throw new Error(`DATA_SOURCE "${value.slice(0, 40)}" is not supported. Leave it unset or use "sample".`);
}
