/**
 * A scripted stand-in for Plaid. Implements `PlaidApi`, so tests need no keys and no network.
 * Every value here is made up. Every call is recorded so tests can count them.
 *
 * Sync model: a scenario is a list of rounds. A round is the list of pages one full
 * sync walks through. A sync that starts with a null cursor begins at round 0. The cursor
 * returned by a round's last page points at the next round, so a later sync (with the
 * stored cursor) sees what changed since. When no next round exists, it returns an empty,
 * finished page with the same cursor.
 */
import { PlaidError, type PlaidApi, type PlaidTxn, type SyncPage } from "../../server/plaid/api";

export type FakeMethod = "createLinkToken" | "exchangePublicToken" | "syncPage" | "removeItem";

export type FakeCall = { method: FakeMethod; args: unknown[] };

/** One page in a scripted round. */
export type ScriptedPage =
  | Partial<Pick<SyncPage, "added" | "modified" | "removed" | "accounts" | "status">>
  | {
      /** Throw this instead of returning the page, `times` times (default once). */
      fail: PlaidError;
      times?: number;
      /** When the failure trips, swap the pages of this round for these (data changed mid-paging). */
      replaceRound?: ScriptedPage[];
    };

export type Round = ScriptedPage[];

export type FakePlaidOptions = {
  rounds?: Round[];
  /** The first N syncs that start from a null cursor answer NOT_READY with nothing in them. */
  notReadyChecks?: number;
  /** The removal call reports the Item as already gone. Sync on it fails the same way. */
  itemGone?: boolean;
};

const DEFAULT_ACCOUNTS = [{ account_id: "acc-1", mask: "42" }];

export const ITEM_GONE_ERROR = () => new PlaidError("INVALID_INPUT", "INVALID_ACCESS_TOKEN");
export const MUTATION_ERROR = () =>
  new PlaidError("TRANSACTIONS_ERROR", "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION");

/** A made-up Plaid transaction. */
export function txn(id: string, overrides: Partial<PlaidTxn> = {}): PlaidTxn {
  return {
    transaction_id: id,
    pending_transaction_id: null,
    account_id: "acc-1",
    amount: 12.5,
    date: daysAgo(3),
    name: `Store ${id}`,
    merchant_name: `Store ${id}`,
    pending: false,
    personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_RESTAURANT", confidence_level: "HIGH" },
    ...overrides,
  };
}

/** The app types added in this spec, each with a Plaid detailed category that classifies to it. */
export const NEW_TYPE_DETAILED: Readonly<Record<string, { primary: string; detailed: string }>> = {
  "fast-food": { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_FAST_FOOD" },
  clothes: { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES" },
  electronics: { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_ELECTRONICS" },
  books: { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS" },
  games: { primary: "ENTERTAINMENT", detailed: "ENTERTAINMENT_VIDEO_GAMES" },
  fitness: { primary: "PERSONAL_CARE", detailed: "PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS" },
  "gas-and-parking": { primary: "TRANSPORTATION", detailed: "TRANSPORTATION_GAS" },
  pets: { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_PET_SUPPLIES" },
  gifts: { primary: "GENERAL_MERCHANDISE", detailed: "GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES" },
  "personal-care": { primary: "PERSONAL_CARE", detailed: "PERSONAL_CARE_HAIR_AND_BEAUTY" },
  "home-goods": { primary: "HOME_IMPROVEMENT", detailed: "HOME_IMPROVEMENT_FURNITURE" },
};

/** One made-up transaction for a new spending type. */
export function newTypeTxn(type: keyof typeof NEW_TYPE_DETAILED, id: string, overrides: Partial<PlaidTxn> = {}): PlaidTxn {
  const { primary, detailed } = NEW_TYPE_DETAILED[type];
  return txn(id, { personal_finance_category: { primary, detailed, confidence_level: "HIGH" }, ...overrides });
}

/** A loan disbursement. The app leaves it out like income and transfers. */
export function loanDisbursementTxn(id: string, overrides: Partial<PlaidTxn> = {}): PlaidTxn {
  return txn(id, {
    amount: -500,
    personal_finance_category: { primary: "LOAN_DISBURSEMENTS", detailed: "LOAN_DISBURSEMENTS_PERSONAL_LOAN", confidence_level: "HIGH" },
    ...overrides,
  });
}

export function daysAgo(days: number, from: Date = new Date()): string {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export class FakePlaid implements PlaidApi {
  readonly calls: FakeCall[] = [];

  private rounds: Round[];
  private notReadyLeft: number;
  private readonly itemGone: boolean;
  private readonly failures = new Map<FakeMethod, { error: PlaidError; times: number }>();
  private readonly pageFailuresLeft = new Map<string, number>();
  private readonly usedPublicTokens = new Set<string>();
  private readonly liveTokens = new Set<string>();
  private tokenCount = 0;
  private loginRequiredLeft = 0;
  /** Update-mode link tokens made so far (userRef and the access token asked for). */
  readonly updateTokens: { userRef: string; accessToken: string }[] = [];

  constructor(options: FakePlaidOptions = {}) {
    this.rounds = options.rounds ?? [[{ added: [txn("t1"), txn("t2", { amount: 40 })] }]];
    this.notReadyLeft = options.notReadyChecks ?? 0;
    this.itemGone = options.itemGone ?? false;
  }

  // ---- Scenarios ----

  /** A bank that connects and returns a few recent purchases. */
  static success(): FakePlaid {
    return new FakePlaid();
  }

  /** A bank that answers NOT_READY for the first `checks` syncs, then succeeds. */
  static notReady(checks: number): FakePlaid {
    return new FakePlaid({ notReadyChecks: checks });
  }

  /** A connected bank with no purchases at all. */
  static noPurchases(): FakePlaid {
    return new FakePlaid({ rounds: [[{ added: [] }]] });
  }

  /** A connected bank whose purchases are all older than the review window. */
  static onlyOld(): FakePlaid {
    return new FakePlaid({
      rounds: [[{ added: [txn("old1", { date: daysAgo(400) }), txn("old2", { date: daysAgo(500) })] }]],
    });
  }

  /** Page 1 arrives, page 2 fails with `error`, `times` times (default once), then works. */
  static failsPartway(error: PlaidError = new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), times = 1): FakePlaid {
    return new FakePlaid({
      rounds: [[{ added: [txn("t1")] }, { fail: error, times }, { added: [txn("t2")] }]],
    });
  }

  /** Plaid reports a mutation during paging on page 2. The retry sees different data. */
  static changesWhilePaging(): FakePlaid {
    return new FakePlaid({
      rounds: [
        [
          { added: [txn("t1")] },
          {
            fail: MUTATION_ERROR(),
            replaceRound: [{ added: [txn("t1"), txn("t3", { amount: 7 })] }, { added: [txn("t4")] }],
          },
          { added: [txn("t2")] },
        ],
      ],
    });
  }

  /** First sync has a pending purchase. The next sync removes it and adds the posted one under a new id. */
  static pendingPosts(): FakePlaid {
    return new FakePlaid({
      rounds: [
        [{ added: [txn("pending-1", { pending: true, amount: 20 }), txn("t1")] }],
        [
          {
            added: [txn("posted-1", { pending: false, amount: 20, pending_transaction_id: "pending-1" })],
            removed: [{ transaction_id: "pending-1" }],
          },
        ],
      ],
    });
  }

  /** The Item is already gone at Plaid: removal and sync both report it. */
  static itemGone(): FakePlaid {
    return new FakePlaid({ itemGone: true });
  }

  /** A connected bank whose sync fails with ITEM_LOGIN_REQUIRED until `fixLogin()`. */
  static loginRequired(): FakePlaid {
    return new FakePlaid().requireLogin();
  }

  // ---- Scripting ----

  /** Sync fails with ITEM_LOGIN_REQUIRED `times` times (default until fixed). */
  requireLogin(times = Infinity): this {
    this.loginRequiredLeft = times;
    return this;
  }

  /** The login is fixed: sync works again. */
  fixLogin(): this {
    this.loginRequiredLeft = 0;
    return this;
  }

  /** Make a method fail `times` times (default every time) with `error`. */
  fail(method: FakeMethod, error: PlaidError = new PlaidError("API_ERROR", "INTERNAL_SERVER_ERROR"), times = Infinity): this {
    this.failures.set(method, { error, times });
    return this;
  }

  /** Stop a method from failing. */
  heal(method: FakeMethod): this {
    this.failures.delete(method);
    return this;
  }

  /** Replace the sync script. */
  setRounds(rounds: Round[]): this {
    this.rounds = rounds;
    this.pageFailuresLeft.clear();
    return this;
  }

  // ---- Reading what happened ----

  count(method: FakeMethod): number {
    return this.calls.filter((c) => c.method === method).length;
  }

  get totalCalls(): number {
    return this.calls.length;
  }

  /** Access tokens handed out and not yet removed. */
  get connectedTokens(): string[] {
    return [...this.liveTokens];
  }

  reset(): void {
    this.calls.length = 0;
  }

  // ---- PlaidApi ----

  async createLinkToken(userRef: string, update?: { accessToken: string }): Promise<{ linkToken: string }> {
    this.record("createLinkToken", update ? [userRef, update] : [userRef]);
    this.maybeFail("createLinkToken");
    if (update) this.updateTokens.push({ userRef, accessToken: update.accessToken });
    return { linkToken: (`fake-link-token-${++this.tokenCount}`) };
  }

  async exchangePublicToken(publicToken: string): Promise<{ accessToken: string }> {
    this.record("exchangePublicToken", [publicToken]);
    this.maybeFail("exchangePublicToken");
    // Plaid public tokens work once.
    if (this.usedPublicTokens.has(publicToken)) throw new PlaidError("INVALID_INPUT", "INVALID_PUBLIC_TOKEN");
    this.usedPublicTokens.add(publicToken);
    const accessToken = (`fake-access-token-${++this.tokenCount}`);
    this.liveTokens.add(accessToken);
    return { accessToken };
  }

  async syncPage(accessToken: string, cursor: string | null): Promise<SyncPage> {
    this.record("syncPage", [accessToken, cursor]);
    this.maybeFail("syncPage");
    if (this.itemGone || !this.liveTokens.has(accessToken)) throw ITEM_GONE_ERROR();
    if (this.loginRequiredLeft > 0) {
      this.loginRequiredLeft -= 1;
      throw new PlaidError("ITEM_ERROR", "ITEM_LOGIN_REQUIRED");
    }

    if (cursor === null && this.notReadyLeft > 0) {
      this.notReadyLeft -= 1;
      return { added: [], modified: [], removed: [], accounts: [], nextCursor: "", hasMore: false, status: "NOT_READY" };
    }

    const match = cursor === null ? null : /^r(\d+)p(\d+)$/.exec(cursor);
    if (cursor !== null && !match) throw new PlaidError("INVALID_REQUEST", "INVALID_FIELD");
    const r = match ? Number(match[1]) : 0;
    const p = match ? Number(match[2]) : 0;

    const round = this.rounds[r];
    if (!round) {
      // Nothing new since this cursor.
      return {
        added: [],
        modified: [],
        removed: [],
        accounts: DEFAULT_ACCOUNTS,
        nextCursor: cursor ?? "r0p0",
        hasMore: false,
        status: "HISTORICAL_UPDATE_COMPLETE",
      };
    }

    const entry = round[p];
    if (!entry) throw new PlaidError("INVALID_REQUEST", "INVALID_FIELD");

    if ("fail" in entry) {
      const key = `${r}:${p}`;
      const left = this.pageFailuresLeft.get(key) ?? entry.times ?? 1;
      if (left > 0) {
        this.pageFailuresLeft.set(key, left - 1);
        if (entry.replaceRound) this.rounds = this.rounds.map((x, i) => (i === r ? entry.replaceRound! : x));
        throw entry.fail;
      }
      // Failure used up: serve an empty finished-or-continuing page in its place.
      return this.page({}, r, p, round.length);
    }
    return this.page(entry, r, p, round.length);
  }

  async removeItem(accessToken: string): Promise<void> {
    this.record("removeItem", [accessToken]);
    this.maybeFail("removeItem");
    if (this.itemGone || !this.liveTokens.has(accessToken)) throw ITEM_GONE_ERROR();
    this.liveTokens.delete(accessToken);
  }

  // ---- Internals ----

  private record(method: FakeMethod, args: unknown[]): void {
    this.calls.push({ method, args });
  }

  private maybeFail(method: FakeMethod): void {
    const f = this.failures.get(method);
    if (!f || f.times <= 0) return;
    f.times -= 1;
    throw f.error;
  }

  private page(
    entry: Partial<Pick<SyncPage, "added" | "modified" | "removed" | "accounts" | "status">>,
    r: number,
    p: number,
    length: number,
  ): SyncPage {
    const last = p >= length - 1;
    return {
      added: entry.added ?? [],
      modified: entry.modified ?? [],
      removed: entry.removed ?? [],
      accounts: entry.accounts ?? DEFAULT_ACCOUNTS,
      nextCursor: last ? `r${r + 1}p0` : `r${r}p${p + 1}`,
      hasMore: !last,
      status: entry.status ?? "HISTORICAL_UPDATE_COMPLETE",
    };
  }
}
