import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportCheck } from "../api/client";
import { usePurchases } from "../data/usePurchases";
import { initialState } from "../domain/storage";
import { FakeLauncher } from "../../tests/support/fakeLauncher";
import { Dashboard } from "./Dashboard";
import { useFreshLogin, type FreshLoginApi } from "./useFreshLogin";
const p = (id: string) => ({
  id, store: `Store ${id}`, amount: 10, date: "2026-12-20", category: "dining",
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
function setup(answers: ImportCheck[], purchaseLists: ReturnType<typeof p>[][]) {
  const checks = [...answers];
  const lists = [...purchaseLists];
  const exchange = vi.fn();
  const api = {
    importCheck: vi.fn(async () => ({ ok: true as const, data: checks.length > 1 ? checks.shift()! : checks[0] })),
    updateLinkToken: vi.fn(async () => ({ ok: true as const, data: { linkToken: "link-update-fake" } })),
  } satisfies FreshLoginApi;
  const fetchMock = vi.fn(async (url: string) => {
    if (url === "/api/purchases") {
      const purchases = lists.length > 1 ? lists.shift()! : lists[0];
      return { ok: true, json: async () => ({ purchases }) };
    }
    exchange(url);
    return { ok: false, json: async () => ({}) };
  });
  vi.stubGlobal("fetch", fetchMock);
  const launcher = new FakeLauncher();
  const statuses: string[] = [];
  function Harness() {
    const { status, purchases, refresh } = usePurchases(true);
    statuses.push(status);
    const fresh = useFreshLogin({ enabled: status === "ready", launcher, refresh, api });
    if (status !== "ready") return <p>Getting your purchases</p>;
    return (
      <Dashboard
        state={initialState()}
        dispatch={() => {}}
        purchases={purchases}
        freshLogin={{ show: fresh.card, onLogin: fresh.login }}
      />
    );
  }
  render(<Harness />);
  return { api, launcher, statuses, exchange, fetchMock };
}
afterEach(() => vi.unstubAllGlobals());
const card = () => screen.queryByText("Your bank needs a fresh login");
describe("fresh-login card on the dashboard (3.7)", () => {
  it("shows the dashboard first, then the card with its words and button", async () => {
    setup([{ status: "needs-login" }], [[p("a")]]);
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
    expect(await screen.findByText("Your bank needs a fresh login")).toBeInTheDocument();
    expect(screen.getByText("New purchases are paused. Your ratings are safe.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in with Plaid" })).toBeInTheDocument();
  });
  it("a successful update removes the card, sends no public token and never exchanges", async () => {
    const { api, launcher, exchange } = setup([{ status: "needs-login" }, { status: "ready", lastWeekCount: 1 }], [[p("a")]]);
    await userEvent.click(await screen.findByRole("button", { name: "Log in with Plaid" }));
    await waitFor(() => expect(launcher.windowsOpened).toBe(1));
    expect(launcher.tokens).toEqual(["link-update-fake"]);
    await act(async () => launcher.succeedUpdate());
    await waitFor(() => expect(card()).toBeNull());
    expect(api.importCheck).toHaveBeenCalledTimes(2);
    expect(exchange).not.toHaveBeenCalled();
  });
  it("closing early or failing keeps the card and shows no problem screen", async () => {
    const { launcher } = setup([{ status: "needs-login" }], [[p("a")]]);
    await userEvent.click(await screen.findByRole("button", { name: "Log in with Plaid" }));
    await waitFor(() => expect(launcher.isOpen).toBe(true));
    await act(async () => launcher.closeUpdateEarly());
    expect(card()).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Log in with Plaid" }));
    await waitFor(() => expect(launcher.isOpen).toBe(true));
    await act(async () => launcher.failToLoad());
    expect(card()).not.toBeNull();
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
  });
  it("a check that reports needs-login again after success keeps the card", async () => {
    const { launcher } = setup([{ status: "needs-login" }], [[p("a")]]);
    await userEvent.click(await screen.findByRole("button", { name: "Log in with Plaid" }));
    await waitFor(() => expect(launcher.isOpen).toBe(true));
    await act(async () => launcher.succeedUpdate());
    expect(card()).not.toBeNull();
  });
  it("a double tap opens one window", async () => {
    const { launcher, api } = setup([{ status: "needs-login" }], [[p("a")]]);
    const button = await screen.findByRole("button", { name: "Log in with Plaid" });
    await act(async () => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(launcher.windowsOpened).toBe(1));
    expect(api.updateLinkToken).toHaveBeenCalledTimes(1);
  });
});
describe("quiet reload", () => {
  it("a ready check reloads purchases, the new ones appear and loading never shows again", async () => {
    const { statuses, fetchMock } = setup([{ status: "ready", lastWeekCount: 2 }], [[p("a")], [p("a"), p("b")]]);
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => u === "/api/purchases")).toHaveLength(2));
    await waitFor(() => expect(screen.getByTestId("dashboard")).toBeInTheDocument());
    expect(statuses.slice(statuses.indexOf("ready"))).not.toContain("loading");
    expect(card()).toBeNull();
  });
  it("waiting removes nothing and loads nothing", async () => {
    const { fetchMock } = setup([{ status: "waiting" }], [[p("a")]]);
    await screen.findByTestId("dashboard");
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchMock.mock.calls.filter(([u]) => u === "/api/purchases")).toHaveLength(1);
  });
  it("a failed reload keeps the current purchases", async () => {
    const { fetchMock } = setup([{ status: "ready", lastWeekCount: 1 }], [[p("a")]]);
    fetchMock.mockImplementationOnce(async () => ({ ok: true, json: async () => ({ purchases: [p("a")] }) }));
    fetchMock.mockImplementation(async () => ({ ok: false, json: async () => ({}) }));
    await screen.findByTestId("dashboard");
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
  });
});
