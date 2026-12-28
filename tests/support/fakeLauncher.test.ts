import { describe, expect, it } from "vitest";
import { realLauncher, PLAID_LINK_SCRIPT_URL } from "../../src/plaid/launcher";
import { FakeLauncher } from "./fakeLauncher";
import { takePlaidViolations } from "./noPlaidNetwork";

describe("FakeLauncher", () => {
  it("plays success", async () => {
    const fake = new FakeLauncher();
    const result = fake.open("link-token");
    fake.succeed("public-x");
    expect(await result).toEqual({ kind: "success", publicToken: "public-x" });
    expect(fake.isOpen).toBe(false);
  });

  it("plays closed early", async () => {
    const fake = new FakeLauncher();
    const result = fake.open("t");
    fake.closeEarly();
    expect(await result).toEqual({ kind: "exit", hadError: false });
  });

  it("plays an update window closed early", async () => {
    const fake = new FakeLauncher();
    const result = fake.open("t");
    fake.closeUpdateEarly();
    expect(await result).toEqual({ kind: "exit", hadError: false });
  });
  it("plays an update window that succeeds with a public token to ignore", async () => {
    const fake = new FakeLauncher();
    const result = fake.open("t");
    fake.succeedUpdate();
    expect(await result).toMatchObject({ kind: "success" });
  });
  it("plays closed with an error", async () => {
    const fake = new FakeLauncher();
    const result = fake.open("t");
    fake.closeWithError();
    expect(await result).toEqual({ kind: "exit", hadError: true });
  });

  it("plays load failure", async () => {
    const fake = new FakeLauncher();
    const result = fake.open("t");
    fake.failToLoad();
    expect(await result).toEqual({ kind: "load-failed" });
  });

  it("opens one window on a double activation, and can open again after", async () => {
    const fake = new FakeLauncher();
    const first = fake.open("t");
    const second = fake.open("t");
    expect(second).toBe(first);
    expect(fake.windowsOpened).toBe(1);
    expect(fake.openCalls).toBe(2);
    fake.closeEarly();
    await first;
    const third = fake.open("t2");
    fake.succeed();
    await third;
    expect(fake.windowsOpened).toBe(2);
  });
});

describe("sample path", () => {
  it("never adds Plaid's script unless realLauncher.open is called", () => {
    // Importing the launcher and using a fake must not touch the page.
    new FakeLauncher().open("t");
    const scripts = Array.from(document.querySelectorAll("script"));
    expect(scripts.some((s) => s.src.includes("plaid.com"))).toBe(false);
    expect(scripts.some((s) => s.src === PLAID_LINK_SCRIPT_URL)).toBe(false);
    expect(takePlaidViolations()).toEqual([]);
    expect(typeof realLauncher.open).toBe("function");
  });

  it("realLauncher joins a pending open instead of opening a second window", async () => {
    let created = 0;
    let onSuccess: (t: string) => void = () => {};
    window.Plaid = {
      create: (config) => {
        created += 1;
        onSuccess = (t) => config.onSuccess(t, {});
        return { open: () => {}, exit: () => {}, destroy: () => {} };
      },
    };
    try {
      const first = realLauncher.open("t");
      const second = realLauncher.open("t");
      expect(second).toBe(first);
      await Promise.resolve();
      await Promise.resolve();
      onSuccess("public-y");
      expect(await first).toEqual({ kind: "success", publicToken: "public-y" });
      expect(created).toBe(1);
      expect(document.querySelectorAll("script[src*='plaid.com']").length).toBe(0);
    } finally {
      delete window.Plaid;
    }
  });
});
