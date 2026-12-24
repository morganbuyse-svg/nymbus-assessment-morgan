import { PlaidError, type PlaidApi, type PlaidTxn, type SyncPage } from "./api";

export type SyncResult = {
  added: PlaidTxn[];
  modified: PlaidTxn[];
  removed: { transaction_id: string }[];
  accounts: { account_id: string; mask: string | null }[];
  nextCursor: string;
  ready: boolean;
};

const MUTATION_CODE = "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION";
const MAX_RESTARTS = 3;

async function readAllPages(api: PlaidApi, accessToken: string, cursor: string | null): Promise<SyncResult> {
  const added: PlaidTxn[] = [];
  const modified: PlaidTxn[] = [];
  const removed: { transaction_id: string }[] = [];
  const accounts = new Map<string, { account_id: string; mask: string | null }>();
  let current = cursor;
  let page: SyncPage;
  do {
    page = await api.syncPage(accessToken, current);
    added.push(...page.added);
    modified.push(...page.modified);
    removed.push(...page.removed);
    for (const account of page.accounts) accounts.set(account.account_id, account);
    current = page.nextCursor;
  } while (page.hasMore);

  const ready =
    (page.status === "INITIAL_UPDATE_COMPLETE" || page.status === "HISTORICAL_UPDATE_COMPLETE") &&
    page.nextCursor !== "";
  return { added, modified, removed, accounts: [...accounts.values()], nextCursor: page.nextCursor, ready };
}

/**
 * Reads every page before returning, so nothing is applied from a half-read sync.
 * On a mutation-during-pagination error, starts again from the original cursor, up to three times.
 * Any other PlaidError propagates.
 */
export async function syncAll(api: PlaidApi, accessToken: string, cursor: string | null): Promise<SyncResult> {
  for (let restarts = 0; ; restarts++) {
    try {
      return await readAllPages(api, accessToken, cursor);
    } catch (error) {
      const mutated = error instanceof PlaidError && error.code === MUTATION_CODE;
      if (!mutated || restarts >= MAX_RESTARTS) throw error;
    }
  }
}
