import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../../tests/support/fakeLauncher";
import { ImportRunner, type RunnerApi } from "./importRunner";
import type { ImportState } from "./importMachine";

const ok = <T,>(data: T) => Promise.resolve({ ok: true as const, data });

function setup(api: Partial<RunnerApi> = {}) {
  const launcher = new FakeLauncher();
  const states: ImportState[] = [];
  const noSource = vi.fn();
  const full: RunnerApi = {
    linkToken: () => ok({ linkToken: "link-sandbox-fake" }),
    exchange: () => ok(true as const),
    chooseSample: () => ok(true as const),
    importCheck: () => ok({ status: "ready" as const, lastWeekCount: 4 }),
    ...api,
  };
  const runner = new ImportRunner({ launcher, api: full, onChange: (s) => states.push(s), onNoSource: noSource });
  return { runner, launcher, states, noSource };
}

describe("ImportRunner", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("runs the bank path: token, window, exchange, check, done", async () => {
    const { runner, launcher } = setup();
    runner.send({ t: "choose-bank" });
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.state.tag).toBe("link-open");
    expect(launcher.tokens).toEqual(["link-sandbox-fake"]);
    launcher.succeed();
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.state.tag).toBe("importing");
    await vi.advanceTimersByTimeAsync(3000);
    expect(runner.state).toEqual({ tag: "done", lastWeekCount: 4 });
  });

  it("shows the closed-early problem when the window closes", async () => {
    const { runner, launcher } = setup();
    runner.send({ t: "choose-bank" });
    await vi.advanceTimersByTimeAsync(0);
    launcher.closeEarly();
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.state).toMatchObject({ tag: "problem", kind: "closed" });
  });

  it("holds a sample import for 1.5 seconds, then finishes after the first check", async () => {
    const { runner } = setup();
    runner.send({ t: "choose-sample" });
    await vi.advanceTimersByTimeAsync(2999);
    expect(runner.state.tag).toBe("importing");
    await vi.advanceTimersByTimeAsync(1);
    expect(runner.state).toEqual({ tag: "done", lastWeekCount: 4 });
  });

  it("maps an unreachable server to the server-down problem and retries the failed effect", async () => {
    let calls = 0;
    const { runner } = setup({
      linkToken: () => (++calls === 1 ? Promise.resolve({ ok: false as const, kind: "unreachable" as const }) : ok({ linkToken: "t" })),
    });
    runner.send({ t: "choose-bank" });
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.state).toMatchObject({ tag: "problem", kind: "server-down" });
    runner.send({ t: "retry" });
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.state.tag).toBe("link-open");
  });

  it("goes idle and calls onNoSource on a no-source answer", async () => {
    const { runner, noSource } = setup({ importCheck: () => Promise.resolve({ ok: false as const, kind: "no-source" as const }) });
    runner.send({ t: "choose-sample" });
    await vi.advanceTimersByTimeAsync(3000);
    expect(runner.state.tag).toBe("idle");
    expect(noSource).toHaveBeenCalledOnce();
  });

  it("ignores answers after detach", async () => {
    const { runner, launcher } = setup();
    runner.send({ t: "choose-bank" });
    await vi.advanceTimersByTimeAsync(0);
    runner.detach();
    launcher.succeed();
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.state.tag).toBe("link-open");
  });
});
