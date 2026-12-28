/**
 * Runs the import machine's effects. The machine decides; this class calls the API
 * client and the Plaid window, waits where the machine says to wait, and feeds each
 * result back in as an event. Plain TypeScript, no React, so tests drive it directly.
 * Any state change makes older in-flight work stale, and stale answers are dropped.
 */
import * as defaultApi from "../api/client";
import { failureKind, type ApiResult } from "../api/client";
import type { LinkLauncher } from "../plaid/launcher";
import {
  CHECK_EVERY_MS,
  importReducer,
  initialImportState,
  type Effect,
  type ImportEvent,
  type ImportState,
} from "./importMachine";
import type { SetupSource } from "./record";

export type RunnerApi = Pick<
  typeof defaultApi,
  "linkToken" | "exchange" | "chooseSample" | "importCheck"
>;

/** Events a caller may send. The runner adds `now`. */
export type RunnerEvent =
  | { t: "choose-bank" }
  | { t: "choose-sample" }
  | { t: "retry" };

export interface RunnerOptions {
  launcher: LinkLauncher;
  api?: RunnerApi;
  now?: () => number;
  /** Called with every new machine state. */
  onChange(state: ImportState): void;
  /** Called after an accepted event, for the shell to keep the setup record in step. */
  onEvent?(event: ImportEvent): void;
  /** The server has no Source for this visitor (409). The runner has already gone back to idle. */
  onNoSource(): void;
}

export class ImportRunner {
  state: ImportState = initialImportState;
  private run = 0;
  private active = true;
  private linkToken = "";
  private publicToken = "";
  private readonly api: RunnerApi;
  private readonly now: () => number;

  constructor(private readonly options: RunnerOptions) {
    this.api = options.api ?? defaultApi;
    this.now = options.now ?? Date.now;
  }

  /** Start (or restart, after React remounts) running effects. */
  attach(): void {
    this.active = true;
  }

  /** Stop: pending answers and waits are ignored from now on. */
  detach(): void {
    this.active = false;
    this.run += 1;
  }

  send(event: RunnerEvent | ImportEvent): void {
    const full = this.withClock(event);
    const prev = this.state;
    const step = importReducer(prev, full);
    if (step.state !== prev) {
      this.state = step.state;
      this.run += 1;
      this.options.onChange(step.state);
      this.options.onEvent?.(full);
    }
    if (step.effects.length > 0) void this.execute(step.effects, step.state, this.run);
  }

  /** Back to idle, dropping anything in flight. */
  reset(): void {
    this.run += 1;
    this.state = initialImportState;
    this.options.onChange(this.state);
  }

  /** Pick up an import the record says was started: sample again, or check the bank connection. */
  resume(source: SetupSource): void {
    if (this.state.tag !== "idle") return;
    if (source === "sample") {
      this.send({ t: "choose-sample" });
      return;
    }
    // A bank import resumes by checking the existing connection, with no new login.
    this.state = { tag: "problem", kind: "slow", retry: "check" };
    this.send({ t: "retry" });
  }

  private withClock(event: RunnerEvent | ImportEvent): ImportEvent {
    if (event.t === "choose-sample" || event.t === "retry") {
      return { ...event, now: this.now() } as ImportEvent;
    }
    return event as ImportEvent;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
  }

  private stale(id: number): boolean {
    return !this.active || id !== this.run;
  }

  private fail(result: Exclude<ApiResult<unknown>, { ok: true }>): void {
    const kind = failureKind(result);
    if (kind === "no-source") {
      this.reset();
      this.options.onNoSource();
      return;
    }
    this.send({ t: "failure", kind });
  }

  private async execute(effects: Effect[], state: ImportState, id: number): Promise<void> {
    for (const effect of effects) {
      if (this.stale(id)) return;
      switch (effect) {
        case "request-token": {
          const r = await this.api.linkToken();
          if (this.stale(id)) return;
          if (!r.ok) return this.fail(r);
          this.linkToken = (r.data.linkToken);
          this.send({ t: "token-ok" });
          return;
        }
        case "open-link": {
          const r = await this.options.launcher.open(this.linkToken);
          if (this.stale(id)) return;
          if (r.kind === "success") {
            this.publicToken = (r.publicToken);
            this.send({ t: "link-success" });
          } else if (r.kind === "exit") {
            this.send({ t: "link-exit", hadError: r.hadError });
          } else {
            this.send({ t: "link-load-failed" });
          }
          return;
        }
        case "exchange": {
          const r = await this.api.exchange(this.publicToken);
          if (this.stale(id)) return;
          // The public token is single use. Forget it either way.
          if (!r.ok) return this.fail(r);
          this.publicToken = "";
          this.send({ t: "exchange-ok", now: this.now() });
          return;
        }
        case "set-sample": {
          const r = await this.api.chooseSample();
          if (this.stale(id)) return;
          if (!r.ok) return this.fail(r);
          break;
        }
        case "check-after-3s": {
          await this.sleep(CHECK_EVERY_MS);
          if (this.stale(id)) return;
          const r = await this.api.importCheck();
          if (this.stale(id)) return;
          if (!r.ok) return this.fail(r);
          const result =
            r.data.status === "ready"
              ? { ready: r.data.lastWeekCount }
              : r.data.status === "failed" || r.data.status === "needs-login"
                ? ("failed" as const)
                : ("waiting" as const);
          this.send({ t: "check", result, now: this.now() });
          return;
        }
        case "wait-for-hold": {
          if (state.tag !== "importing") return;
          await this.sleep(state.holdUntil - this.now());
          if (this.stale(id)) return;
          this.send({ t: "tick", now: this.now() });
          return;
        }
      }
    }
  }
}
