/**
 * Keeps every test off the real Plaid network and off real Plaid keys.
 *
 * - Clears every PLAID_* variable from the environment before each test.
 *   This file never reads `.env`.
 * - Fails any test that fetches a plaid.com host or loads Plaid's script.
 *   The request is rejected with a clear message, and the test fails at the
 *   end even if the code under test swallows that error.
 *
 * Wired in through `setupFiles` in vite.config.ts.
 */
import { afterEach, beforeEach } from "vitest";

const PLAID_HOST = /(^|\.)plaid\.com$/i;

let violations: string[] = [];

function message(kind: string, target: string): string {
  return (
    `Tests must not reach Plaid: ${kind} ${target}. ` +
    `Use FakePlaid (tests/support/fakePlaid.ts) or FakeLauncher instead.`
  );
}

function isPlaidUrl(input: unknown): boolean {
  let raw: string;
  if (typeof input === "string") raw = input;
  else if (input instanceof URL) raw = input.href;
  else if (input && typeof (input as { url?: unknown }).url === "string") raw = (input as { url: string }).url;
  else return false;
  try {
    return PLAID_HOST.test(new URL(raw, "http://localhost").hostname);
  } catch {
    return false;
  }
}

function block(kind: string, input: unknown): Error {
  const target = isPlaidUrl(input) ? String(typeof input === "string" ? input : (input as { url?: string; href?: string }).url ?? (input as URL).href) : "";
  const text = message(kind, target);
  violations.push(text);
  return new Error(text);
}

function clearPlaidEnv(): void {
  for (const name of Object.keys(process.env)) {
    if (name.startsWith("PLAID_")) delete process.env[name];
  }
}

function installFetchGuard(): void {
  const original = globalThis.fetch;
  if (!original || (original as { __noPlaid?: boolean }).__noPlaid) return;
  const guarded = function (input: RequestInfo | URL, init?: RequestInit) {
    if (isPlaidUrl(input)) return Promise.reject(block("fetch of", input));
    return original.call(globalThis, input, init);
  };
  (guarded as unknown as { __noPlaid: boolean }).__noPlaid = true;
  globalThis.fetch = guarded as typeof fetch;
}

function installScriptGuard(): void {
  if (typeof HTMLScriptElement === "undefined") return;
  const proto = HTMLScriptElement.prototype;
  if ((proto as unknown as { __noPlaid?: boolean }).__noPlaid) return;
  (proto as unknown as { __noPlaid: boolean }).__noPlaid = true;

  const desc = Object.getOwnPropertyDescriptor(proto, "src");
  if (desc?.set && desc.get) {
    Object.defineProperty(proto, "src", {
      configurable: true,
      enumerable: desc.enumerable,
      get: desc.get,
      set(value: string) {
        if (isPlaidUrl(value)) {
          // Leave the script without a source so nothing loads, and record it.
          block("loading the script", value);
          this.dispatchEvent(new Event("error"));
          return;
        }
        desc.set!.call(this, value);
      },
    });
  }

  const originalSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name: string, value: string) {
    if (this instanceof HTMLScriptElement && name.toLowerCase() === "src" && isPlaidUrl(value)) {
      block("loading the script", value);
      this.dispatchEvent(new Event("error"));
      return;
    }
    return originalSetAttribute.call(this, name, value);
  };
}

function installXhrGuard(): void {
  if (typeof XMLHttpRequest === "undefined") return;
  const proto = XMLHttpRequest.prototype;
  if ((proto as unknown as { __noPlaid?: boolean }).__noPlaid) return;
  (proto as unknown as { __noPlaid: boolean }).__noPlaid = true;
  const originalOpen = proto.open;
  proto.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    if (isPlaidUrl(url)) throw block("request to", url);
    return (originalOpen as (...a: unknown[]) => void).call(this, method, url, ...rest);
  } as typeof proto.open;
}

clearPlaidEnv();
installFetchGuard();
installScriptGuard();
installXhrGuard();

beforeEach(() => {
  violations = [];
  clearPlaidEnv();
  // Tests that replace fetch with a stub get the guard back for the next test.
  installFetchGuard();
});

afterEach(() => {
  const found = violations;
  violations = [];
  if (found.length > 0) throw new Error(found.join("\n"));
});

/** For this file's own test: the messages recorded so far in the current test. */
export function takePlaidViolations(): string[] {
  const found = violations;
  violations = [];
  return found;
}
