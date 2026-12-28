/**
 * Shared pieces for the flow tests: the real `createApp` server on a local port, a
 * `fetch` that carries the browser's cookie to it, and helpers that wait for real
 * network answers while the app's timers run on a fake clock.
 * Nothing here contacts Plaid. The bank is always `FakePlaid`, the window `FakeLauncher`.
 */
import { act, fireEvent, screen } from "@testing-library/react";
import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as realSleep } from "node:timers/promises";
import { vi } from "vitest";
import { createApp } from "../../server/app";
import { readConfig, type Config } from "../../server/config";
import { pickSource } from "../../server/sources";
import { DISCRETIONARY } from "../../src/domain/categories";
import { clearSetupMemory, emptySetup, saveSetup } from "../../src/setup/record";
import type { FakePlaid } from "../support/fakePlaid";

export const bankConfig: Config = { port: 0, dataSource: "plaid", bankAvailable: true };
export const sampleOnlyConfig: Config = readConfig({});

// The setup file already wrapped fetch to refuse Plaid hosts. Keep that guard underneath.
const guardedFetch = globalThis.fetch;

export class Backend {
  /** Every request line the server logged. */
  readonly logLines: string[] = [];
  /** Every response body the browser received. */
  readonly bodies: string[] = [];
  /** When true, the server is "not answering": every request fails like a dead network. */
  down = false;
  private server!: Server;
  private handler!: RequestListener;
  private port = 0;
  private readonly jar = new Map<string, string>();

  async start(plaid: FakePlaid | null, config: Config = bankConfig): Promise<this> {
    this.handler = this.makeApp(plaid, config);
    this.server = createServer((req, res) => this.handler(req, res));
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    this.port = (this.server.address() as AddressInfo).port;
    return this;
  }

  /** A restart: a new app with an empty session store. The browser still holds its old cookie. */
  restart(plaid: FakePlaid | null, config: Config = bankConfig): void {
    this.handler = this.makeApp(plaid, config);
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  get cookie(): string {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  private makeApp(plaid: FakePlaid | null, config: Config): RequestListener {
    const app = createApp(pickSource({}), (line) => this.logLines.push(line), undefined, { config, plaid });
    return app as unknown as RequestListener;
  }

  /** What the page's `fetch` does while this is installed. */
  fetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    if (this.down) throw new TypeError("fetch failed");
    // jsdom's AbortSignal is not the one Node's fetch accepts, so abort is handled here.
    const { signal, headers, ...rest } = init;
    const sent = new Headers(headers);
    if (this.jar.size > 0) sent.set("cookie", this.cookie);
    const call = guardedFetch(`http://127.0.0.1:${this.port}${String(input)}`, { ...rest, headers: sent });
    const aborted = new Promise<never>((_, reject) => {
      const stop = () => reject(new DOMException("Aborted", "AbortError"));
      if (signal?.aborted) stop();
      else signal?.addEventListener("abort", stop);
    });
    const res = await Promise.race([call, aborted]);
    for (const line of res.headers.getSetCookie()) {
      const [pair = "", ...attrs] = line.split(";").map((s) => s.trim());
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      const cleared = value === "" || attrs.some((a) => /^max-age=0$/i.test(a) || /^expires=.*1970/i.test(a));
      if (cleared) this.jar.delete(name);
      else this.jar.set(name, value);
    }
    this.bodies.push(await res.clone().text());
    return res;
  };

  /** The purchases the server would give this browser now. */
  async purchases(): Promise<{ id: string; store: string }[]> {
    const res = await this.fetch("/api/purchases");
    return ((await res.json()) as { purchases: { id: string; store: string }[] }).purchases;
  }

  async purchasesStatus(): Promise<number> {
    return (await this.fetch("/api/purchases")).status;
  }
}

/** Start the server and point the page's `fetch` at it. */
export async function startBackend(plaid: FakePlaid | null, config: Config = bankConfig): Promise<Backend> {
  const backend = await new Backend().start(plaid, config);
  vi.stubGlobal("fetch", backend.fetch);
  return backend;
}

/** Fake only the clock. Network and React keep running for real. */
export function useFlowClock(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** A person who finished screens 01 to 06 and has not chosen a source. */
export function seedReadyForSource(): void {
  window.localStorage.clear();
  clearSetupMemory();
  saveSetup({ ...emptySetup(), introDone: true, values: ["a"], spendingTypes: [...DISCRETIONARY] });
}

/** Let real network answers arrive. */
export const flush = () =>
  act(async () => {
    await realSleep(15);
  });

/** Move the fake clock. */
export const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

/** Wait for `check` to hold, letting network answers arrive and the clock run. */
export async function until(check: () => boolean | Promise<boolean>, what: string, maxSteps = 200): Promise<void> {
  for (let i = 0; i < maxSteps; i++) {
    await flush();
    if (await check()) return;
    await advance(500);
  }
  const ids = [...document.querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid")).join(",");
  throw new Error(`Never saw: ${what}. On screen: ${ids}`);
}

export const onScreen = (id: string) => () => screen.queryByTestId(`setup-screen-${id}`) !== null;
export const present = (testId: string) => () => screen.queryByTestId(testId) !== null;

export const click = (name: string | RegExp) =>
  act(() => {
    fireEvent.click(screen.getByRole("button", { name }));
  });

/** The ratings the app has saved on this device. */
export function savedRatings(): Record<string, string> {
  const text = window.localStorage.getItem("worth-it/review");
  return text ? (JSON.parse(text) as { ratings: Record<string, string> }).ratings : {};
}

/** Rate every card on the review screen "Worth it". */
export async function rateAllWorthIt(): Promise<void> {
  await until(present("review-screen"), "the review screen");
  for (let i = 0; i < 12 && screen.queryByTestId("review-screen"); i++) {
    await click("Worth it");
    await flush();
    await advance(600);
  }
}

/** The ending after the First review plays over the Dashboard. Skip it, as a person in a hurry would. */
export async function skipEnding(): Promise<void> {
  await until(() => screen.queryByRole("button", { name: "Skip" }) !== null, "the ending");
  await click("Skip");
}

export function expectUnique(list: { id: string }[]): void {
  const ids = list.map((p) => p.id);
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate purchases: ${ids.join(", ")}`);
}
