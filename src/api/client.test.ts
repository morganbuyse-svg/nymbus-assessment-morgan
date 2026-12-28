import { API_TIMEOUT_MS, chooseSample, exchange, failureKind, getConfig, getPurchases, importCheck, localDate, resolveToday, linkToken, startOver, updateLinkToken } from "./client";

const res = (body: unknown, status = 200): Response =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

const good = {
  id: "p1", store: "Cafe", amount: 4.5, date: "2026-01-02", category: "Coffee",
  isRefund: false, needsCategory: false, pending: false, account: "••42",
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stub(impl: () => Promise<Response>) {
  const f = vi.fn(impl);
  vi.stubGlobal("fetch", f);
  return f;
}

describe("api client", () => {
  it("returns data for each call when the shape is right", async () => {
    stub(async () => res({ bankAvailable: true }));
    expect(await getConfig()).toEqual({ ok: true, data: { bankAvailable: true } });
    stub(async () => res({ ok: true }));
    expect(await chooseSample()).toEqual({ ok: true, data: true });
    expect(await exchange("pub-1")).toEqual({ ok: true, data: true });
    expect(await startOver()).toEqual({ ok: true, data: true });
    stub(async () => res({ linkToken: "link-one" }));
    expect(await linkToken()).toEqual({ ok: true, data: { linkToken: "link-one" } });
    stub(async () => res({ status: "ready", lastWeekCount: 3, extra: "x" }));
    expect(await importCheck()).toEqual({ ok: true, data: { status: "ready", lastWeekCount: 3 } });
    stub(async () => res({ status: "waiting" }));
    expect(await importCheck()).toEqual({ ok: true, data: { status: "waiting" } });
    stub(async () => res({ status: "needs-login", detail: "ITEM_LOGIN_REQUIRED" }));
    expect(await importCheck()).toEqual({ ok: true, data: { status: "needs-login" } });
    stub(async () => res({ linkToken: "link-upd" }));
    expect(await updateLinkToken()).toEqual({ ok: true, data: { linkToken: "link-upd" } });
    stub(async () => res({ purchases: [{ ...good, plaidId: "x" }], today: "2026-01-03" }));
    expect(await getPurchases()).toEqual({ ok: true, data: { purchases: [good], today: "2026-01-03" } });
  });

  it("sends POSTs as JSON with the public token", async () => {
    const f = stub(async () => res({ ok: true }));
    await exchange("pub-1");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/plaid/exchange");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(init.body).toBe('{"publicToken":"pub-1"}');
  });

  it("maps a 409 no-source to no-source", async () => {
    stub(async () => res({ reason: "no-source" }, 409));
    expect(await getPurchases()).toEqual({ ok: false, kind: "no-source" });
  });

  it.each([
    [404, "not-configured"],
    [502, "link-token-failed"],
    [502, "exchange-failed"],
    [502, "remove-failed"],
    [429, "rate-limited"],
    [400, "bad-request"],
  ])("returns the known reason for %i %s", async (status, reason) => {
    stub(async () => res({ reason, message: "server words" }, status));
    expect(await linkToken()).toEqual({ ok: false, kind: "reason", reason });
  });

  it("treats rate-limited and bad-request as server-down, others as reasons", () => {
    expect(failureKind({ ok: false, kind: "reason", reason: "rate-limited" })).toBe("unreachable");
    expect(failureKind({ ok: false, kind: "reason", reason: "bad-request" })).toBe("unreachable");
    expect(failureKind({ ok: false, kind: "reason", reason: "exchange-failed" })).toBe("reason");
    expect(failureKind({ ok: false, kind: "no-source" })).toBe("no-source");
  });

  it.each([
    ["network failure", async () => { throw new TypeError("network"); }],
    ["non-JSON", async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("x"); } }) as unknown as Response],
    ["wrong shape", async () => res({ bankAvailable: "yes" })],
    ["5xx without a reason", async () => res({ error: "boom" }, 500)],
    ["5xx with an unknown reason", async () => res({ reason: "stack trace here" }, 500)],
    ["no-source with the wrong status", async () => res({ reason: "no-source" }, 500)],
  ])("is unreachable on %s", async (_name, impl) => {
    stub(impl);
    expect(await getConfig()).toEqual({ ok: false, kind: "unreachable" });
  });

  it("is unreachable on a wrong-shaped purchases answer and a bad import status", async () => {
    stub(async () => res({ purchases: [{ id: 1 }] }));
    expect(await getPurchases()).toEqual({ ok: false, kind: "unreachable" });
    stub(async () => res({ status: "ready", lastWeekCount: -1 }));
    expect(await importCheck()).toEqual({ ok: false, kind: "unreachable" });
  });

  it("never carries server text in the result", async () => {
    stub(async () => res({ reason: "exchange-failed", error: "secret server words" }, 502));
    expect(JSON.stringify(await exchange("p"))).not.toContain("secret server words");
  });

  it("times out after 15 seconds as unreachable", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        new Promise<Response>((_r, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
      ),
    );
    let result: unknown;
    void getConfig().then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS - 1);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toEqual({ ok: false, kind: "unreachable" });
  });
});

describe("resolveToday (Dashboard 11.8)", () => {
  it("keeps the server's Today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00"));
    expect(resolveToday("2025-12-27")).toBe("2025-12-27");
  });
  it("uses the browser's local date when Today is missing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00"));
    expect(resolveToday(null)).toBe("2026-01-15");
    expect(resolveToday(undefined)).toBe("2026-01-15");
    expect(resolveToday("")).toBe(localDate());
  });
});
