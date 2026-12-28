# Handoffs between specs

Things found while writing one spec that belong to another. Each spec picks up its rows when it is written, and marks them done. Nothing here is a requirement until it is in a spec.

| # | Item | Found in | Belongs to | Status |
|---|---|---|---|---|
| 1 | Start over clears the intro-finished flag but keeps the pause choice | Welcome R8.6 | Connect with Plaid (screen 3.8) | Open |
| 2 | Plaid link token and public token are used once and never stored or logged | Foundations R3 (moved out) | Connect with Plaid | Open |
| 3 | Plaid category mapping, and leaving out income, transfers and card payments | Foundations open question 1 | Connect with Plaid | Open |
| 4 | Start over on request (delete session, remove the connection at Plaid) | Foundations open question 3 | Connect with Plaid | Open |
| 5 | The list of cases the Plaid stand-ins must play | Foundations R8 (moved out) | Connect with Plaid | Open |
| 6 | "Needs a fresh login" connection state (screen 3.7), with a way to reopen Plaid's window for the same connection | Review of new screens | Foundations (state and API) and Connect with Plaid (screen) | Open |
| 7 | Purchases that reach back across several months | Later reviews notes | Foundations (data) and Later reviews | Later reviews part picked up: Reviews Requirements 11 and 12. The Foundations data part is open |
| 8 | Plaid's window is never restyled, and the app never asks for a bank login | Steering | Connect with Plaid | Open |
| 9 | The "Disconnect anytime" claim on screen 3.1 needs screen 3.8 to work first | `screens.md` 3.1 | Connect with Plaid | Open |
| 10 | Totals add up, and anything left out is listed under the total with the reason. Recheck against the new designs: "needs a category" is now out of scope | Design-system split of Data rules | Dashboard | Open |
| 11 | Pending purchases never count in a total | Design-system split | Dashboard and Reviews | Reviews part picked up: Reviews Requirement 13.10. The Dashboard part is open |
| 12 | Refunds are never put up for review | Design-system split | First review and Later reviews | Picked up: Reviews Requirements 3 and 11 |
| 13 | Stats show from the first rating. Check whether "From N ratings" still appears | Design-system split | Dashboard | Open |
| 14 | The worth-it rate is by amount, and left-out purchases count in neither | Design-system split | Dashboard | Open |
| 15 | The client date decides "last week" (B10) | Archived adversarial-review-fixes 2.18 | Reviews and Foundations (`/api` date) | Picked up: Reviews Requirement 2.15 (last week is counted from the `today` in `/api/purchases`) |
| 16 | What each swipe, button and key does in a review | Design-system R9 | First review and Later reviews | Picked up: Reviews Requirements 5, 6 and 8 |
| 17 | Spoken position for screens with steps | Welcome open question 4 | Design-system R5.6 | Done |
| 18 | Remove `Screen03.tsx` and the old four-screen words | Welcome open question 5 | Welcome tasks | Open |
| 19 | Update the old numbers in `docs/epics.md`, `docs/requirements.md`, `docs/plaid-categories-not-in-app.md` and `README.md`, or retire them | Renumbering | After the journey specs | Open |
| 20 | Deprecated tokens `--raise-counter`, `--gloss-edge`, `--raise-picked`: they stay in `tokens.css` marked "not used now" and checks ignore them. In the design-system tasks, add a cleanup step: move `dashboard.css` (line 65), `ui.css` (line 44) and `setup-screen06.css` (line 63) off them, then delete the tokens. The retired screen pages that reference them will lose those shadows | Design-system open question 6 | Design-system design and tasks (build) | Open |
| 21 | Build the review card and the 92px rating buttons to design-system R10.3 and R10.4, with a conformance test. The live ones differ in size and look | Design-system design, "Who builds each shared part" | First review | Superseded: the design system now builds every part on the reference pages (design-system R10). The journey spec only assembles the screen and wires data |
| 22 | Build the banner (72px), switch (46px), All transactions card (132px, not a button and no arrow in this version), money cards, ring, white card, detail rows, empty list and purchase row to design-system R10, each with a conformance test. None exists in the live code except the purchase row, because the dashboard is a gauge today | Same | Dashboard | Superseded: the design system now builds every part on the reference pages (design-system R10). The journey spec only assembles the screen and wires data |
| 23 | Build the choice tile to design-system R10.6 with a conformance test | Same | Onboarding | Superseded: the design system now builds every part on the reference pages (design-system R10). The journey spec only assembles the screen and wires data |
| 24 | Build the quiet pills (Skip, Done, Leave out) and the large secondary button to design-system R6, with tests (the values section shows no "Update my values" button, design-system R10.21) | Same | Welcome, First review, Later reviews, Dashboard | Superseded: the design system now builds every part on the reference pages (design-system R10). The journey spec only assembles the screen and wires data |
| 25 | Replace each step tag with the `ProgressBar` or plain text: "Step N of 3" on three setup screens, "N picked" on 2.2, "N of M" on the review screen, "5 of 5" on the nice job screen | Design-system R5.3 and design | Onboarding, Connect with Plaid, First review | Onboarding part picked up: task 5.2 (2.1 and 2.2). Reviews part picked up: Reviews Requirements 1, 4 and 10, tasks 5, 6 and 7 (the 4.1 words, "N of M" on the review screen, and the nice job screen). The rest is open |
| 26 | Show refunds with a plus sign and pending purchases in gray (design-system R12.4 and R12.5). No screen shows either in this version, because the All transactions list is out of scope | Design-system audit | A later release | Open |
| 27 | Owner go-ahead to edit `design-reference/motion.css` and `helpers.js` (button hover and pressed colors, one shadow, the sheen, a default ink) | Design-system tasks 3.6 | Owner | Done: approved |
| 28 | Remove the five retired keyframes from `design-reference/motion.css` (the owner agreed). Do it with the design-system task 3.6 edits to the same file if both happen close together | Welcome design item 3 | Welcome task 7 | Open |
| 29 | Rename setup id `"05"` to `"2.1"` (and `"06"` to `"2.2"`), and update the one `navigate("05")` call in `IntroScene.tsx` | Welcome design item 4 | Onboarding tasks | Picked up: Onboarding task 3.1. Note the order also swaps: the old 05 was values, the new 2.1 is spending types |
| 30 | Map Plaid's categories to the 11 new spending types (table in `screens.md` 2.1), and give the sample data some of them. Onboarding only adds the ids, names, tokens, icons and shapes | Onboarding Requirement 8.5 | Connect with Plaid and Foundations | Open |
| 31 | Change Foundations Requirement 9.2.2: an unfinished onboarding now starts the experience over at 1.1 (picks and intro flag cleared, pause kept) instead of reopening the first unfinished Onboarding screen | Onboarding R10.6 | Foundations | Done for the Foundations wording (Foundations R9.2.2). Onboarding task 3.2 changes the code |
| 32 | Hide the Settings sheet rows that open spending types and values for editing, until Onboarding R6 (benched) comes back | Onboarding R6 benched | Dashboard | To be picked up by Onboarding task 5.4, which removes the edit wiring in `App.tsx` and hides the two rows |
| 33 | Reviews Requirement 1.4 (4.1 shows for at least 2.5 seconds for both Sources): change Connect with Plaid Requirement 4.5 from 1.5 seconds to 2.5 seconds | Reviews suggested item 3 | Connect with Plaid | Open: the owner confirmed it |
