import { describe, expect, it } from "vitest";
import { PlaidError, type PlaidApi, type PlaidTxn, type SyncPage } from "./api";
import { syncAll } from "./sync";

const txn = (id: string): PlaidTxn => ({ transaction_id: id, account_id: "a1", amount: 1, date: "2025-01-01", pending: false });

function page(over: Partial<SyncPage>): SyncPage {
  return { added: [], modified: [], removed: [], accounts: [], nextCursor: "c", hasMore: false, status: "HISTORICAL_UPDATE_COMPLETE", ...over };
}

function apiFrom(steps: (SyncPage | PlaidError)[], seen: (string | null)[] = []): PlaidApi {
  let i = 0;
  return {
    async syncPage(_t, cursor) {
      seen.push(cursor);
      const step = steps[i++];
      if (step instanceof PlaidError) throw step;
      return step;
    },
  } as PlaidApi;
}

const mutation = () => new PlaidError("TRANSACTIONS_ERROR", "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION");

describe("syncAll", () => {
  it("combines every page and reports ready from the last page", async () => {
    const api = apiFrom([
      page({ added: [txn("1")], accounts: [{ account_id: "a1", mask: "42" }], nextCursor: "c1", hasMore: true }),
      page({ added: [txn("2")], removed: [{ transaction_id: "x" }], accounts: [{ account_id: "a1", mask: "42" }], nextCursor: "c2" }),
    ]);
    const result = await syncAll(api, "tok", null);
    expect(result.added.map((t) => t.transaction_id)).toEqual(["1", "2"]);
    expect(result.removed).toHaveLength(1);
    expect(result.accounts).toHaveLength(1);
    expect(result.nextCursor).toBe("c2");
    expect(result.ready).toBe(true);
  });

  it("is not ready when not ready or when the cursor is empty", async () => {
    expect((await syncAll(apiFrom([page({ status: "NOT_READY", nextCursor: "" })]), "t", null)).ready).toBe(false);
    expect((await syncAll(apiFrom([page({ nextCursor: "" })]), "t", null)).ready).toBe(false);
    expect((await syncAll(apiFrom([page({ status: "UNKNOWN" })]), "t", null)).ready).toBe(false);
  });

  it("restarts from the original cursor after a mutation and drops partial results", async () => {
    const seen: (string | null)[] = [];
    const api = apiFrom(
      [page({ added: [txn("old")], nextCursor: "c1", hasMore: true }), mutation(), page({ added: [txn("new")] })],
      seen,
    );
    const result = await syncAll(api, "t", "start");
    expect(result.added.map((t) => t.transaction_id)).toEqual(["new"]);
    expect(seen).toEqual(["start", "c1", "start"]);
  });

  it("gives up after three restarts", async () => {
    const api = apiFrom([mutation(), mutation(), mutation(), mutation()]);
    await expect(syncAll(api, "t", null)).rejects.toMatchObject({ code: "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION" });
  });

  it("succeeds on the third restart", async () => {
    const api = apiFrom([mutation(), mutation(), mutation(), page({ added: [txn("1")] })]);
    expect((await syncAll(api, "t", null)).added).toHaveLength(1);
  });

  it("propagates other Plaid errors", async () => {
    const api = apiFrom([new PlaidError("ITEM_ERROR", "ITEM_LOGIN_REQUIRED")]);
    await expect(syncAll(api, "t", null)).rejects.toMatchObject({ code: "ITEM_LOGIN_REQUIRED" });
  });
});
