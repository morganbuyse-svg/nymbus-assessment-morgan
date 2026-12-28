import { render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../tests/support/fakeLauncher";
import { App } from "./App";
import { STORAGE_KEY, deserialize, initialState, serialize } from "./domain/storage";
import { SETUP_KEY, clearSetupMemory, emptySetup, loadSetup, saveSetup, type SetupRecord } from "./setup/record";

const finished: SetupRecord = {
  ...emptySetup(), introDone: true, values: ["a"], spendingTypes: ["coffee"], source: "sample", importDone: true, lastWeekCount: 3,
};
const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

function stubServer(routes: Record<string, () => unknown>) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (routes[url] ?? (() => json({}, 500)))()));
}

beforeEach(() => {
  window.localStorage.clear();
  clearSetupMemory();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("App shell routing", () => {
  it("opens screen 01 for a new person, with no tab bar", async () => {
    stubServer({ "/api/config": () => json({ bankAvailable: false }) });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("falls back to screen 01 for a damaged record and keeps saved ratings", async () => {
    window.localStorage.setItem(SETUP_KEY, "{not json");
    window.localStorage.setItem(STORAGE_KEY, serialize({ ...initialState(), ratings: { p1: "worth-it" } }));
    stubServer({ "/api/config": () => json({ bankAvailable: false }) });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(screen.queryByText(/error/i)).toBeNull();
    expect(deserialize(window.localStorage.getItem(STORAGE_KEY)).ratings).toEqual({ p1: "worth-it" });
  });

  it.each([
    ["left on 2.1", { introDone: true }],
    ["left on 2.2", { introDone: true, spendingTypes: ["coffee"] }],
  ])("starts over at 1.1 when onboarding was %s, and keeps the pause choice", async (_name, patch) => {
    saveSetup({ ...emptySetup(), ...patch, motionPaused: true });
    stubServer({
      "/api/config": () => json({ bankAvailable: false }),
      "/api/purchases": () => json({ purchases: [] }),
    });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(loadSetup()).toMatchObject({ introDone: false, spendingTypes: [], values: [], motionPaused: true });
  });
  it.each([
    ["3.1", { introDone: true, values: ["a"], spendingTypes: ["coffee"] }],
    ["4.2", { ...finished }],
  ])("opens screen %s from the record", async (id, patch) => {
    saveSetup({ ...emptySetup(), ...patch });
    stubServer({
      "/api/config": () => json({ bankAvailable: false }),
      "/api/purchases": () => json({ purchases: [] }),
    });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId(`setup-screen-${id}`)).toBeInTheDocument();
  });

  it("resumes an unfinished sample import on 4.1 and moves to 4.2 when it ends", async () => {
    vi.useFakeTimers();
    saveSetup({ ...finished, importDone: false, lastWeekCount: null });
    stubServer({
      "/api/config": () => json({ bankAvailable: false }),
      "/api/source/sample": () => json({ ok: true }),
      "/api/import/check": () => json({ status: "ready", lastWeekCount: 2 }),
      "/api/purchases": () => json({ purchases: [] }),
    });
    render(<App launcher={new FakeLauncher()} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByTestId("setup-screen-4.1")).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(screen.getByTestId("setup-screen-4.2")).toBeInTheDocument();
    expect(loadSetup()).toMatchObject({ importDone: true, lastWeekCount: 2, source: "sample" });
  });

  it("sends a Bank record back to screen 3.1 on no-source, keeping picks", async () => {
    saveSetup({ ...finished, source: "bank" });
    stubServer({
      "/api/config": () => json({ bankAvailable: true }),
      "/api/purchases": () => json({ reason: "no-source" }, 409),
    });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-3.1")).toBeInTheDocument();
    expect(loadSetup()).toMatchObject({ source: null, importDone: false, values: ["a"], spendingTypes: ["coffee"] });
  });

  it("sets a Sample source again silently on no-source", async () => {
    saveSetup(finished);
    let sampleSet = false;
    stubServer({
      "/api/config": () => json({ bankAvailable: false }),
      "/api/source/sample": () => { sampleSet = true; return json({ ok: true }); },
      "/api/purchases": () => (sampleSet ? json({ purchases: [] }) : json({ reason: "no-source" }, 409)),
    });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-4.2")).toBeInTheDocument();
    expect(loadSetup().source).toBe("sample");
  });
});
