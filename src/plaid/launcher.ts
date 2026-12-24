/**
 * Plaid's window (Link). The real launcher adds Plaid's script to the page only
 * when `open` is first called, so the sample path never loads it.
 * Plaid's own window handles bank logins. Nothing is built inside it.
 */

export type LinkResult =
  | { kind: "success"; publicToken: string }
  | { kind: "exit"; hadError: boolean }
  | { kind: "load-failed" };

export interface LinkLauncher {
  open(linkToken: string): Promise<LinkResult>;
}

export const PLAID_LINK_SCRIPT_URL =
  "https://cdn.plaid.com/link/v2/stable/link-initialize.js";

interface PlaidHandler {
  open(): void;
  exit(options?: { force?: boolean }): void;
  destroy(): void;
}

interface PlaidGlobal {
  create(config: {
    token: string;
    onSuccess: (publicToken: string, metadata: unknown) => void;
    onExit: (error: unknown | null, metadata: unknown) => void;
  }): PlaidHandler;
}

declare global {
  interface Window {
    Plaid?: PlaidGlobal;
  }
}

let scriptPromise: Promise<boolean> | null = null;
let pending: Promise<LinkResult> | null = null;

function loadScript(): Promise<boolean> {
  if (window.Plaid) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = PLAID_LINK_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Plaid));
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.head.appendChild(script);
  }).then((ok) => {
    // Allow a later retry after a failed load.
    if (!ok) scriptPromise = null;
    return ok;
  });
  return scriptPromise;
}

function run(linkToken: string): Promise<LinkResult> {
  return loadScript().then(
    (loaded) =>
      new Promise<LinkResult>((resolve) => {
        if (!loaded || !window.Plaid) {
          resolve({ kind: "load-failed" });
          return;
        }
        let handler: PlaidHandler | null = null;
        const finish = (result: LinkResult) => {
          try {
            handler?.destroy();
          } catch {
            // Cleaning up must never hide the result.
          }
          handler = null;
          resolve(result);
        };
        try {
          handler = window.Plaid.create({
            token: (linkToken),
            onSuccess: (publicToken) => finish({ kind: "success", publicToken }),
            onExit: (error) => finish({ kind: "exit", hadError: error != null }),
          });
          handler.open();
        } catch {
          finish({ kind: "load-failed" });
        }
      }),
  );
}

export const realLauncher: LinkLauncher = {
  open(linkToken: string): Promise<LinkResult> {
    // A second open while one is pending joins the first, so a double tap opens one window.
    if (pending) return pending;
    const current = run(linkToken).finally(() => {
      if (pending === current) pending = null;
    });
    pending = current;
    return current;
  },
};
