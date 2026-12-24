import { act, renderHook } from "@testing-library/react";
import { LOAD_TIMEOUT_MS, parsePurchases, usePurchases } from "./usePurchases";

const good = {
  id: "p1",
  store: "Cafe",
  amount: 4.5,
  date: "2026-01-02",
  category: "Coffee",
  isRefund: false,
  needsCategory: false,
  pending: false,
  account: "••42",
};

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as Response;
}

/** A fetch that never answers but rejects when aborted, like the real one. */
function hangingFetch() {
  return vi.fn((_url: string, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    }),
  );
}

describe("parsePurchases", () => {
  it("keeps approved fields and drops extras", () => {
    expect(parsePurchases({ purchases: [{ ...good, plaidId: "x" }] })).toEqual([good]);
  });

  it.each([null, "x", {}, { purchases: "no" }, { purchases: [{ ...good, amount: "4" }] }])(
    "returns null for bad shape %#",
    (body) => {
      expect(parsePurchases(body)).toBeNull();
    },
  );
});

describe("usePurchases", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    localStorage.setItem("ratings", '{"p1":"worth-it"}');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("is loading until the server answers, then ready", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ purchases: [good] })));
    const { result } = renderHook(() => usePurchases());
    expect(result.current.status).toBe("loading");
    await act(async () => {});
    expect(result.current.status).toBe("ready");
    expect(result.current.purchases).toEqual([good]);
  });

  it("fails after 15 seconds when fetch hangs", async () => {
    vi.stubGlobal("fetch", hangingFetch());
    const { result } = renderHook(() => usePurchases());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS - 1);
    });
    expect(result.current.status).toBe("loading");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.status).toBe("failed");
  });

  it("fails on a network error, an error status and bad JSON, leaving localStorage unchanged", async () => {
    const before = JSON.stringify({ ...localStorage });
    const cases: Array<() => Promise<Response>> = [
      async () => {
        throw new TypeError("network");
      },
      async () => jsonResponse({}, false),
      async () => ({ ok: true, json: async () => { throw new SyntaxError("bad json"); } }) as unknown as Response,
      async () => jsonResponse({ purchases: [{ id: 1 }] }),
    ];
    for (const impl of cases) {
      vi.stubGlobal("fetch", vi.fn(impl));
      const { result, unmount } = renderHook(() => usePurchases());
      await act(async () => {});
      expect(result.current.status).toBe("failed");
      expect(result.current.purchases).toEqual([]);
      unmount();
    }
    expect(JSON.stringify({ ...localStorage })).toBe(before);
  });

  it("retry shows loading, requests again and can succeed", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockImplementationOnce(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => usePurchases());
    await act(async () => {});
    expect(result.current.status).toBe("failed");

    act(() => result.current.retry());
    expect(result.current.status).toBe("loading");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockResolvedValueOnce(jsonResponse({ purchases: [good] }));
    act(() => result.current.retry());
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.current.status).toBe("ready");
  });
});

describe("usePurchases with no Source", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());
  const setup = (source: "sample" | "bank") =>
    localStorage.setItem(
      "worth-it/setup",
      JSON.stringify({ version: 1, introDone: true, values: ["a"], spendingTypes: ["dining"], source, importDone: true, lastWeekCount: 2, motionPaused: false }),
    );
  const noSource = () => ({ ok: false, status: 409, json: async () => ({ reason: "no-source" }) }) as Response;

  it("sets Sample again and retries once, silently", async () => {
    setup("sample");
    const f = vi
      .fn()
      .mockResolvedValueOnce(noSource())
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ purchases: [good] }));
    vi.stubGlobal("fetch", f);
    const { result } = renderHook(() => usePurchases());
    await act(async () => {});
    expect(f.mock.calls.map((c) => c[0])).toEqual(["/api/purchases", "/api/source/sample", "/api/purchases"]);
    expect(result.current.status).toBe("ready");
  });

  it("with a Bank record, clears the source and goes to setup instead of the failure screen", async () => {
    setup("bank");
    vi.stubGlobal("fetch", vi.fn(async () => noSource()));
    const { result } = renderHook(() => usePurchases());
    await act(async () => {});
    expect(result.current.status).toBe("no-source");
    const saved = JSON.parse(localStorage.getItem("worth-it/setup")!);
    expect(saved).toMatchObject({ source: null, importDone: false, values: ["a"], spendingTypes: ["dining"] });
  });

  it("does not loop when Sample is set again but the server still has no Source", async () => {
    setup("sample");
    const f = vi
      .fn()
      .mockResolvedValueOnce(noSource())
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(noSource());
    vi.stubGlobal("fetch", f);
    const { result } = renderHook(() => usePurchases());
    await act(async () => {});
    expect(f).toHaveBeenCalledTimes(3);
    expect(result.current.status).toBe("no-source");
  });
});
