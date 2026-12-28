/**
 * secretScan: finds secret-shaped values where they must never appear.
 *
 * Tests plant random, made-up secrets (never real ones), run a flow, then hand
 * every place a secret could leak to `scanForSecrets`: response bodies, headers,
 * cookies, captured log lines and the built browser code.
 * Requirements 15.9, 19.2. Never reads `.env`.
 */
import * as fc from "fast-check";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export type SecretKind = "clientId" | "secret" | "accessToken" | "publicToken" | "linkToken";

export type PlantedSecrets = Record<SecretKind, string>;

const HEX = "0123456789abcdef".split("");

const hex = (length: number) =>
  fc.array(fc.constantFrom(...HEX), { minLength: length, maxLength: length }).map((c) => c.join(""));

/** Plaid-shaped secrets. All random and made up; the long hex tail keeps them unique. */
export const secretArbitraries: Record<SecretKind, fc.Arbitrary<string>> = {
  clientId: hex(24),
  secret: hex(30),
  accessToken: hex(32).map((h) => `access-sandbox-${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 32)}`),
  publicToken: hex(32).map((h) => `public-sandbox-${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 32)}`),
  linkToken: hex(32).map((h) => `link-sandbox-${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 32)}`),
};

/** A set of five different random secrets, one of each kind. */
export const plantedSecretsArbitrary: fc.Arbitrary<PlantedSecrets> = fc
  .record(secretArbitraries)
  .filter((s) => new Set(Object.values(s)).size === 5);

/** Generic shapes of Plaid credentials, to catch a secret the test did not plant. */
export const SECRET_SHAPES: readonly RegExp[] = [
  /\b(?:access|public|link)-(?:sandbox|development|production)-[0-9a-f-]{8,}/i,
  /\b(?:client[_-]?id|secret|access[_-]?token|public[_-]?token|link[_-]?token)["']?\s*[:=]\s*["']?[0-9a-f]{20,}/i,
];

export type ScanSources = {
  /** Response bodies, as text (stringify JSON first). */
  bodies?: readonly string[];
  /** Response headers, in any form fetch, supertest or Node gives. */
  headers?: ReadonlyArray<Headers | Record<string, unknown> | undefined>;
  /** Set-Cookie values and any Cookie values the server saw. */
  cookies?: readonly string[];
  /** Captured console or logger lines. Each argument is stringified. */
  logs?: ReadonlyArray<unknown>;
  /** Built browser files, as text. See `readBuiltBrowserCode`. */
  browserCode?: readonly string[];
};

export type SecretHit = {
  where: keyof ScanSources;
  /** Which planted value or shape matched. The matched text is never included. */
  match: string;
  index: number;
};

function stringify(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function headerText(h: Headers | Record<string, unknown> | undefined): string {
  if (!h) return "";
  if (typeof Headers !== "undefined" && h instanceof Headers) {
    return [...h.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
  }
  return Object.entries(h)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
    .join("\n");
}

/** Decoded forms of a value, so URL-encoded or JSON-escaped copies are found too. */
function variants(value: string): string[] {
  const out = new Set([value, encodeURIComponent(value), JSON.stringify(value).slice(1, -1)]);
  out.add(Buffer.from(value).toString("base64"));
  return [...out];
}

/**
 * Looks for every planted value (and the values of the environment variables a
 * test set) plus the generic secret shapes. Returns hits that name the place and
 * the kind, but never the matched text, so a failure can't leak a secret itself.
 */
export function scanForSecrets(
  sources: ScanSources,
  options: { planted?: Partial<Record<string, string>>; envValues?: Record<string, string | undefined> } = {},
): SecretHit[] {
  const needles: Array<{ label: string; value: string }> = [];
  for (const [label, value] of Object.entries(options.planted ?? {})) {
    if (value) needles.push({ label: `planted:${label}`, value });
  }
  for (const [name, value] of Object.entries(options.envValues ?? {})) {
    // Very short values (such as "1" or "sample") would match everywhere.
    if (value && value.length >= 8) needles.push({ label: `env:${name}`, value });
  }

  const places: Array<[keyof ScanSources, string[]]> = [
    ["bodies", [...(sources.bodies ?? [])]],
    ["headers", (sources.headers ?? []).map(headerText)],
    ["cookies", [...(sources.cookies ?? [])]],
    ["logs", (sources.logs ?? []).map(stringify)],
    ["browserCode", [...(sources.browserCode ?? [])]],
  ];

  const hits: SecretHit[] = [];
  for (const [where, texts] of places) {
    for (const text of texts) {
      for (const { label, value } of needles) {
        for (const form of variants(value)) {
          const index = text.indexOf(form);
          if (index !== -1) {
            hits.push({ where, match: label, index });
            break;
          }
        }
      }
      for (const shape of SECRET_SHAPES) {
        const m = shape.exec(text);
        if (m) hits.push({ where, match: `shape:${shape.source.slice(0, 24)}`, index: m.index });
      }
    }
  }
  return hits;
}

/** Throws with places and kinds only. Never prints a matched value. */
export function expectNoSecrets(sources: ScanSources, options?: Parameters<typeof scanForSecrets>[1]): void {
  const hits = scanForSecrets(sources, options);
  if (hits.length > 0) {
    const lines = hits.map((h) => `  - ${h.match} found in ${h.where} at offset ${h.index}`);
    throw new Error(`Secret-shaped values leaked:\n${lines.join("\n")}`);
  }
}

/** Reads the built browser files (default `dist`) as text. Returns [] when there is no build. */
export function readBuiltBrowserCode(dir = join(process.cwd(), "dist")): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|mjs|css|html|map|json)$/.test(name)) files.push(readFileSync(p, "utf8"));
    }
  };
  walk(dir);
  return files;
}

/** Captures console output so a test can pass the lines to `scanForSecrets`. Call `restore()` when done. */
export function captureLogs(): { lines: string[]; restore: () => void } {
  const lines: string[] = [];
  const methods = ["log", "info", "warn", "error", "debug"] as const;
  const originals = methods.map((m) => console[m]);
  methods.forEach((m) => {
    console[m] = (...args: unknown[]) => {
      lines.push(args.map(stringify).join(" "));
    };
  });
  const write = process.stdout.write.bind(process.stdout);
  const werr = process.stderr.write.bind(process.stderr);
  const grab = (chunk: unknown) => {
    lines.push(stringify(typeof chunk === "string" ? chunk : Buffer.from(chunk as Uint8Array).toString()));
    return true;
  };
  process.stdout.write = grab as typeof process.stdout.write;
  process.stderr.write = grab as typeof process.stderr.write;
  return {
    lines,
    restore() {
      methods.forEach((m, i) => {
        console[m] = originals[i] as never;
      });
      process.stdout.write = write;
      process.stderr.write = werr;
    },
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Records everything a flow lets out (bodies, headers, cookies) so one scan can
 * cover it. Link-token routes must hand the browser a link token, so their
 * bodies are kept apart: the scan skips only that one value for them.
 */
export function createFlowRecorder() {
  const bodies: string[] = [];
  const linkBodies: string[] = [];
  const headers: Array<Record<string, unknown>> = [];
  const cookies: string[] = [];
  const statuses: Array<{ status: number; body: Record<string, unknown> }> = [];
  return {
    bodies,
    linkBodies,
    headers,
    cookies,
    statuses,
    note<R extends { text?: string; headers: Record<string, unknown>; status: number; body: any }>(res: R, linkRoute = false): R {
      (linkRoute && res.status === 200 ? linkBodies : bodies).push(res.text ?? "");
      headers.push(res.headers);
      const sc = res.headers["set-cookie"] as unknown as string[] | undefined;
      if (sc) cookies.push(...sc);
      statuses.push({ status: res.status, body: res.body as Record<string, unknown> });
      return res;
    },
    /** Link tokens may appear only in successful link-token bodies. Everything else is scanned for all three tokens. */
    scan(planted: Partial<Record<string, string>>, logs: ReadonlyArray<unknown>, browserCode: readonly string[]): SecretHit[] {
      const { linkToken: _allowed, ...withoutLink } = planted;
      void _allowed;
      return [
        ...scanForSecrets({ bodies, headers, cookies, logs, browserCode }, { planted }),
        ...scanForSecrets({ bodies: linkBodies }, { planted: withoutLink }),
      ];
    },
  };
}
