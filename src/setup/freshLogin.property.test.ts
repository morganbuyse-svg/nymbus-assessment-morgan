import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import type { ImportCheck } from "../api/client";
import { checkStatus, freshLogin, initialFreshLogin, type FreshLoginEvent } from "./freshLogin";
// Feature: connect-with-plaid, Property 7: A bank needs a fresh login exactly until a good check says otherwise
// **Validates: Requirements 9.3, 9.7, 9.8, 9.9, 9.10, 9.11, 9.14**
const eventArb: fc.Arbitrary<FreshLoginEvent> = fc.oneof(
  fc.constantFrom<"ok" | "needs-login" | "unknown">("ok", "needs-login", "unknown").map<FreshLoginEvent>((status) => ({ type: "checked", status })),
  fc.constantFrom<FreshLoginEvent>(
    { type: "login-start" },
    { type: "login-closed" },
    { type: "login-failed" },
    { type: "login-success" },
  ),
);
const answerArb: fc.Arbitrary<ImportCheck> = fc.oneof(
  fc.nat(50).map<ImportCheck>((lastWeekCount) => ({ status: "ready", lastWeekCount })),
  fc.constant<ImportCheck>({ status: "waiting" }),
  fc.constant<ImportCheck>({ status: "needs-login" }),
  fc.constant<ImportCheck>({ status: "failed" }),
);
describe("Property 7: fresh login", () => {
  it("shows the card exactly when the last known check was needs-login", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 40 }), (events) => {
        let state = initialFreshLogin;
        let lastKnown: "ok" | "needs-login" | null = null;
        for (const event of events) {
          state = freshLogin(state, event);
          if (event.type === "checked" && event.status !== "unknown") lastKnown = event.status;
          expect(state.card).toBe(lastKnown === "needs-login");
        }
      }),
      { numRuns: 100 },
    );
  });
  it("closing, failing, succeeding or a second start never changes the card", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.constantFrom("login-start", "login-closed", "login-failed", "login-success"), (card, type) => {
        const next = freshLogin({ card, opening: true }, { type } as FreshLoginEvent);
        expect(next.card).toBe(card);
      }),
      { numRuns: 100 },
    );
    const once = freshLogin(initialFreshLogin, { type: "login-start" });
    expect(freshLogin(once, { type: "login-start" })).toBe(once);
  });
  it("maps check answers: ready and waiting are ok, needs-login stays, failed is unknown", () => {
    fc.assert(
      fc.property(answerArb, (answer) => {
        const expected = { ready: "ok", waiting: "ok", "needs-login": "needs-login", failed: "unknown" }[answer.status];
        expect(checkStatus(answer)).toBe(expected);
      }),
      { numRuns: 100 },
    );
  });
});
