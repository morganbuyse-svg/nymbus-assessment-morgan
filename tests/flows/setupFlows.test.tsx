/**
 * Whole-flow tests: the real server (`createApp`) on a local port, the real browser
 * API client, and the real `App`, with `FakePlaid` as the bank and `FakeLauncher` as
 * Plaid's window. Screens 01 to 06 are covered by their own tests, so each flow starts
 * from a saved setup record that sends the person to screen 07.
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
  await until(onScreen("07"), "screen 07");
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
    await until(onScreen("08"), "screen 08");
    await until(onScreen("09"), "screen 09");
    expect(loadSetup()).toMatchObject({ source: "sample", importDone: true });
    await click("Classify my choices");
    await rateAllWorthIt();
    await until(() => screen.queryByRole("button", { name: "See my dashboard" }) !== null, "nice job");
    await click("See my dashboard");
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
    await until(onScreen("09"), "screen 09");
  });
});

describe("bank path", () => {
  it("connects, imports, reviews, and never lets Plaid details reach the browser or the log (10.1, 20.2)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await connectBank();
    await until(onScreen("09"), "screen 09");
    expect(screen.getByTestId("last-week-heading")).toHaveTextContent("2 purchases in the last week");
    expect(plaid.count("createLinkToken")).toBe(1);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expect(plaid.connectedTokens).toHaveLength(1);
    expect(launcher.windowsOpened).toBe(1);
    expect(loadSetup()).toMatchObject({ source: "bank", importDone: true, lastWeekCount: 2 });

    await click("Classify my choices");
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
  it("closing Plaid's window early shows screen 20, and Try again opens a fresh window with nothing imported (12.8)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await click("Choose my bank");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.closeEarly());
    await until(onScreen("20"), "screen 20");
    expect(plaid.count("exchangePublicToken")).toBe(0);
    expect(loadSetup().source).toBeNull();
    await click("Try again");
    await until(() => launcher.isOpen, "a second window");
    expect(launcher.windowsOpened).toBe(2);
    act(() => launcher.succeed("public-sandbox-2"));
    await until(onScreen("09"), "screen 09");
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expectUnique(await backend.purchases());
  });

  it("an error in Plaid's window shows screen 21 and can try again or fall back to sample data (12.9)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await click("Choose my bank");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.closeWithError());
    await until(onScreen("21"), "screen 21");
    await click("Try again");
    await until(() => launcher.isOpen, "a second window");
    act(() => launcher.failToLoad());
    await until(onScreen("21"), "screen 21 again");
    await click("Try sample data");
    await until(onScreen("09"), "screen 09");
    expect(loadSetup().source).toBe("sample");
    expect(plaid.count("exchangePublicToken")).toBe(0);
  });

  it("a failed exchange shows screen 21, then Try again connects once with no duplicate purchases", async () => {
    const plaid = FakePlaid.success().fail("exchangePublicToken");
    await open(plaid);
    await connectBank("public-sandbox-1");
    await until(onScreen("21"), "screen 21");
    expect(plaid.connectedTokens).toHaveLength(0);
    plaid.heal("exchangePublicToken");
    await click("Try again");
    await until(() => launcher.isOpen, "a second window");
    act(() => launcher.succeed("public-sandbox-2"));
    await until(onScreen("09"), "screen 09");
    expect(plaid.connectedTokens).toHaveLength(1);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
  });

  it("a failed link token shows screen 21 and a retry works (13.1)", async () => {
    const plaid = FakePlaid.success().fail("createLinkToken");
    await open(plaid);
    await click("Choose my bank");
    await until(onScreen("21"), "screen 21");
    expect(launcher.openCalls).toBe(0);
    plaid.heal("createLinkToken");
    await click("Try again");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.succeed());
    await until(onScreen("09"), "screen 09");
  });
});

describe("a slow bank", () => {
  it("shows screen 22 after 30 seconds, then Try again checks the same connection with no new login (12.10)", async () => {
    const plaid = FakePlaid.notReady(11);
    await open(plaid);
    await connectBank();
    await until(onScreen("22"), "screen 22");
    expect(screen.getByRole("heading", { name: "Your bank is taking its time" })).toBeInTheDocument();
    await tryAgainUntil("09");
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
  it("shows screen 25 when nothing is from this week, and Try again picks up new purchases once (12.11)", async () => {
    const plaid = FakePlaid.noPurchases();
    await open(plaid);
    await connectBank();
    await until(onScreen("25"), "screen 25");
    await click("Try again");
    await until(onScreen("25"), "screen 25 again");
    // A purchase arrives at the bank.
    plaid.setRounds([[{ added: [] }], [{ added: [txn("fresh")] }]]);
    await click("Try again");
    await until(onScreen("09"), "screen 09");
    expect(screen.getByTestId("last-week-heading")).toHaveTextContent("1 purchase in the last week");
    const list = await backend.purchases();
    expect(list).toHaveLength(1);
    expectUnique(list);
    expect(plaid.count("exchangePublicToken")).toBe(1);
    expect(launcher.windowsOpened).toBe(1);
  });

  it("only old purchases also lead to screen 25, and sample data is a way out", async () => {
    const plaid = FakePlaid.onlyOld();
    await open(plaid);
    await connectBank();
    await until(onScreen("25"), "screen 25");
    expect(screen.getByRole("heading", { name: "Nothing from this week yet" })).toBeInTheDocument();
    await click("Try sample data");
    await until(onScreen("09"), "screen 09");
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
    await until(onScreen("25"), "screen 25");
    const first = plaid.connectedTokens[0];
    plaid.setRounds([[{ added: [txn("b1"), txn("b2")] }]]);
    await click("Connect a different bank");
    await until(() => launcher.isOpen, "a second window");
    act(() => launcher.succeed("public-sandbox-2"));
    await until(onScreen("09"), "screen 09");
    expect(plaid.connectedTokens).toHaveLength(1);
    expect(plaid.connectedTokens[0]).not.toBe(first);
    expect(plaid.count("removeItem")).toBe(1);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
  });
});

describe("our server not answering", () => {
  it("shows screen 26 when the link token can't be asked for, and Try again carries on (13.2)", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    backend.down = true;
    await click("Choose my bank");
    await until(onScreen("26"), "screen 26");
    expect(screen.getByRole("heading", { name: "We couldn't reach the app" })).toBeInTheDocument();
    expect(launcher.openCalls).toBe(0);
    backend.down = false;
    await click("Try again");
    await until(() => launcher.isOpen, "Plaid's window");
    act(() => launcher.succeed());
    await until(onScreen("09"), "screen 09");
  });

  it("repeats the sample choice after the server comes back", async () => {
    await open(FakePlaid.success());
    backend.down = true;
    await click("Try sample data");
    await until(onScreen("26"), "screen 26");
    backend.down = false;
    await click("Try again");
    await until(onScreen("09"), "screen 09");
    expect(loadSetup()).toMatchObject({ source: "sample", importDone: true });
  });

  it("losing the server while checking resumes the check without a new login or a second exchange", async () => {
    const plaid = FakePlaid.success();
    await open(plaid);
    await connectBank();
    await until(() => plaid.count("exchangePublicToken") === 1, "the exchange");
    await flush();
    backend.down = true;
    await until(onScreen("26"), "screen 26");
    backend.down = false;
    await click("Try again");
    await until(onScreen("09"), "screen 09");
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
    await until(onScreen("09"), "screen 09");
    await click("Classify my choices");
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
    await until(onScreen("07"), "screen 07 after the restart");
    expect(savedRatings()).toEqual(before);

    await click("Choose my bank");
    await until(() => launcher.isOpen, "a window");
    act(() => launcher.closeEarly());
    await until(onScreen("20"), "screen 20");

    await click("Try again");
    await until(() => launcher.isOpen, "a window");
    act(() => launcher.closeWithError());
    await until(onScreen("21"), "screen 21");

    backend.down = true;
    await click("Try again");
    await until(onScreen("26"), "screen 26");
    backend.down = false;

    await click("Try again");
    await until(() => launcher.isOpen, "a window");
    act(() => launcher.succeed("public-sandbox-9"));
    await until(onScreen("22"), "screen 22");

    // The slow bank answers, with nothing from this week.
    await until(async () => {
      if (onScreen("25")()) return true;
      if (onScreen("22")()) await click("Try again");
      return false;
    }, "screen 25");
    expect(savedRatings()).toEqual(before);

    // A purchase arrives. Retrying on the same connection adds it once.
    await click("Try again");
    // The earlier first review left "nice job" pending, so that comes first.
    await until(() => present("dashboard")() || present("nice-job-screen")(), "nice job or the dashboard");
    expect(savedRatings()).toEqual(before);
    const list = await backend.purchases();
    expect(list).toHaveLength(2);
    expectUnique(list);
    expect(second.count("exchangePublicToken")).toBe(1);
    expect(second.connectedTokens).toHaveLength(1);
  });
});

describe("a server restart", () => {
  it("before the first review: shows screen 07 with the notice and sample data still offered (12.17)", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await connectBank();
    await until(onScreen("09"), "screen 09");
    first.unmount();
    backend.restart(plaid);
    render(<App launcher={launcher} />);
    await until(onScreen("07"), "screen 07");
    expect(screen.getByTestId("connect-notice")).toHaveTextContent(
      "Your session ended, so the bank connection closed. Your picks and ratings are safe. Choose your bank again, or try sample data.",
    );
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
    expect(loadSetup()).toMatchObject({ source: null, importDone: false });
    expect(loadSetup().values).toEqual(["a"]);
  });

  it("after the first review with a bank offered: notice without sample data, then connecting again returns to the dashboard (12.18)", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await connectBank();
    await until(onScreen("09"), "screen 09");
    await click("Classify my choices");
    await rateAllWorthIt();
    await until(() => screen.queryByRole("button", { name: "See my dashboard" }) !== null, "nice job");
    await click("See my dashboard");
    await until(present("dashboard"), "the dashboard");
    const before = savedRatings();
    first.unmount();
    backend.restart(plaid);
    render(<App launcher={launcher} />);
    await until(onScreen("07"), "screen 07");
    expect(screen.getByTestId("connect-notice")).toHaveTextContent(
      "Your session ended, so the bank connection closed. Your picks and ratings are safe. Choose your bank again.",
    );
    expect(screen.getByTestId("connect-notice")).not.toHaveTextContent("try sample data");
    expect(screen.queryByRole("button", { name: "Try sample data" })).toBeNull();
    expect(savedRatings()).toEqual(before);
    await connectBank("public-sandbox-3");
    await until(present("dashboard"), "the dashboard");
    expect(savedRatings()).toEqual(before);
  });

  it("when no bank is offered after the restart, the notice offers sample data again (12.20)", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await connectBank();
    await until(onScreen("09"), "screen 09");
    await click("Classify my choices");
    await rateAllWorthIt();
    first.unmount();
    backend.restart(null, sampleOnlyConfig);
    render(<App launcher={launcher} />);
    await until(onScreen("07"), "screen 07");
    expect(screen.getByTestId("connect-notice")).toHaveTextContent("or try sample data");
    expect(screen.getByRole("button", { name: "Try sample data" })).toBeInTheDocument();
  });

  it("a sample person is set up again silently", async () => {
    const plaid = FakePlaid.success();
    const first = await open(plaid);
    await click("Try sample data");
    await until(onScreen("09"), "screen 09");
    first.unmount();
    backend.restart(plaid);
    render(<App launcher={launcher} />);
    await until(
      () => backend.logLines.filter((l) => l.startsWith("POST /api/source/sample")).length === 2,
      "the sample choice made again",
    );
    expect(screen.queryByTestId("connect-notice")).toBeNull();
    expect(onScreen("09")()).toBe(true);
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
    await until(onScreen("09"), "screen 09");
    await click("Classify my choices");
    await rateAllWorthIt();
    await until(() => screen.queryByRole("button", { name: "See my dashboard" }) !== null, "nice job");
    await click("See my dashboard");
    await until(present("dashboard"), "the dashboard");
    await click("Settings");
    await click("Start over");
    await until(onScreen("19"), "screen 19");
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
    await until(onScreen("09"), "screen 09");
    await click("Classify my choices");
    await rateAllWorthIt();
    await until(() => screen.queryByRole("button", { name: "See my dashboard" }) !== null, "nice job");
    await click("See my dashboard");
    await until(present("dashboard"), "the dashboard");
    const before = savedRatings();
    plaid.fail("removeItem");
    await click("Settings");
    await click("Start over");
    await until(onScreen("19"), "screen 19");
    await click("Yes, delete my data");
    await until(() => screen.queryByRole("alert") !== null, "the failure message");
    expect(savedRatings()).toEqual(before);
    expect(heading("Delete everything?")()).toBe(true);
  });
});
