#!/usr/bin/env node
// Pulls the Plaid Sandbox user's transactions on the server side, prints a summary of the
// data, and writes a cleaned copy to data/sample-transactions.json.
//
// Run:  node --env-file=.env scripts/plaid-sandbox-explore.mjs
//
// Secrets: PLAID_CLIENT_ID and PLAID_SECRET are read from the environment only. The access
// token lives in memory and is never printed, logged or written. Errors print Plaid's error
// type and code, never the request or the response body.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ENV } = process.env;
// Plaid's public sandbox login for this test user. Not a secret.
const [SANDBOX_USER, SANDBOX_PASS] = ['user_yuppie', 'pass_good'];
const INSTITUTION_ID = 'ins_109508'; // Plaid's sandbox "First Platypus Bank"
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../data/sample-transactions.json');

if (!PLAID_CLIENT_ID || !PLAID_SECRET) fail('PLAID_CLIENT_ID or PLAID_SECRET is missing from the environment.');
if (PLAID_ENV !== 'sandbox') fail('PLAID_ENV must be "sandbox". Stopping so nothing runs against real data.');

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function plaid(path, body) {
  const res = await fetch(`https://sandbox.plaid.com${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...Object.fromEntries([['client_id', PLAID_CLIENT_ID], ['secret', PLAID_SECRET]]), ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    fail(`Plaid ${path} failed: HTTP ${res.status}, ${json.error_type ?? 'unknown type'} / ${json.error_code ?? 'unknown code'}`);
  }
  return json;
}

// Builds a request body from [key, value] pairs.
const pairs = (...kv) => Object.fromEntries(kv);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. Create a sandbox item for the user, then exchange. The token stays in this scope.
const created = await plaid('/sandbox/public_token/create', {
  institution_id: INSTITUTION_ID,
  initial_products: ['transactions'],
  options: pairs(['override_username', SANDBOX_USER], ['override_password', SANDBOX_PASS]),
});
const exchanged = await plaid('/item/public_token/exchange', pairs(['public_token', created.public_token]));
const itemKey = exchanged.access_token;

// 2. Sync. A new item can return nothing until its first pull finishes, so poll a few times.
let added = [];
let accounts = [];
let cursor;
let lastCount = -1;
for (let attempt = 1; attempt <= 10; attempt++) {
  added = [];
  cursor = undefined;
  let more = true;
  while (more) {
    const page = await plaid('/transactions/sync', pairs(['access_token', itemKey], ['cursor', cursor], ['count', 500]));
    added.push(...page.added);
    accounts = page.accounts ?? accounts;
    cursor = page.next_cursor;
    more = page.has_more;
  }
  // The first pull can be partial. Stop only when two polls in a row return the same count.
  if (added.length > 0 && added.length === lastCount) break;
  lastCount = added.length;
  console.log(`Waiting for the full pull (attempt ${attempt}/10, ${added.length} so far)...`);
  await sleep(4000);
}
if (added.length === 0) fail('Plaid returned no transactions after 10 tries.');

// 3. Summary for the owner.
const tally = (items, key) =>
  Object.entries(items.reduce((acc, i) => ((acc[key(i)] = (acc[key(i)] ?? 0) + 1), acc), {})).sort((a, b) => b[1] - a[1]);
const dates = added.map((t) => t.date).sort();

console.log(`\nTransactions: ${added.length}, ${dates[0]} to ${dates.at(-1)}`);
console.log('Accounts:', accounts.map((a) => `${a.type}/${a.subtype} ••${a.mask}`).join(', '));
console.log('Currencies:', tally(added, (t) => t.iso_currency_code ?? t.unofficial_currency_code ?? 'none').map(([k, v]) => `${k} ${v}`).join(', '));
console.log('Pending:', added.filter((t) => t.pending).length);
console.log('Refund-like (negative amount):');
for (const t of added.filter((t) => t.amount < 0)) {
  console.log(`  ${t.date}  ${t.amount}  ${t.merchant_name ?? t.name}  [${t.personal_finance_category?.detailed}]`);
}
console.log('Plaid categories (primary):');
for (const [k, v] of tally(added, (t) => t.personal_finance_category?.primary ?? 'MISSING')) console.log(`  ${v}  ${k}`);
console.log('Plaid categories (detailed):');
for (const [k, v] of tally(added, (t) => t.personal_finance_category?.detailed ?? 'MISSING')) console.log(`  ${v}  ${k}`);
console.log('Payment channels:', tally(added, (t) => t.payment_channel).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('Missing merchant_name:', added.filter((t) => !t.merchant_name).length, 'of', added.length);
console.log('Confidence:', tally(added, (t) => t.personal_finance_category?.confidence_level ?? 'none').map(([k, v]) => `${k} ${v}`).join(', '));
console.log('Pending linked to a posted one (pending_transaction_id):', added.filter((t) => t.pending_transaction_id).length);

// 4. Classify with the owner's rules (docs/plaid-category-rules.md).
// Returns { leftOut: reason } for things that aren't purchases, or { category } where
// category is null for "Needs a category".
// The app's version lives in server/plaid/classify.ts (same rules, different result shape).
// This copy stays because a plain .mjs script can't import TypeScript. Keep the two in step.
const DETAILED_RULES = {
  FOOD_AND_DRINK_FAST_FOOD: 'fast-food',
  FOOD_AND_DRINK_VENDING_MACHINES: 'fast-food',
  GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES: 'clothes',
  GENERAL_MERCHANDISE_ELECTRONICS: 'electronics',
  GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS: 'books',
  ENTERTAINMENT_VIDEO_GAMES: 'games',
  PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS: 'fitness',
  GENERAL_MERCHANDISE_SPORTING_GOODS: 'fitness',
  TRANSPORTATION_GAS: 'gas-and-parking',
  TRANSPORTATION_PARKING: 'gas-and-parking',
  TRANSPORTATION_TOLLS: 'gas-and-parking',
  GENERAL_MERCHANDISE_PET_SUPPLIES: 'pets',
  MEDICAL_VETERINARY_SERVICES: 'pets',
  GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES: 'gifts',
  GOVERNMENT_AND_NON_PROFIT_DONATIONS: 'gifts',
};
function classify(t) {
  const pfc = t.personal_finance_category;
  const p = pfc?.primary;
  const d = pfc?.detailed ?? '';
  const confidence = pfc?.confidence_level;
  if (!p || confidence === 'LOW' || confidence === 'UNKNOWN') return { category: null, why: !p ? 'no category' : `confidence ${confidence}` };
  if (p === 'INCOME') return { leftOut: 'income' };
  if (p === 'TRANSFER_IN' || p === 'TRANSFER_OUT') return { leftOut: 'transfer' };
  if (p === 'LOAN_DISBURSEMENTS' || d.startsWith('LOAN_DISBURSEMENTS_')) return { leftOut: 'loan disbursement' };
  if (d === 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT') return { leftOut: 'credit card payment' };
  if (Object.hasOwn(DETAILED_RULES, d)) return { category: DETAILED_RULES[d] };
  if (d.startsWith('PERSONAL_CARE_')) return { category: 'personal-care' };
  if (d.startsWith('HOME_IMPROVEMENT_')) return { category: 'home-goods' };
  if (p === 'MEDICAL' || p === 'PERSONAL_CARE') return { category: 'health' };
  if (p === 'TRAVEL') return { category: 'travel' };
  if (p === 'GENERAL_SERVICES' || p === 'GOVERNMENT_AND_NON_PROFIT' || p === 'BANK_FEES' || p === 'LOAN_PAYMENTS') return { category: 'everything-else' };
  if (p === 'GENERAL_MERCHANDISE' || p === 'HOME_IMPROVEMENT') return { category: 'shopping' };
  if (d === 'ENTERTAINMENT_TV_AND_MOVIES' || d === 'ENTERTAINMENT_MUSIC_AND_AUDIO') return { category: 'subscriptions' };
  if (p === 'ENTERTAINMENT') return { category: 'going-out' };
  if (p === 'FOOD_AND_DRINK') {
    if (d.endsWith('COFFEE')) return { category: 'coffee' };
    if (d.endsWith('GROCERIES')) return { category: 'groceries' };
    if (d.endsWith('BEER_WINE_AND_LIQUOR')) return { category: 'going-out' }; // my guess, not the owner's
    return { category: 'dining' };
  }
  if (p === 'RENT_AND_UTILITIES') return { category: d.endsWith('RENT') ? 'housing' : 'utilities' };
  if (p === 'TRANSPORTATION') return { category: d.endsWith('TAXIS_AND_RIDE_SHARES') || d.endsWith('BIKES_AND_SCOOTERS') ? 'rides' : 'transit' };
  return { category: null, why: `unmapped ${p}` };
}

// Bank-style names can carry apartment, account or dock numbers. Drop any token with 4+ digits.
const scrub = (name) =>
  name
    .split(/\s+/)
    .filter((w) => !/\d{4,}/.test(w) && !/^(ACCT|\*)$/i.test(w))
    .join(' ')
    .trim();

// Names that read badly on a card. Street and city names come out.
const NAME_FIXES = {
  'Rent ACH': 'Rent',
  'NYCDEP WATER/SWR': 'Water & Sewer',
  'CITI BIKE DOCK QUEENS': 'Citi Bike',
  'CITI BIKE TRIP': 'Citi Bike',
  'CARD DR DEAD RABBIT BAR WATER ST MANHATTAN': 'Dead Rabbit',
  'Card Dig Inn': 'Dig Inn',
  'TBSP CAFE': 'TBSP Cafe',
  'WEST ELM FURNISHINGS': 'West Elm',
  'Parking Meter Nyc': 'Parking Meter',
  'DONATION *RED CROSS': 'Red Cross',
  'STARZ PLAY': 'Starz Play',
  'NYU BOOKSTORE': 'NYU Bookstore',
  'Soho House Nyc': 'Soho House',
  'ELECTRONICS B&H PHOTO': 'B&H Photo',
  'ELECTRICITY PSEG LONG ISLAND': 'PSEG',
  'BROADWAY 5th AVE TC': 'Broadway',
  'Of Modern Art': 'Museum of Modern Art'
};

// Keep only the last two digits of the account number.
const maskById = Object.fromEntries(accounts.map((a) => [a.account_id, a.mask.slice(-2)]));
const sorted = [...added].sort((a, b) => b.date.localeCompare(a.date));
const leftOutCounts = {};
const needsWhy = {};
const purchases = [];
for (const t of sorted) {
  const c = classify(t);
  if (c.leftOut) {
    leftOutCounts[c.leftOut] = (leftOutCounts[c.leftOut] ?? 0) + 1;
    continue;
  }
  if (c.category === null) needsWhy[c.why] = (needsWhy[c.why] ?? 0) + 1;
  purchases.push({
    id: `s${purchases.length + 1}`,
    store: NAME_FIXES[scrub(t.merchant_name ?? t.name)] ?? scrub(t.merchant_name ?? t.name),
    category: c.category,
    plaidCategory: t.personal_finance_category?.detailed ?? null,
    amount: t.amount,
    date: t.date,
    status: t.pending ? 'pending' : 'posted',
    accountMask: maskById[t.account_id] ?? null,
  });
}

console.log('\nLeft out as not purchases:', JSON.stringify(leftOutCounts));
console.log('Needs a category, and why:', JSON.stringify(needsWhy));
console.log('Kept as purchases:', purchases.length);
console.log('Our categories:');
for (const [k, v] of tally(purchases, (p) => p.category ?? 'needs-a-category')) console.log(`  ${v}  ${k}`);
console.log('Refunds kept (negative amount, not left out):', purchases.filter((p) => p.amount < 0).length);
console.log('Pending kept:', purchases.filter((p) => p.status === 'pending').length);
console.log('Names with 4+ digits in a row (check before saving):', purchases.filter((p) => /\d{4,}/.test(p.store)).map((p) => p.store).join(' | ') || 'none');
console.log('Fields Plaid sends that the design has no place for:', ['payment_channel', 'authorized_date', 'location', 'counterparties', 'logo_url', 'website', 'transaction_code', 'check_number'].filter((f) => added.some((t) => t[f] && (!Array.isArray(t[f]) || t[f].length) && (typeof t[f] !== 'object' || Object.values(t[f]).some(Boolean)))).join(', ') || 'none');

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    {
      about: 'Cleaned copy of Plaid Sandbox transactions for the test user. Positive amounts are money spent, negative are refunds or money in. No Plaid ids, tokens, account ids or locations. Dates are as returned on the day it was pulled.',
      leftOutCounts,
      source: { provider: 'plaid-sandbox', user: SANDBOX_USER, institution: 'First Platypus Bank' },
      today: new Date().toISOString().slice(0, 10), // the date the app treats as today when it loads this file
      accounts: accounts.map((a) => ({ name: a.name, type: a.type, subtype: a.subtype, mask: a.mask.slice(-2) })),
      purchases,
    },
    null,
    2,
  ) + '\n',
);
console.log(`\nWrote ${purchases.length} purchases to ${OUT}`);
