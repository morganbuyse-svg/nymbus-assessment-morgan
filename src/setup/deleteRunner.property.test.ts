import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEVICE_FAILED, SERVER_FAILED, failureMessage, runDelete } from "./deleteRunner";

describe("Property 9: Deleting runs in order, stops at the first failure and says the right thing", () => {
  /** **Validates: Requirements 10.4, 10.6, 10.7** */
  it("returns the right outcome and message for every choice of failing step", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("none", "server", "device"),
        fc.constantFrom("false", "throw"),
        async (fails, how) => {
          const calls: string[] = [];
          const outcome = await runDelete({
            server: async () => {
              calls.push("server");
              if (fails === "server") {
                if (how === "throw") throw new Error("down");
                return false;
              }
              return true;
            },
            device: () => {
              calls.push("device");
              if (fails === "device") {
                if (how === "throw") throw new Error("blocked");
                return false;
              }
              return true;
            },
          });
          if (fails === "none") {
            expect(outcome).toEqual({ kind: "done" });
            expect(calls).toEqual(["server", "device"]);
            expect(failureMessage(outcome)).toBeNull();
          } else if (fails === "server") {
            expect(outcome).toEqual({ kind: "server-failed" });
            expect(calls).toEqual(["server"]);
            expect(failureMessage(outcome)).toBe(SERVER_FAILED);
          } else {
            expect(outcome).toEqual({ kind: "device-failed" });
            expect(calls).toEqual(["server", "device"]);
            expect(failureMessage(outcome)).toBe(DEVICE_FAILED);
          }
        },
      ),
    );
  });

  /** **Validates: Requirements 10.8** */
  it("runs the server step once however many taps arrive while it runs", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 12 }), async (taps) => {
        let serverCalls = 0;
        let release: (ok: boolean) => void = () => {};
        const steps = {
          server: () => {
            serverCalls += 1;
            return new Promise<boolean>((r) => (release = r));
          },
          device: () => true,
        };
        const runs = Array.from({ length: taps }, () => runDelete(steps));
        release(true);
        const outcomes = await Promise.all(runs);
        expect(serverCalls).toBe(1);
        expect(outcomes.every((o) => o.kind === "done")).toBe(true);
      }),
    );
  });
});
