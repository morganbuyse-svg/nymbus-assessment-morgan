import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearDeviceData } from "./clearDevice";
import { SETUP_KEY, clearSetupMemory, emptySetup, loadSetup, saveSetup, serializeSetup } from "./record";
import { getVisitPicks, setVisitPicks } from "./visitPicks";
import { markArrivalFromLaunch, peekArrivalFromLaunch } from "./arrival";

beforeEach(() => {
  window.localStorage.clear();
  clearSetupMemory();
});
afterEach(() => window.localStorage.clear());

const keyArb = fc.oneof(
  fc.string({ minLength: 1, maxLength: 12 }).map((s) => `worth-it/${s}`),
  fc.string({ minLength: 1, maxLength: 12 }).map((s) => `other/${s}`),
  fc.string({ minLength: 1, maxLength: 12 }),
);

describe("Property 10: Clearing the device keeps only the pause choice", () => {
  /** **Validates: Requirements 10.9, 10.10** */
  it("leaves only worth-it/setup, holding the empty record with the old pause choice", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(keyArb, fc.string()), { selector: ([k]) => k, maxLength: 12 }),
        fc.oneof(
          fc.boolean().map((paused) => ({ kind: "valid" as const, paused })),
          fc.constant({ kind: "damaged" as const }),
          fc.constant({ kind: "missing" as const }),
        ),
        (entries, setup) => {
          window.localStorage.clear();
          clearSetupMemory();
          for (const [k, v] of entries) window.localStorage.setItem(k, v);
          if (setup.kind === "valid") {
            saveSetup({ ...emptySetup(), introDone: true, values: ["a"], source: "sample", motionPaused: setup.paused });
          } else if (setup.kind === "damaged") {
            window.localStorage.setItem(SETUP_KEY, "{not json");
          } else {
            window.localStorage.removeItem(SETUP_KEY);
          }
          setVisitPicks("2.1", ["x"]);
          markArrivalFromLaunch();
          const others = entries.filter(([k]) => !k.startsWith("worth-it/"));
          const expectedPaused = setup.kind === "valid" ? setup.paused : false;

          clearDeviceData();

          const worthIt: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i)!;
            if (k.startsWith("worth-it/")) worthIt.push(k);
          }
          expect(worthIt).toEqual([SETUP_KEY]);
          const expected = { ...emptySetup(), motionPaused: expectedPaused };
          expect(window.localStorage.getItem(SETUP_KEY)).toBe(serializeSetup(expected));
          for (const [k, v] of others) expect(window.localStorage.getItem(k)).toBe(v);
          expect(loadSetup()).toEqual(expected);
          expect(getVisitPicks("2.1")).toBeUndefined();
          expect(peekArrivalFromLaunch()).toBe(false);
        },
      ),
    );
  });
});
