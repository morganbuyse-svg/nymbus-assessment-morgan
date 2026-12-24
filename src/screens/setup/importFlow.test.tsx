import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../../../tests/support/fakeLauncher";
import { ImportRunner, type RunnerApi } from "../../setup/importRunner";
import { initialImportState, type ImportState } from "../../setup/importMachine";
import { problemContent } from "../../setup/problems";
import { emptySetup } from "../../setup/record";
import { useEffect, useState } from "react";
import { Screen08 } from "./Screen08";
import { Screen09 } from "./Screen09";
import { Screen20 } from "./Screen20";
import { Screen21 } from "./Screen21";
import { Screen22 } from "./Screen22";
import { Screen25 } from "./Screen25";
import { Screen26 } from "./Screen26";
import type { SetupScreenProps } from "./types";

/** The screens App shows for each import state, wired to a real runner. */
const PROBLEMS = { closed: Screen20, error: Screen21, slow: Screen22, "no-recent": Screen25, "server-down": Screen26 } as const;

const ok = <T,>(data: T) => Promise.resolve({ ok: true as const, data });
const unreachable = () => Promise.resolve({ ok: false as const, kind: "unreachable" as const });
const reason = (r: "link-token-failed" | "exchange-failed") => Promise.resolve({ ok: false as const, kind: "reason" as const, reason: r });

let runner: ImportRunner;
let launcher: FakeLauncher;
let checks: number;
let api: RunnerApi;

function Harness({ lastWeekCount = 3 }: { lastWeekCount?: number }) {
  const [state, setState] = useState<ImportState>(initialImportState);
  useEffect(() => {
    // The runner reports every new state here, as App does.
    (runner as unknown as { options: { onChange(s: ImportState): void } }).options.onChange = setState;
    runner.attach();
    return () => runner.detach();
  }, []);
  const p: SetupScreenProps = {
    record: { ...emptySetup(), lastWeekCount },
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: state,
    dispatchImport: (e) => runner.send(e),
    bankAvailable: true,
    notice: null,
    startFirstReview: vi.fn(),
  };
  if (state.tag === "problem") {
    const Comp = PROBLEMS[state.kind];
    return <Comp {...p} />;
  }
  if (state.tag === "importing") return <Screen08 {...p} />;
  if (state.tag === "done") return <Screen09 {...p} record={{ ...p.record, lastWeekCount: state.lastWeekCount }} />;
  return <div data-testid="idle">{state.tag}</div>;
}

function start(over: Partial<RunnerApi> = {}) {
  launcher = new FakeLauncher();
  checks = 0;
  api = {
    linkToken: () => ok({ linkToken: "link-sandbox-fake" }),
    exchange: () => ok(true as const),
    chooseSample: () => ok(true as const),
    importCheck: () => {
      checks += 1;
      return ok({ status: "waiting" as const, lastWeekCount: 0 });
    },
    ...over,
  } as RunnerApi;
  runner = new ImportRunner({ launcher, api, onChange: () => {}, onNoSource: () => {} });
  return render(<Harness />);
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}
function send(e: Parameters<ImportRunner["send"]>[0]) {
  act(() => runner.send(e));
}
async function bankToImporting() {
  send({ t: "choose-bank" });
  await advance(0);
  act(() => launcher.succeed());
  await advance(0);
}
function expectProblem(kind: keyof typeof PROBLEMS) {
  const c = problemContent(kind);
  expect(screen.getByTestId(`setup-screen-${c.screen}`)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: c.heading })).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent(c.heading);
  expect(screen.getByText(c.body)).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: c.buttons[0].label }).length).toBeGreaterThan(0);
}

describe("import flow: screens 08, 09 and the problem screens", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} }));
  });
  afterEach(() => {
    runner.detach();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows screen 08 at once for a sample import and checks every 3 seconds", async () => {
    start();
    send({ t: "choose-sample" });
    await advance(0);
    expect(screen.getByTestId("setup-screen-08")).toBeInTheDocument();
    expect(screen.getByText("Private and read-only")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Categorizing your spending" })).toBeInTheDocument();
    expect(checks).toBe(0);
    await advance(2999);
    expect(checks).toBe(0);
    await advance(1);
    expect(checks).toBe(1);
    await advance(3000);
    expect(checks).toBe(2);
    await advance(3000);
    expect(checks).toBe(3);
    expect(screen.getByTestId("setup-screen-08")).toBeInTheDocument();
  });

  it("keeps screen 08 for the 1.5 second sample hold, then shows screen 09 when ready", async () => {
    start({ importCheck: () => ok({ status: "ready" as const, lastWeekCount: 1 }) });
    send({ t: "choose-sample" });
    await advance(1500);
    expect(screen.getByTestId("setup-screen-08")).toBeInTheDocument();
    expect(screen.queryByTestId("setup-screen-09")).toBeNull();
    await advance(1500);
    expect(screen.getByTestId("setup-screen-09")).toBeInTheDocument();
    expect(screen.getByRole("heading")).toHaveTextContent("1 purchase in the last week");
  });

  it("moves to screen 22 after 30 seconds of waiting, and Try again checks the same connection", async () => {
    start();
    await bankToImporting();
    const tokensBefore = launcher.windowsOpened;
    await advance(27_000);
    expect(screen.getByTestId("setup-screen-08")).toBeInTheDocument();
    await advance(3000);
    expectProblem("slow");
    expect(screen.queryByRole("button", { name: "Back to connect" })).toBeNull();
    const before = checks;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advance(0);
    expect(screen.getByTestId("setup-screen-08")).toBeInTheDocument();
    await advance(3000);
    expect(checks).toBe(before + 1);
    expect(launcher.windowsOpened).toBe(tokensBefore);
  });

  it("shows screen 20 when the window closes with no error, and Try again opens a new window", async () => {
    start();
    send({ t: "choose-bank" });
    await advance(0);
    act(() => launcher.closeEarly());
    await advance(0);
    expectProblem("closed");
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advance(0);
    expect(launcher.windowsOpened).toBe(2);
  });

  it.each([
    ["window closes with an error", { }, (l: FakeLauncher) => l.closeWithError()],
    ["window fails to load", { }, (l: FakeLauncher) => l.failToLoad()],
  ])("shows screen 21 when the %s", async (_name, over, play) => {
    start(over);
    send({ t: "choose-bank" });
    await advance(0);
    act(() => play(launcher));
    await advance(0);
    expectProblem("error");
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
  });

  it("shows screen 21 when the link token or the exchange fails for a reason", async () => {
    start({ linkToken: () => reason("link-token-failed") });
    send({ t: "choose-bank" });
    await advance(0);
    expectProblem("error");
    cleanup();
    runner.detach();
    start({ exchange: () => reason("exchange-failed") });
    send({ t: "choose-bank" });
    await advance(0);
    act(() => launcher.succeed());
    await advance(0);
    expectProblem("error");
  });

  it("shows screen 21 when the check reports a failed sync", async () => {
    start({ importCheck: () => ok({ status: "failed" as const, lastWeekCount: 0 }) });
    await bankToImporting();
    await advance(3000);
    expectProblem("error");
  });

  it("shows screen 25 when ready with nothing from this week, with all three buttons that work", async () => {
    start({ importCheck: () => ok({ status: "ready" as const, lastWeekCount: 0 }) });
    await bankToImporting();
    await advance(3000);
    expectProblem("no-recent");
    expect(screen.getByRole("button", { name: "Connect a different bank" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Connect a different bank" }));
    await advance(0);
    expect(launcher.windowsOpened).toBe(2);
  });

  it("shows the server-not-answering screen with no sample button, and Try again repeats the failed step", async () => {
    let fail = true;
    start({
      importCheck: () => {
        checks += 1;
        return fail ? unreachable() : ok({ status: "ready" as const, lastWeekCount: 2 });
      },
    });
    await bankToImporting();
    await advance(3000);
    expectProblem("server-down");
    expect(screen.queryByRole("button", { name: "Try sample data" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Connect a different bank" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(1);
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advance(3000);
    expect(screen.getByTestId("setup-screen-09")).toBeInTheDocument();
  });

  it("shows the server-not-answering screen when the server is down at the start, with no sample button", async () => {
    start({ chooseSample: unreachable });
    send({ t: "choose-sample" });
    await advance(0);
    expectProblem("server-down");
    expect(screen.queryByRole("button", { name: "Try sample data" })).toBeNull();
  });

  it("never shows raw error text, codes or response bodies on any problem screen", async () => {
    const raw = "ITEM_LOGIN_REQUIRED Error: boom at stack 500";
    start({ linkToken: () => Promise.resolve({ ok: false as const, kind: "reason" as const, reason: "link-token-failed" as const, message: raw } as never) });
    send({ t: "choose-bank" });
    await advance(0);
    expectProblem("error");
    expect(document.body.textContent).not.toContain("ITEM_LOGIN_REQUIRED");
    expect(document.body.textContent).not.toMatch(/boom|stack|link-token-failed|\b500\b/);
    for (const kind of Object.keys(PROBLEMS) as (keyof typeof PROBLEMS)[]) {
      const c = problemContent(kind);
      expect(`${c.heading} ${c.body}`).not.toMatch(/error:|exception|stack|[A-Z]{3,}_[A-Z_]+|\b\d{3}\b/);
    }
  });

  it("pausing on screen 08 does not stop the import", async () => {
    start({ importCheck: () => ok({ status: "ready" as const, lastWeekCount: 2 }) });
    send({ t: "choose-sample" });
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    await advance(3000);
    expect(screen.getByTestId("setup-screen-09")).toBeInTheDocument();
  });
});
