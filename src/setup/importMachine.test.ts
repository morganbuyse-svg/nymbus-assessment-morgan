import { describe, expect, it } from "vitest";
import { importReducer as r, initialImportState, type ImportEvent, type ImportState } from "./importMachine";

const run = (events: ImportEvent[], from: ImportState = initialImportState) =>
  events.reduce((acc, e) => r(acc.state, e), { state: from, effects: [] as string[] } as ReturnType<typeof r>);

describe("importMachine", () => {
  it("bank happy path", () => {
    const s = run([
      { t: "choose-bank" }, { t: "token-ok" }, { t: "link-success" }, { t: "exchange-ok", now: 0 },
      { t: "check", result: { ready: 3 }, now: 3000 },
    ]);
    expect(s.state).toEqual({ tag: "done", lastWeekCount: 3 });
  });
  it("closed vs error exits", () => {
    const open = run([{ t: "choose-bank" }, { t: "token-ok" }]).state;
    expect(r(open, { t: "link-exit", hadError: false }).state).toMatchObject({ kind: "closed" });
    expect(r(open, { t: "link-exit", hadError: true }).state).toMatchObject({ kind: "error" });
  });
  it("slow after 30s of waiting, then retry checks again with fresh clock", () => {
    const imp = run([{ t: "choose-bank" }, { t: "token-ok" }, { t: "link-success" }, { t: "exchange-ok", now: 1000 }]);
    expect(r(imp.state, { t: "check", result: "waiting", now: 30999 }).effects).toEqual(["check-after-3s"]);
    const slow = r(imp.state, { t: "check", result: "waiting", now: 31000 });
    expect(slow.state).toMatchObject({ kind: "slow", retry: "check" });
    const again = r(slow.state, { t: "retry", now: 40000 });
    expect(again.state).toMatchObject({ tag: "importing", waitingSince: 40000 });
    expect(again.effects).toEqual(["check-after-3s"]);
  });
  it("a sample import holds 4.1 for 2.5s before done", () => {
    const s = run([{ t: "choose-sample", now: 0 }, { t: "check", result: { ready: 2 }, now: 500 }]);
    expect(s.effects).toEqual(["wait-for-hold"]);
    expect(r(s.state, { t: "tick", now: 2499 }).state.tag).toBe("importing");
    expect(r(s.state, { t: "tick", now: 2500 }).state).toEqual({ tag: "done", lastWeekCount: 2 });
  });
  it("ready with zero is no-recent", () => {
    const s = run([{ t: "choose-sample", now: 0 }, { t: "check", result: { ready: 0 }, now: 3000 }]);
    expect(s.state).toMatchObject({ kind: "no-recent" });
  });
  it("server-down retry repeats the failed action", () => {
    const down = run([{ t: "choose-bank" }, { t: "failure", kind: "unreachable" }]);
    expect(down.state).toMatchObject({ kind: "server-down", failed: "request-token" });
    expect(r(down.state, { t: "retry", now: 0 }).effects).toEqual(["request-token"]);
    const sd = run([{ t: "choose-sample", now: 0 }, { t: "failure", kind: "unreachable" }]);
    expect(r(sd.state, { t: "retry", now: 5 }).effects).toEqual(["set-sample", "check-after-3s"]);
  });
  it("reason failure and failed check give error; bad shape gives server-down", () => {
    const imp = run([{ t: "choose-sample", now: 0 }]).state;
    expect(r(imp, { t: "check", result: "failed", now: 1 }).state).toMatchObject({ kind: "error" });
    expect(r(imp, { t: "check", result: "needs-login", now: 1 }).state).toMatchObject({ kind: "error" });
    expect(r(imp, { t: "check", result: { ready: -1 }, now: 1 }).state).toMatchObject({ kind: "server-down" });
    expect(run([{ t: "choose-bank" }, { t: "failure", kind: "reason" }]).state).toMatchObject({ kind: "error" });
  });
});
