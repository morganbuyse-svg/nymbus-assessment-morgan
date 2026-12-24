import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Raw purchases, any shape. The masking gate decides what leaves the server. */
export interface DataSource {
  list(): Promise<unknown[]>;
  /** The date the sample file counts as today (YYYY-MM-DD), or null when it names none. */
  today?(): Promise<string | null>;
}

const defaultPath = resolve(dirname(fileURLToPath(import.meta.url)), "../../data/sample-transactions.json");

export function sampleSource(path: string = defaultPath): DataSource {
  const read = async (): Promise<{ purchases?: unknown; today?: unknown }> => {
    const file: unknown = JSON.parse(await readFile(path, "utf8"));
    return typeof file === "object" && file !== null ? (file as { purchases?: unknown; today?: unknown }) : {};
  };
  return {
    async list() {
      const { purchases } = await read();
      return Array.isArray(purchases) ? purchases : [];
    },
    async today() {
      const { today } = await read();
      return typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : null;
    },
  };
}
