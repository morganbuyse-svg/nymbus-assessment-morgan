import { describe, expect, it } from "vitest";
import { PlaidError, realPlaidApi } from "./api";

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

function stub(status: number, payload: unknown) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(init.body as string),
    });
    return new Response(JSON.stringify(payload), { status });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

describe("realPlaidApi", () => {
  it("makes a link token with the fixed settings, secrets only in headers", async () => {
    const { calls, fetchFn } = stub(200, { link_token: "link-x" });
    const result = await realPlaidApi("id-1", "sec-1", fetchFn).createLinkToken("ref-1");
    expect(result).toEqual({ linkToken: "link-x" });
    const call = calls[0];
    expect(call.url).toBe("https://sandbox.plaid.com/link/token/create");
    expect(call.headers["PLAID-CLIENT-ID"]).toBe("id-1");
    expect(call.headers["PLAID-SECRET"]).toBe("sec-1");
    expect(call.body).toEqual({
      client_name: "Worth It",
      products: ["transactions"],
      country_codes: ["US"],
      language: "en",
      user: { client_user_id: "ref-1" },
    });
    expect(JSON.stringify(call.body)).not.toContain("sec-1");
  });

  it("makes an update-mode link token with the access token and no products", async () => {
    const { calls, fetchFn } = stub(200, { link_token: "link-u" });
    await realPlaidApi("id-1", "sec-1", fetchFn).createLinkToken("ref-1", { accessToken: "access-1" });
    expect(calls[0].body).toEqual({
      client_name: "Worth It",
      country_codes: ["US"],
      language: "en",
      user: { client_user_id: "ref-1" },
      access_token: "access-1",
    });
    expect(calls[0].body).not.toHaveProperty("products");
    expect(calls[0].body).not.toHaveProperty("days_requested");
  });
  it("keeps only error_type and error_code from a failure", async () => {
    const { fetchFn } = stub(400, {
      error_type: "ITEM_ERROR",
      error_code: "ITEM_LOGIN_REQUIRED",
      error_message: "secret-ish detail",
      request_id: "abc",
    });
    const error = await realPlaidApi("a", "b", fetchFn)
      .removeItem("access-1")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PlaidError);
    const plaid = error as PlaidError;
    expect([plaid.type, plaid.code]).toEqual(["ITEM_ERROR", "ITEM_LOGIN_REQUIRED"]);
    expect(JSON.stringify(plaid)).not.toContain("secret-ish");
    expect(plaid.message).not.toContain("access-1");
  });

  it("maps a sync page and sends the cursor only when there is one", async () => {
    const { calls, fetchFn } = stub(200, {
      added: [],
      modified: [],
      removed: [{ transaction_id: "t1", account_id: "extra" }],
      accounts: [{ account_id: "a1", mask: "0000", balances: {} }],
      next_cursor: "c2",
      has_more: false,
      transactions_update_status: "HISTORICAL_UPDATE_COMPLETE",
    });
    const page = await realPlaidApi("a", "b", fetchFn).syncPage("tok", null);
    expect(calls[0].body.cursor).toBeUndefined();
    expect(page).toEqual({
      added: [],
      modified: [],
      removed: [{ transaction_id: "t1" }],
      accounts: [{ account_id: "a1", mask: "0000" }],
      nextCursor: "c2",
      hasMore: false,
      status: "HISTORICAL_UPDATE_COMPLETE",
    });
  });
});
