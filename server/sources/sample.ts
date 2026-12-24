import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/** Raw purchases, any shape. The masking gate decides what leaves the server. */
export interface DataSource {
  list(): Promise<unknown[]>;
}

const defaultPath = fileURLToPath(new URL("../../data/sample-transactions.json", import.meta.url));

export function sampleSource(path: string = defaultPath): DataSource {
  return {
    async list() {
      const file: unknown = JSON.parse(await readFile(path, "utf8"));
      const purchases =
        typeof file === "object" && file !== null ? (file as { purchases?: unknown }).purchases : undefined;
      return Array.isArray(purchases) ? purchases : [];
    },
  };
}
