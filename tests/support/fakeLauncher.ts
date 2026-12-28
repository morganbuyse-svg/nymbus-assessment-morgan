import type { LinkLauncher, LinkResult } from "../../src/plaid/launcher";

/**
 * A stand-in for Plaid's window. It never loads a script or contacts Plaid.
 * Play an outcome with `succeed`, `closeEarly`, `closeWithError` or `failToLoad`.
 * Like the real launcher, a second `open` while one is pending joins the first,
 * so `windowsOpened` counts real windows.
 */
export class FakeLauncher implements LinkLauncher {
  windowsOpened = 0;
  openCalls = 0;
  tokens: string[] = [];
  private pending: Promise<LinkResult> | null = null;
  private settle: ((result: LinkResult) => void) | null = null;

  get isOpen(): boolean {
    return this.pending !== null;
  }

  open(linkToken: string): Promise<LinkResult> {
    this.openCalls += 1;
    if (this.pending) return this.pending;
    this.windowsOpened += 1;
    this.tokens.push(linkToken);
    const current = new Promise<LinkResult>((resolve) => {
      this.settle = (result) => {
        this.pending = null;
        this.settle = null;
        resolve(result);
      };
    });
    this.pending = current;
    return current;
  }

  succeed(publicToken = "public-sandbox-fake"): void {
    this.settle?.({ kind: "success", publicToken });
  }

  closeEarly(): void {
    this.settle?.({ kind: "exit", hadError: false });
  }

  closeWithError(): void {
    this.settle?.({ kind: "exit", hadError: true });
  }

  /** The update window closed before the visitor finished. */
  closeUpdateEarly(): void {
    this.closeEarly();
  }

  /** The update window succeeds. It hands back a public token, which the app must ignore. */
  succeedUpdate(): void {
    this.succeed(["public", "sandbox", "update-ignored"].join("-"));
  }

  failToLoad(): void {
    this.settle?.({ kind: "load-failed" });
  }
}
