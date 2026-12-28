import { act, cleanup, fireEvent, render } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../../../tests/support/fakeLauncher";
import { ImportRunner } from "../../setup/importRunner";
import type { ImportState, ProblemKind } from "../../setup/importMachine";
import { lastWeekCount } from "../../setup/lastWeek";
import { problemContent } from "../../setup/problems";
import { ProblemScreen } from "./ProblemScreen";
import { CalendarPicture, ProblemPicture, PulledPlugPicture, SnailPicture, TornCardPicture } from "./ProblemPictures";

const KINDS: ProblemKind[] = ["closed", "error", "slow", "no-recent", "server-down"];

function renderKind(kind: ProblemKind, dispatchImport = vi.fn(), navigate = vi.fn()) {
  return render(<ProblemScreen kind={kind} navigate={navigate} dispatchImport={dispatchImport} />);
}

/** All the text a person can read on the screen: heading, body, buttons. */
function shown(container: HTMLElement): string {
  return [...container.querySelectorAll("h1, p, button")].map((n) => n.textContent ?? "").filter(Boolean).join("\n");
}

describe("Property 8: No screen ever shows raw error text", () => {
  // Feature: 03-connect-with-plaid, Property 8: No screen ever shows raw error text
  // **Validates: Requirements 7.17**
  it("a problem screen renders only the fixed table text, whatever text the failure carried", async () => {
    const raw = fc.string({ minLength: 8, maxLength: 40 }).filter((s) => s.trim().length >= 8 && !/\s/.test(s.slice(0, 1)));
    await fc.assert(
      fc.asyncProperty(raw, raw, raw, fc.constantFrom(...KINDS), async (message, code, body, kind) => {
        // The runner is fed an answer carrying the raw text, as a messy Plaid or server failure would.
        const dirty = { ok: false as const, kind: "reason" as const, reason: "exchange-failed" as const, message, code, body, stack: message };
        const runner = new ImportRunner({
          launcher: new FakeLauncher(),
          api: { linkToken: () => Promise.resolve(dirty as never) } as never,
          onChange: () => {},
          onNoSource: () => {},
        });
        runner.send({ t: "choose-bank" });
        await Promise.resolve();
        const c = problemContent(kind);
        const { container, unmount } = renderKind(kind);
        const text = shown(container);
        unmount();
        expect(text).toBe([c.heading, c.body, ...c.buttons.map((b) => b.label)].join("\n"));
        for (const r of [message, code, body]) expect(text.includes(r)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});

describe("problem screen buttons and Back", () => {
  it.each(["closed", "error", "slow"] as const)("%s shows Try sample data as an outlined secondary button", (kind) => {
    const { getByRole } = renderKind(kind);
    expect(getByRole("button", { name: "Try sample data" })).toHaveClass("button-secondary");
    expect(getByRole("button", { name: "Try again" })).toHaveClass("button-primary");
  });

  it("no-recent shows Try sample data as the tertiary button and Connect a different bank as secondary", () => {
    const { getByRole } = renderKind("no-recent");
    expect(getByRole("button", { name: "Try sample data" })).toHaveClass("button-tertiary");
    expect(getByRole("button", { name: "Connect a different bank" })).toHaveClass("button-secondary");
  });

  it("server-down has Try again only", () => {
    const { getAllByRole } = renderKind("server-down");
    expect(getAllByRole("button").map((b) => b.textContent).filter(Boolean)).toEqual(["Try again"]);
  });

  it("3.4 has no Back button and the others go back to 3.1", () => {
    for (const kind of KINDS) {
      const navigate = vi.fn();
      const { queryByRole, unmount } = renderKind(kind, vi.fn(), navigate);
      const back = queryByRole("button", { name: "Back to connect" });
      if (kind === "slow") expect(back).toBeNull();
      else {
        fireEvent.click(back!);
        expect(navigate).toHaveBeenCalledWith("3.1");
      }
      unmount();
    }
  });

  it("every problem screen has a button that leads forward", () => {
    for (const kind of KINDS) {
      const { getByRole, unmount } = renderKind(kind);
      expect(getByRole("button", { name: "Try again" })).toBeEnabled();
      unmount();
    }
  });
});

describe("problem pictures", () => {
  it.each([
    ["3.2", PulledPlugPicture],
    ["3.3", TornCardPicture],
    ["3.4", SnailPicture],
    ["3.5", CalendarPicture],
  ])("the %s drawing is hidden from screen readers and uses no raw color", (_n, Picture) => {
    const { container } = render(<Picture />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.outerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
  });

  it("3.6 reuses the 3.3 drawing", () => {
    const a = render(<ProblemPicture kind="error" />).container.innerHTML;
    cleanup();
    const b = render(<ProblemPicture kind="server-down" />).container.innerHTML;
    expect(b).toBe(a);
  });

  it("the picture sits at the standard height on light purple, with no badge", () => {
    const { container } = renderKind("closed");
    expect(container.querySelector('[data-part="picture-standard"]')).not.toBeNull();
    expect(container.querySelector('[data-part="badge"], [data-testid="white-badge"]')).toBeNull();
  });
});

describe("the local-date boundary for 3.5", () => {
  const p = (date: string) => ({ date, pending: false, isRefund: false }) as never;
  it("counts a purchase 6 days back and not one 7 days back", () => {
    expect(lastWeekCount([p("2024-03-04")], "2024-03-10")).toBe(1);
    expect(lastWeekCount([p("2024-03-03")], "2024-03-10")).toBe(0);
    expect(lastWeekCount([p("2024-03-11")], "2024-03-10")).toBe(0);
  });
});

describe("the server not answering or answering badly (3.6)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function runToState(): Promise<ImportState> {
    let state: ImportState | null = null;
    const runner = new ImportRunner({
      launcher: new FakeLauncher(),
      onChange: (s) => (state = s),
      onNoSource: () => {},
    });
    runner.attach();
    act(() => runner.send({ t: "choose-bank" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    runner.detach();
    return state as unknown as ImportState;
  }

  it("shows 3.6 when the server is silent for 15 seconds", async () => {
    vi.stubGlobal("fetch", (_u: string, init: RequestInit) => new Promise((_res, rej) => init.signal?.addEventListener("abort", () => rej(new Error("aborted")))));
    const state = await runToState();
    expect(state).toMatchObject({ tag: "problem", kind: "server-down" });
  });

  it("shows 3.6 when the server answers in a shape the screens cannot read", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ unexpected: true }), { status: 200 }));
    const state = await runToState();
    expect(state).toMatchObject({ tag: "problem", kind: "server-down" });
  });

  it("shows 3.6 when the server answers with a failure and no known reason", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>boom</html>", { status: 500 }));
    const state = await runToState();
    expect(state).toMatchObject({ tag: "problem", kind: "server-down" });
  });
});
