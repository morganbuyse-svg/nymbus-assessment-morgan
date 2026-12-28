import { describe, expect, it } from "vitest";
import { PlaidError, type PlaidApi } from "../../server/plaid/api";
import { FakePlaid, NEW_TYPE_DETAILED, loanDisbursementTxn, newTypeTxn } from "./fakePlaid";

async function connect(fake: FakePlaid) {
  const { accessToken } = await fake.exchangePublicToken("public-1");
  return accessToken;
}

async function walk(api: PlaidApi, token: string, start: string | null = null) {
  const added: string[] = [];
  let cursor = start;
  for (;;) {
    const page = await api.syncPage(token, cursor);
    added.push(...page.added.map((t) => t.transaction_id));
    cursor = page.nextCursor;
    if (!page.hasMore) return { added, cursor, status: page.status };
  }
}

describe("FakePlaid", () => {
  it("success pages through and records every call", async () => {
    const fake = FakePlaid.success();
    await fake.createLinkToken("u");
    const token = await connect(fake);
    expect((await walk(fake, token)).added).toEqual(["t1", "t2"]);
    expect(fake.count("syncPage")).toBe(1);
    await fake.removeItem(token);
    expect(fake.calls.map((c) => c.method)).toEqual(["createLinkToken", "exchangePublicToken", "syncPage", "removeItem"]);
  });

  it("answers NOT_READY for N checks", async () => {
    const fake = FakePlaid.notReady(2);
    const token = await connect(fake);
    expect((await fake.syncPage(token, null)).status).toBe("NOT_READY");
    expect((await fake.syncPage(token, null)).status).toBe("NOT_READY");
    expect((await walk(fake, token)).added.length).toBe(2);
  });

  it("fails partway, then recovers from the same cursor", async () => {
    const fake = FakePlaid.failsPartway();
    const token = await connect(fake);
    const first = await fake.syncPage(token, null);
    await expect(fake.syncPage(token, first.nextCursor)).rejects.toBeInstanceOf(PlaidError);
    expect((await walk(fake, token, first.nextCursor)).added).toEqual(["t2"]);
  });

  it("changes while paging, and the retry sees new data", async () => {
    const fake = FakePlaid.changesWhilePaging();
    const token = await connect(fake);
    const first = await fake.syncPage(token, null);
    await expect(fake.syncPage(token, first.nextCursor)).rejects.toMatchObject({ code: "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION" });
    expect((await walk(fake, token)).added).toEqual(["t1", "t3", "t4"]);
  });

  it("posts a pending purchase under a new id on the next sync", async () => {
    const fake = FakePlaid.pendingPosts();
    const token = await connect(fake);
    const { cursor } = await walk(fake, token);
    const next = await fake.syncPage(token, cursor);
    expect(next.removed).toEqual([{ transaction_id: "pending-1" }]);
    expect(next.added[0].pending_transaction_id).toBe("pending-1");
  });

  it("rejects a repeated public token", async () => {
    const fake = FakePlaid.success();
    await connect(fake);
    await expect(connect(fake)).rejects.toMatchObject({ code: "INVALID_PUBLIC_TOKEN" });
  });

  it("fails scripted calls and reports a gone Item", async () => {
    const fake = FakePlaid.success().fail("createLinkToken", undefined, 1);
    await expect(fake.createLinkToken("u")).rejects.toBeInstanceOf(PlaidError);
    await expect(fake.createLinkToken("u")).resolves.toBeTruthy();
    const gone = FakePlaid.itemGone();
    await expect(gone.removeItem("x")).rejects.toMatchObject({ code: "INVALID_ACCESS_TOKEN" });
  });

  it("serves no purchases and only old purchases", async () => {
    const none = FakePlaid.noPurchases();
    expect((await walk(none, await connect(none))).added).toEqual([]);
    const old = FakePlaid.onlyOld();
    const page = await old.syncPage(await connect(old), null);
    expect(page.added.length).toBeGreaterThan(0);
    const cutoff = new Date(Date.now() - 300 * 864e5).toISOString().slice(0, 10);
    expect(page.added.every((t) => t.date < cutoff)).toBe(true);
  });
  it("fails sync with ITEM_LOGIN_REQUIRED until the login is fixed", async () => {
    const fake = FakePlaid.loginRequired();
    const token = await connect(fake);
    await expect(fake.syncPage(token, null)).rejects.toMatchObject({ code: "ITEM_LOGIN_REQUIRED" });
    await expect(fake.syncPage(token, null)).rejects.toMatchObject({ code: "ITEM_LOGIN_REQUIRED" });
    fake.fixLogin();
    expect((await walk(fake, token)).added).toEqual(["t1", "t2"]);
  });
  it("records whether a link token was made in update mode", async () => {
    const fake = FakePlaid.success();
    await fake.createLinkToken("u");
    expect(fake.updateTokens).toEqual([]);
    await fake.createLinkToken("u", { accessToken: "a-1" });
    expect(fake.updateTokens).toEqual([{ userRef: "u", accessToken: "a-1" }]);
    expect(fake.calls[1].args).toEqual(["u", { accessToken: "a-1" }]);
  });
  it("makes one transaction for each new type and a loan disbursement row", () => {
    expect(Object.keys(NEW_TYPE_DETAILED)).toHaveLength(11);
    for (const type of Object.keys(NEW_TYPE_DETAILED)) {
      expect(newTypeTxn(type, `x-${type}`).personal_finance_category?.detailed).toBe(NEW_TYPE_DETAILED[type].detailed);
    }
    expect(loanDisbursementTxn("l1").personal_finance_category?.primary).toBe("LOAN_DISBURSEMENTS");
  });
});
