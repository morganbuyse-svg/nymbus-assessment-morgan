# Connect with Plaid: details for the spec

This is reference for writing the spec, not the spec itself. It covers screens 3.1 to 3.8. It was written on December 27 from the final designs, the code on the `design-system` branch and Plaid's own docs. Lines marked **Suggested** are not decided. Ask the owner about those.

If this file disagrees with an approved spec or `.kiro/steering/`, follow those and point out the conflict.

## 1. Read these

- `design-reference/screens.md`, section 3 (words, buttons, when each screen shows), and the type table under 2.1 (Plaid mapping)
- `design-reference/screens/3.*.html` and `.png` (looks)
- `design-reference/animations.md`: the 3.1 and 3.7 rows
- `.kiro/specs/foundations/requirements.md`. Sessions, secrets, masking and stable ids are settled there. Link to them, don't repeat them.
- `.kiro/specs/handoffs.md`. This spec picks up rows 1 to 6, 8, 9, the 3.1 part of 25, and 30. Row 31 only changes the wording in Foundations.
- `.kiro/specs-archive/getting-started/requirements.md`, Requirements 8 to 14. These are the old, detailed rules, and most still hold.

## 2. Already built and working: keep it

The owner has connected Plaid's test bank with this code. Plan tasks only for what is different.

| Part | File |
|---|---|
| Plaid calls (Sandbox only, no SDK) | `server/plaid/api.ts` |
| Reads every page of a sync before using any of it, and restarts if the data changes midway | `server/plaid/sync.ts` |
| Routes: `/api/config`, `/api/source/sample`, `/api/plaid/link-token`, `/api/plaid/exchange`, `/api/import/check`, `/api/purchases`, `/api/start-over` | `server/app.ts` |
| Sessions, cookie, limits, 24-hour cleanup, removing the bank connection | `server/session.ts` |
| Stable purchase ids, and no duplicates after a retry | `server/ledger.ts` |
| Plaid's window. It loads only after "Choose my bank", and a double tap opens one window | `src/plaid/launcher.ts` |
| Which problem screen shows, and what "Try again" does | `src/setup/importMachine.ts`, `importRunner.ts` |
| Words and buttons for 3.2 to 3.6 | `src/setup/problems.ts` |
| What happens when the server forgets the visitor | `src/setup/noSource.ts` |
| Fake Plaid and fake window for tests | `tests/support/fakePlaid.ts`, `fakeLauncher.ts` |

Timings already in the code: check for purchases every 3 seconds, show 3.4 after 30 seconds of waiting, show sample loading for at least 1.5 seconds, and give up on our server after 15 seconds.

## 3. What changes, screen by screen

New numbers in the code: `07` becomes `3.1`, `20` is `3.2`, `21` is `3.3`, `22` is `3.4`, `25` is `3.5`, `26` is `3.6`, and `19` is `3.8`. Leave `08` and `09` (4.1 and 4.2) to the Reviews spec.

| Screen | What is different from the app today |
|---|---|
| 3.1 | The "Step 3 of 3" tag becomes the shared `ProgressBar`. New supporting text. The third point is "Disconnect anytime", not "Yours to delete". New picture: a blue bank with four cards streaming out once. The heading now sits above the picture. Back goes to 2.2, and its spoken label is "Back to step 2". |
| 3.2, 3.3, 3.4 | New drawings on `light-purple`. "Try sample data" is an outlined **secondary** button in the pictures, but the app shows an underlined link. 3.4 has no Back button. |
| 3.5 | New drawing. "Try sample data" is the underlined tertiary button here, because "Connect a different bank" is the secondary one. |
| 3.6 | No page or picture. Use 3.3's drawing and the same layout. Only "Try again". |
| 3.7 | New. See part 4. The shared `FreshLoginCard` exists, but nothing uses it yet. |
| 3.8 | New shredder picture. Use the shared `Sheet`, and extend it if it can't hold the picture. It opens over the dashboard. Ignore the bank page behind the sheet in the picture, which is a retired screen. |

Two states on 3.1 have no picture, and must stay:

- **No Plaid keys on this copy:** "Choose my bank" shows "Bank connection isn't set up in this copy of the app. Try sample data to look around." Focus moves to "Try sample data".
- **The server restarted or the session ended:** the normal connect screen shows, with no notice. Picks are kept. Connecting again, or choosing sample data, clears the old ratings and starts the first review over. See question 3.

## 4. New work: the bank needs a fresh login (3.7)

**Why it can't work today:** the app only talks to Plaid during the first import. After that, nothing would notice that the bank wants a new login.

**What Plaid does**

- When a bank wants a new login, `/transactions/sync` fails with the error code `ITEM_LOGIN_REQUIRED`.
- The fix is Plaid's "update mode". The server makes a link token from the **existing** access token, and leaves `products` out.
- After people log in, the access token stays the same. **Do not exchange a public token this time.** Today, every success goes to `/api/plaid/exchange`, so this needs its own path.
- Because the connection is the same, purchases keep their ids and ratings stay attached. That makes "Your ratings are safe" true.

**What the app needs**

1. A way for the server to say the connection needs a login. It sends a fixed code only, never Plaid's error.
2. A check when the dashboard opens (question 2).
3. A server route that makes the update link token for this visitor's own connection. The access token never goes to the browser, and the browser never says which connection it means.
4. On success: check for purchases again, then remove the card.
5. If people close the window or it fails: keep the card, keep everything else working, and don't show 3.2 or 3.3, which say nothing was imported.
6. A double tap opens one window, as it does on 3.1.

If this error comes during the **first** import, show 3.3. "Try again" there starts a new connection.

**Testing it:** use the fake Plaid. It's hard to see in the live app. Plaid's test banks only ask for a new login after 30 days, or when `/sandbox/item/reset_login` is called with the access token, and that token never leaves server memory. Don't add a public route just to trigger it.

## 5. Categories: from 13 to 24

Onboarding adds the 11 new types to the app's list. This spec sorts Plaid's purchases into them. Until then, picking a new type matches nothing.

| App id | Plaid detailed category |
|---|---|
| `fast-food` | `FOOD_AND_DRINK_FAST_FOOD`, `FOOD_AND_DRINK_VENDING_MACHINES` |
| `clothes` | `GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES` |
| `electronics` | `GENERAL_MERCHANDISE_ELECTRONICS` |
| `books` | `GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS` |
| `games` | `ENTERTAINMENT_VIDEO_GAMES` |
| `fitness` | `PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS`, `GENERAL_MERCHANDISE_SPORTING_GOODS` |
| `gas-and-parking` | `TRANSPORTATION_GAS`, `TRANSPORTATION_PARKING`, `TRANSPORTATION_TOLLS` |
| `personal-care` | Every other `PERSONAL_CARE_*` |
| `home-goods` | Every `HOME_IMPROVEMENT_*` |
| `pets` | `GENERAL_MERCHANDISE_PET_SUPPLIES`, `MEDICAL_VETERINARY_SERVICES` |
| `gifts` | `GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES`, `GOVERNMENT_AND_NON_PROFIT_DONATIONS` |

Everything else keeps today's rule in `docs/plaid-category-rules.md`. Income, transfers and credit card payments stay out. Low confidence still means no category, and is checked first.

**Change these together,** or purchases lose their category at the masking gate:

- `server/plaid/classify.ts`, and its copy in `scripts/plaid-sandbox-explore.mjs`
- `shared/categories.ts`, the list the masking gate allows (Onboarding may have done this)
- `data/sample-transactions.json`. Each row already keeps its `plaidCategory`, so work out `category` again from that. Leave the 14 rows with no category empty. After the change, every new type except Games has at least one sample purchase. Don't invent one for Games.
- `docs/plaid-category-rules.md`, plus tests with one example for every row above

**Plaid's newer category list (v2):** Plaid accounts enabled for Transactions on or after December 3, 2025 get only v2. The names above are the same in both lists. v2 adds a new group, `LOAN_DISBURSEMENTS_*`, which is money coming in. Today's code would show it as a purchase with no category. **Suggested:** leave it out, like income and transfers.

## 6. Delete my data (3.8)

- Opens from "Start over" in Settings.
- The order matters: end the connection at Plaid, delete the server session, clear the browser, then show 1.1.
- If Plaid says the connection is already gone, carry on.
- If the server step fails, stay on 3.8 and say: "We couldn't delete everything. Your data is still here, and nothing was lost. Try again."
- If only the browser step fails, say: "We removed your bank connection, but couldn't clear this device. Try again."
- While it runs, the button shows it's loading, and a second tap does nothing.
- **Change needed:** keep the pause choice (Welcome R8.6, handoffs row 1). Today `clearDeviceData` in `Screen19.tsx` removes it with everything else.
- 3.1 says "Disconnect anytime", so 3.8 has to work before that text ships.

## 7. Every case to cover

| What happens | What people see |
|---|---|
| Plaid's window is closed, with no error | 3.2 |
| Plaid or the bank reports an error, the window can't load, or the link token or exchange fails | 3.3 |
| The bank is connected, but purchases aren't ready after 30 seconds | 3.4. "Try again" checks again, with no new login |
| Connected, but nothing in the last 7 days | 3.5 |
| Our server is slow, fails or sends something unreadable | 3.6. "Try again" repeats the step that failed |
| The bank wants a new login later on | The 3.7 card on the dashboard |
| No Plaid keys | The notice on 3.1 |
| The server restarted, or 24 idle hours passed | Bank: the normal 3.1, picks kept, and the first review starts over once they connect again. Sample data: set it again, silently |
| "Connect a different bank" | The new connection replaces the old one, which is removed at Plaid |
| "Try sample data" after connecting | The bank connection ends first, then sample purchases load |
| A pending purchase posts with a new Plaid id | Same purchase, same rating |
| Delete is tapped while a connection is finishing | The late result is dropped, and that connection is removed at Plaid |

"The last 7 days" uses the person's local date, not the server's. Pending purchases and refunds don't count.

**Add to the fake Plaid:** the bank needs a login, the login is fixed, the update window is closed early, each new category, and a `LOAN_DISBURSEMENTS` row. Everything else in the table is already there.

## 8. Privacy and security: never change these

- Keys, secrets and access tokens stay on the server. They never go in the browser, logs, the repo or a chat.
- The link token and public token pass through the browser once, only because Plaid needs it. Never save or log them. A public token works once and expires after 30 minutes.
- Only Plaid Sandbox. Only the Transactions product, which is read-only.
- Never ask for a bank login in our own screens, and never restyle Plaid's window.
- Never show Plaid's error text or code.
- Never open or print `.env`. Tests run with no keys and make no calls to Plaid.

Two files are out of date:

- `.env.example` is missing `TRUST_PROXY` and `HOSTED`, which Foundations R3.2 asks for.
- The Hosting part of `.kiro/steering/architecture.md` says the demo is sample data only. The hosted link will offer the test bank too.

## 9. Visual parity

- Each screen matches its page in `design-reference/screens`: layout, spacing, sizes, colors, type, icons, pictures and words.
- Matching is part of the first build, not a later pass.
- Before a screen counts as done, open the app and its reference page side by side at 390 x 844, and list anything that's different. Fix it, or ask the owner.
- Check the other states too, such as pressed, loading, error and reduced motion.
- Match 3.6 to the other problem screens.
- Add 3.1 to 3.5 to `npm run visual`. For 3.8, compare only the sheet. For 3.7, compare only the card, because the Dashboard spec builds the rest of that page.

## 10. Components and tokens

- Use the shared components in `src/ui` first: `ProgressBar`, `MenuRow`, `IconButton`, `PrimaryButton`, `SecondaryButton`, `TertiaryButton`, `Sheet`, `FreshLoginCard`. Their designs are in `design-reference/system`.
- If one doesn't match the design system, fix the shared one. Don't make a copy for one screen.
- If something new is needed, build it as a shared component and tell the owner.
- Every color, size, space, corner, shadow and animation comes from `tokens.css`. If a value is missing, ask before adding it.
- The 20px side margins are set once. Screens don't add their own on top. On 3.2 to 3.6 the picture reaches both edges.
- **Ask early:** the drawings use shades with no token, such as `#8FC4FF`, `#7DB6F7`, `#FA935B`, `#EC6420`, `#C2E04A` and `#E3F87E`. List them all in one question.
- `src/design-system/checks/noLiterals.test.ts` catches raw values. Make sure it covers every file this spec adds.
- In `layout.test.tsx`, 3.1's old picture height is on the exceptions list. Remove it when 3.1 is rebuilt.

## 11. Questions for the owner

1. **Do account numbers show the last two digits or the last four?** The pictures, the steering files, Foundations and the masking gate all use two, such as ••42. **Suggested:** keep two.
2. **How does the app find out the bank needs a login?** **Suggested:** check once in the background each time the dashboard opens with a bank connected. The dashboard shows straight away and doesn't wait.
3. **What should the notice say after the server restarts?** Today it says "Your picks and ratings are safe." After a restart people connect again, Plaid sends new ids, and old ratings no longer match any purchase. **Decided by the owner after the walkthrough:** no notice. The normal screen shows, and connecting again starts the first review over.
4. **How far back should purchases go?** Plaid sends 90 days unless asked for more, up to 730, and it can't be changed after connecting. **Suggested:** keep 90. It covers about three months for later reviews, the same as the sample data.
5. **Should `LOAN_DISBURSEMENTS` be left out?** **Suggested:** yes (part 5).

## 12. Done when

- Tests cover every row in part 7, with the fake Plaid and no keys.
- Two visitors can't see, change or delete each other's data.
- The visual check passes for 3.1 to 3.5, the 3.7 card and the 3.8 sheet.
- The owner has connected the test bank: First Platypus Bank, `user_yuppie`, `pass_good`. These are Plaid's public test values, not secrets.
- The owner has seen 3.3. To trigger it, log in to First Platypus Bank as `user_good` with the password `error_ITEM_LOCKED`, then close the window.

## Plaid's docs, checked December 27, 2026

- Update mode: https://plaid.com/docs/link/update-mode/
- Transactions, including sync and `days_requested`: https://plaid.com/docs/api/products/transactions/
- Sandbox, including the 30-day login reset: https://plaid.com/docs/sandbox/
- Test logins and error passwords: https://plaid.com/docs/sandbox/test-credentials/
- Newer categories: https://plaid.com/docs/transactions/pfc-migration/
- Full category list: https://plaid.com/documents/pfc-taxonomy-all.csv
