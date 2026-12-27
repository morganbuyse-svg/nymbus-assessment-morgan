export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export type Config = {
  port: number;
  dataSource: "sample" | "plaid";
  bankAvailable: boolean;
  /** Proxy hops to trust for X-Forwarded-For. false (the default) ignores forwarded headers. */
  trustProxy?: number | false;
  /** True on a hosted copy: the session cookie is always Secure. */
  hosted?: boolean;
  plaid?: { clientId: string; secret: string };
};

// A blank or whitespace-only value counts as unset.
function read(env: Record<string, string | undefined>, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value.trim() === "" ? undefined : value.trim();
}

function cut(value: string): string {
  return value.length > 20 ? value.slice(0, 20) : value;
}

// Throws ConfigError. Messages name a variable and never include a Plaid value.
export function readConfig(env: Record<string, string | undefined>): Config {
  const rawPort = read(env, "PORT");
  let port = 3000;
  if (rawPort !== undefined) {
    port = Number(rawPort);
    if (!/^\d+$/.test(rawPort) || port > 65535) {
      throw new ConfigError("PORT must be a whole number from 0 to 65535");
    }
  }

  const rawHops = read(env, "TRUST_PROXY");
  let trustProxy: number | false = false;
  if (rawHops !== undefined) {
    trustProxy = Number(rawHops);
    if (!/^\d{1,2}$/.test(rawHops) || trustProxy < 1 || trustProxy > 10) {
      throw new ConfigError("TRUST_PROXY must be a whole number from 1 to 10, or unset");
    }
  }
  const hosted = read(env, "HOSTED") === "true";
  const rawSource = read(env, "DATA_SOURCE") ?? "sample";
  if (rawSource !== "sample" && rawSource !== "plaid") {
    throw new ConfigError(`DATA_SOURCE must be sample or plaid, got ${cut(rawSource)}`);
  }

  if (rawSource === "sample") {
    return { port, dataSource: "sample", bankAvailable: false, trustProxy, hosted };
  }

  const clientId = read(env, "PLAID_CLIENT_ID");
  if (clientId === undefined) throw new ConfigError("PLAID_CLIENT_ID is required when DATA_SOURCE=plaid");
  const secret = read(env, "PLAID_SECRET");
  if (secret === undefined) throw new ConfigError("PLAID_SECRET is required when DATA_SOURCE=plaid");
  if (read(env, "PLAID_ENV") !== "sandbox") {
    throw new ConfigError("Only PLAID_ENV=sandbox is supported");
  }

  return { port, dataSource: "plaid", bankAvailable: true, trustProxy, hosted, plaid: { clientId, secret } };
}
