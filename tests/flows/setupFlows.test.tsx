/**
 * Whole-flow tests: the real server (`createApp`) on a local port, the real browser
 * API client, and the real `App`, with `FakePlaid` as the bank and `FakeLauncher` as
 * Plaid's window. Screens 01 to 06 are covered by their own tests, so each flow starts
 * from a saved setup record that sends the person to screen 3.1.
 * Never contacts Plaid and never reads `.env`.
 */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import { clearSetupMemory, emptySetup, loadSetup } from "../../src/setup/record";
import { FakeLauncher } from "../support/fakeLauncher";
import { FakePlaid, txn } from "../support/fakePlaid";
import {
  advance,
  click,
  expectUnique,
  flush,
  onScreen,
  present,
  rateAllWorthIt,
  skipEnding,
  savedRatings,
  sampleOnlyConfig,
  seedReadyForSource,
  startBackend,
  until,
  useFlowClock,
  type Backend,
} from "./harness";

vi.setConfig({ testTimeout: 60_000 });

let backend: Backend;
let launcher: FakeLauncher;

beforeEach(() => {
  useFlowClock();
  seedReadyForSource();
  launcher = new FakeLauncher();
});

afterEach(async () => {
  cleanup();
  await backend?.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  clearSetupMemory();
});

/** The screens learn whether a bank is offered from one request. Wait until it has been answered and used. */
async function waitForConfig() {
  const seen = () => backend.logLines.filter((l) => l.startsWith("GET /api/config 200")).length;
  const want = seen() + 0;
  await until(() => seen() >= Math.max(1, want), "the bank-offered answer");
  await flush();
}

async function open(plaid: FakePlaid | null, config?: Parameters<typeof startBackend>[1]) {
  backend = await startBackend(plaid, config);
  const view = render(<App launcher={launcher} />);
  await until(onScreen("3.1"), "screen 3.1");
  await waitForConfig();
  return view;
}

/** Choose a bank and let the window report `success`. */
async function connectBank(pub = "public-sandbox-1") {
  await click("Choose my bank");
  await until(() => launcher.isOpen, "Plaid's window");
  act(() => launcher.succeed(pub));
}

/** Press Try again whenever a problem screen is up, until `target` shows. */
async function tryAgainUntil(target: string) {
  await until(async () => {
    if (onScreen(target)()) return true;
    if (screen.queryByRole("button", { name: "Try again" })) await click("Try again");
    return false;
  }, `screen ${target}`);
}

const heading = (name: string) => () => screen.queryByRole("heading", { name }) !== null;

describe("sample path", () => {
  it("imports sample data, runs the first review and reaches the dashboard without touching Plaid", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await click("Try sample data");
    await until(onScreen("4.1"), "screen 4.1");
    await until(onScreen("4.2"), "screen 4.2");
    expect(loadSetup()).toMatchObject({ source: "sample", importDone: true });
    await click("Start my review");
    await rateAllWorthIt();
    await skipEnding();
    await until(present("dashboard"), "the dashboard");
    expect(Object.keys(savedRatings())).toHaveLength(5);
    expect(plaid.totalCalls).toBe(0);
    expect(launcher.openCalls).toBe(0);
    expectUnique(await backend.purchases());
  });

  it("with no bank offered, 'Choose my bank' shows the notice and focuses sample data (10.4, 10.5)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid, sampleOnlyConfig);
    await click("Choose my bank");
    expect(screen.getByTestId("no-bank-notice")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try sample data" })).toHaveFocus();
    expect(launcher.openCalls).toBe(0);
    expect(plaid.totalCalls).toBe(0);
    await click("Try sample data");
    await until(onScreen("4.2"), "screen 4.2");
  });
});

describe("bank path", () => {
  it("connects, imports, reviews, and never lets Plaid details reach the browser or the log (10.1, 20.2)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    expect(screen.getByTestId("review-intro-live")).toHaveTextContent("2 purchases last week");
    expect(plaid.count("createLinkToken")).toBe(1);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expect(plaid.connectedTokens).toHaveLength(1);
    expect(launcher.windowsOpened).toBe(1);
    expect(loadSetup()).toMatchObject({ source: "bank", importDone: true, lastWeekCount: 2 });

    await click("Start my review");
    await rateAllWorthIt();
    expect(Object.keys(savedRatings())).toHaveLength(2);

    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
    const leaked = plaid.connectedTokens[0]!;
    const everythingSeen = [...backend.bodies, ...backend.logLines, JSON.stringify({ ...window.localStorage })].join("\n");
    expect(everythingSeen).not.toContain(leaked);
    expect(everythingSeen).not.toContain("public-sandbox-1");
    expect(everythingSeen).not.toContain("transaction_id");
    expect(everythingSeen).not.toContain("acc-1");
    expect(backend.cookie).toMatch(/^wi_sid=/);
  });
});

describe("closed early and errors", () => {
  it("closing Plaid's window early shows screen 3.2, and Try again opens a fresh window with nothing imported (12.8)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await click("Choose my bank");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.closeEarly());
    await until(onScreen("3.2"), "screen 3.2");
    expect(plaid.count("exchangePublicToken")).toBe(0);
    expect(loadSetup().source).toBeNull();
    await click("Try again");
    await until(() => launcher.isOpen, "a second window");
    expect(launcher.windowsOpened).toBe(2);
    act(() => launcher.succeed("public-sandbox-2"));
    await until(onScreen("4.2"), "screen 4.2");
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expectUnique(await backend.purchases());
  });

  it("an error in Plaid's window shows screen 3.3 and can try again or fall back to sample data (12.9)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await click("Choose my bank");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.closeWithError());
    await until(onScreen("3.3"), "screen 3.3");
    await click("Try again");
    await until(() => launcher.isOpen, "a second window");
    act(() => launcher.failToLoad());
    await until(onScreen("3.3"), "screen 3.3 again");
    await click("Try sample data");
    await until(onScreen("4.2"), "screen 4.2");
    expect(loadSetup().source).toBe("sample");
    expect(plaid.count("exchangePublicToken")).toBe(0);
  });

  it("a failed exchange shows screen 3.3, then Try again connects once with no duplicate purchases", async () => {
    const plaid = FakePlaid.success().fail("exchangePublicToken");
    await open(plaid);
    await connectBank("public-sandbox-1");
    await until(onScreen("3.3"), "screen 3.3");
    expect(plaid.connectedTokens).toHaveLength(0);
    plaid.heal("exchangePublicToken");
    await click("Try again");
    await until(() => launcher.isOpen, "a second window");
    act(() => launcher.succeed("public-sandbox-2"));
    await until(onScreen("4.2"), "screen 4.2");
    expect(plaid.connectedTokens).toHaveLength(1);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
  });

  it("a failed link token shows screen 3.3 and a retry works (13.1)", async () => {
    const plaid = FakePlaid.success().fail("createLinkToken");
    await open(plaid);
    await click("Choose my bank");
    await until(onScreen("3.3"), "screen 3.3");
    expect(launcher.openCalls).toBe(0);
    plaid.heal("createLinkToken");
    await click("Try again");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.succeed());
    await until(onScreen("4.2"), "screen 4.2");
  });
});

describe("a slow bank", () => {
  it("shows screen 3.4 after 30 seconds, then Try again checks the same connection with no new login (12.10)", async () => {
    const plaid = FakePlaid.notReady(11);
    await open(plaid);
    await connectBank();
    await until(onScreen("3.4"), "screen 3.4");
    expect(screen.getByRole("heading", { name: "Your bank is taking its time" })).toBeInTheDocument();
    await tryAgainUntil("4.2");
    expect(launcher.windowsOpened).toBe(1);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expect(plaid.count("createLinkToken")).toBe(1);
    expect(plaid.connectedTokens).toHaveLength(1);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
  });
});

describe("an empty week and only old purchases", () => {
  it("shows screen 3.5 when nothing is from this week, and Try again picks up new purchases once (12.11)", async () => {
    const plaid = FakePlaid.noPurchases();
    await open(plaid);
    await connectBank();
    await until(onScreen("3.5"), "screen 3.5");
    await click("Try again");
    await until(onScreen("3.5"), "screen 3.5 again");
    // A purchase arrives at the bank.
    plaid.setRounds([[{ added: [] }], [{ added: [txn("fresh")] }]]);
    await click("Try again");
    await until(onScreen("4.2"), "screen 4.2");
    expect(screen.getByTestId("review-intro-live")).toHaveTextContent("1 purchase last week");
    const list = await backend.purchases();
    expect(list).toHaveLength(1);
    expectUnique(list);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expect(launcher.windowsOpened).toBe(1);
  });

  it("only old purchases also lead to screen 3.5, and sample data is a way out", async () => {
    const plaid = FakePlaid.onlyOld();
    await open(plaid);
    await connectBank();
    await until(onScreen("3.5"), "screen 3.5");
    expect(screen.getByRole("heading", { name: "Nothing from this week yet" })).toBeInTheDocument();
    await click("Try sample data");
    await until(onScreen("4.2"), "screen 4.2");
    expect(loadSetup().source).toBe("sample");
    // Choosing sample data removed the bank connection at Plaid.
    expect(plaid.count("removeItem")).toBe(1);
    expect(plaid.connectedTokens).toHaveLength(0);
    const shown = await backend.purchases();
    expectUnique(shown);
    // None of the disconnected bank's purchases stay behind in the sample view.
    expect(shown.some((p) => p.store.startsWith("Store old"))).toBe(false);
  });

  it("'Connect a different bank' replaces the first bank and removes it at Plaid", async () => {
    const plaid = FakePlaid.noPurchases();
    await open(plaid);
    await connectBank("public-sandbox-1");
    await until(onScreen("3.5"), "screen 3.5");
    const first = plaid.connectedTokens[0];
    plaid.setRounds([[{ added: [txn("b1"), txn("b2")] }]]);
    await click("Connect a different bank");
    await until(() => launcher.isOpen, "a second window");
    act(() => launcher.succeed("public-sandbox-2"));
    await until(onScreen("4.2"), "screen 4.2");
    expect(plaid.connectedTokens).toHaveLength(1);
    expect(plaid.connectedTokens[0]).not.toBe(first);
    expect(plaid.count("removeItem")).toBe(1);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
  });
});

describe("our server not answering", () => {
  it("shows screen 3.6 when the link token can't be asked for, and Try again carries on (13.2)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    backend.down = true;
    await click("Choose my bank");
    await until(onScreen("3.6"), "screen 3.6");
    expect(screen.getByRole("heading", { name: "We couldn't reach the app" })).toBeInTheDocument();
    expect(launcher.openCalls).toBe(0);
    backend.down = false;
    await click("Try again");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.succeed());
    await until(onScreen("4.2"), "screen 4.2");
  });

  it("repeats the sample choice after the server comes back", async () => {
    await open(FakePlaid.success());
    backend.down = true;
    await click("Try sample data");
    await until(onScreen("3.6"), "screen 3.6");
    backend.down = false;
    await click("Try again");
    await until(onScreen("4.2"), "screen 4.2");
    expect(loadSetup()).toMatchObject({ source: "sample", importDone: true });
  });

  it("losing the server while checking resumes the check without a new login or a second exchange", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await connectBank();
    await until(() => plaid.count("exchangePublicToken") === 1, "the exchange");
    await flush();
    backend.down = true;
    await until(onScreen("3.6"), "screen 3.6");
    backend.down = false;
    await click("Try again");
    await until(onScreen("4.2"), "screen 4.2");
    expect(launcher.windowsOpened).toBe(1);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
  });
});

describe("retries from every problem screen keep ratings and purchases (13.9, 13.11)", () => {
  it("goes through screens 20, 21, 26, 22 and 25 and leaves ratings alone", async () => {
    const first = FakePlaid.success();
    const view = await open(first);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    await click("Start my review");
    await rateAllWorthIt();
    const before = savedRatings();
    expect(Object.keys(before)).toHaveLength(2);
    view.unmount();

    // A restart onto a bank that is slow, then empty, then has a purchase.
    const second = new FakePlaid({
      notReadyChecks: 11,
      rounds: [[{ added: [] }], [{ added: [txn("n1"), txn("n2")] }]],
    });
    backend.restart(second);
    render(<App launcher={launcher} />);
    await until(onScreen("3.1"), "screen 3.1 after the restart");
    expect(savedRatings()).toEqual(before);

    await click("Choose my bank");
    await until(() => launcher.isOpen, "a window");
    act(() => launcher.closeEarly());
    await until(onScreen("3.2"), "screen 3.2");

    await click("Try again");
    await until(() => launcher.isOpen, "a window");
    act(() => launcher.closeWithError());
    await until(onScreen("3.3"), "screen 3.3");

    backend.down = true;
    await click("Try again");
    await until(onScreen("3.6"), "screen 3.6");
    backend.down = false;

    // Every retry so far kept the old ratings. They go only once the new bank connects.
    expect(savedRatings()).toEqual(before);

    await click("Try again");
    await until(() => launcher.isOpen, "a window");
    act(() => launcher.succeed("public-sandbox-9"));
    await until(onScreen("3.4"), "screen 3.4");

    // The slow bank answers, with nothing from this week.
    await until(async () => {
      if (onScreen("3.5")()) return true;
      if (onScreen("3.4")()) await click("Try again");
      return false;
    }, "screen 3.5");
    // The new connection started the first review over. Retrying on it clears nothing more.
    expect(savedRatings()).toEqual({});

    // A purchase arrives. Retrying on the same connection adds it once.
    await click("Try again");
    await until(onScreen("4.2"), "screen 4.2");
    expect(savedRatings()).toEqual({});
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
    expect(second.count("exchangePublicToken")).toBe(1);
    expect(second.connectedTokens).toHaveLength(1);
  });
});

describe("a server restart", () => {
  it("before the first review: shows the normal screen 3.1 with no notice and sample data offered (12.17)", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    first.unmount();
    backend.restart(plaid);
    render(<App launcher={launcher} />);
    await until(onScreen("3.1"), "screen 3.1");
    expect(screen.queryByTestId("connect-notice")).toBeNull();
    expect(screen.queryByText(/connection ended/)).toBeNull();
    expect(screen.getByRole("button", { name: "Choose my bank" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
    expect(loadSetup()).toMatchObject({ source: null, importDone: false });
    expect(loadSetup().values).toEqual(["a"]);
  });

  it("after the first review with a bank offered: the normal screen 3.1 keeps the picks, and connecting again starts the first review over (12.18)", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    await click("Start my review");
    await rateAllWorthIt();
    await skipEnding();
    await until(present("dashboard"), "the dashboard");
    const before = savedRatings();
    first.unmount();
    backend.restart(plaid);
    render(<App launcher={launcher} />);
    await until(onScreen("3.1"), "screen 3.1");
    expect(screen.queryByTestId("connect-notice")).toBeNull();
    expect(screen.queryByText(/connection ended/)).toBeNull();
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
    expect(savedRatings()).toEqual(before);
    expect(loadSetup().values).toEqual(["a"]);
    await connectBank("public-sandbox-3");
    // Not the dashboard: the old ratings are gone and the first review begins again, at 4.1 and then 4.2.
    await until(onScreen("4.2"), "screen 4.2");
    expect(savedRatings()).toEqual({});
    expect(loadSetup().values).toEqual(["a"]);
    await click("Start my review");
    await rateAllWorthIt();
    expect(Object.keys(savedRatings())).toHaveLength(2);
  });

  it("when no bank is offered after the restart, sample data clears the old ratings and starts the first review over (12.20)", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    await click("Start my review");
    await rateAllWorthIt();
    first.unmount();
    backend.restart(null, sampleOnlyConfig);
    render(<App launcher={launcher} />);
    await until(onScreen("3.1"), "screen 3.1");
    expect(screen.queryByTestId("connect-notice")).toBeNull();
    expect(Object.keys(savedRatings())).toHaveLength(2);
    await click("Try sample data");
    await until(onScreen("4.2"), "screen 4.2");
    expect(savedRatings()).toEqual({});
  });

  it("a sample person is set up again silently", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await click("Try sample data");
    await until(onScreen("4.2"), "screen 4.2");
    first.unmount();
    backend.restart(plaid);
    render(<App launcher={launcher} />);
    await until(
      () => backend.logLines.filter((l) => l.startsWith("POST /api/source/sample")).length === 2,
      "the sample choice made again",
    );
    expect(screen.queryByTestId("connect-notice")).toBeNull();
    expect(onScreen("4.2")()).toBe(true);
    // The request is logged when it arrives. Wait for the server to finish recording the choice.
    let status = 0;
    await until(async () => {
      status = await backend.purchasesStatus();
      return status === 200;
    }, "the sample purchases ready");
    expect(status).toBe(200);
  });
});

describe("replacing one bank with another and starting over", () => {
  it("start over from the dashboard removes the bank at Plaid, clears the device and shows screen 01 (19.5, 19.6)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    await click("Start my review");
    await rateAllWorthIt();
    await skipEnding();
    await until(present("dashboard"), "the dashboard");
    await click("Settings");
    await click("Start over");
    await until(onScreen("3.8"), "screen 3.8");
    await click("Yes, delete my data");
    await until(onScreen("1.1"), "screen 1.1");
    expect(plaid.count("removeItem")).toBe(1);
    expect(plaid.connectedTokens).toHaveLength(0);
    // The fresh app writes its empty records back. Nothing from before is left in them.
    expect(savedRatings()).toEqual({});
    expect(loadSetup()).toEqual(emptySetup());
    expect(backend.cookie).toBe("");
    expect(await backend.purchasesStatus()).toBe(409);
  });

  it("when Plaid can't remove the bank, start over keeps everything and says so", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await connectBank();
    await until(onScreen("4.2"), "screen 4.2");
    await click("Start my review");
    await rateAllWorthIt();
    await skipEnding();
    await until(present("dashboard"), "the dashboard");
    const before = savedRatings();
    plaid.fail("removeItem");
    await click("Settings");
    await click("Start over");
    await until(onScreen("3.8"), "screen 3.8");
    await click("Yes, delete my data");
    await until(() => screen.queryByRole("alert") !== null, "the failure message");
    expect(savedRatings()).toEqual(before);
    expect(heading("Delete everything?")()).toBe(true);
  });
});
