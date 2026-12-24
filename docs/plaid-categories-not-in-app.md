# Plaid categories the app didn't have

Source: Plaid's personal finance category list (https://plaid.com/documents/transactions-personal-finance-category-taxonomy.csv), 16 primary categories and 104 detailed ones. Compared against the app's first ten categories: Dining out, Shopping, Going out, Rides, Coffee, Subscriptions, Housing, Groceries, Utilities, Transit.

This started as a list of gaps. The owner has since decided where each one goes. The decisions are in `docs/plaid-category-rules.md`, which is the source of truth, and are coded in `scripts/plaid-sandbox-explore.mjs` (`classify`). The app now has 13 categories: the ten above plus Health, Travel and Everything else.

This is the full list from Plaid's documentation. The sandbox pull for `user_yuppie` uses only some of it.

## Primary categories that had no home

| Plaid primary | Detailed categories | Decision |
|---|---|---|
| INCOME | Dividends, Interest earned, Retirement pension, Tax refund, Unemployment, Wages, Other income | Left out of the app and every total. Money in, not spending |
| TRANSFER_IN | Cash advances and loans, Deposit, Investment and retirement funds, Savings, Account transfer, Other transfer in | Left out of the app and every total |
| TRANSFER_OUT | Investment and retirement funds, Savings, Withdrawal, Account transfer, Other transfer out | Left out of the app and every total |
| LOAN_PAYMENTS | Car payment, Credit card payment, Personal loan payment, Mortgage payment, Student loan payment, Other payment | Credit card payments are left out, because they double count purchases already on the card. The rest go to Everything else |
| BANK_FEES | ATM fees, Foreign transaction fees, Insufficient funds, Interest charge, Overdraft fees, Other bank fees | Everything else |
| HOME_IMPROVEMENT | Furniture, Hardware, Repair and maintenance, Security, Other home improvement | Shopping |
| MEDICAL | Dental care, Eye care, Nursing care, Pharmacies and supplements, Primary care, Veterinary services, Other medical | Health (new) |
| PERSONAL_CARE | Gyms and fitness centers, Hair and beauty, Laundry and dry cleaning, Other personal care | Health (new) |
| GENERAL_SERVICES | Accounting and financial planning, Automotive, Childcare, Consulting and legal, Education, Insurance, Postage and shipping, Storage, Other general services | Everything else |
| GOVERNMENT_AND_NON_PROFIT | Donations, Government departments and agencies, Tax payment, Other government and non-profit | Everything else |
| TRAVEL | Flights, Lodging, Rental cars, Other travel | Travel (new) |

Everything else is not discretionary unless the person picks it.

## Partly covered

| Plaid primary | Detailed categories | Decision |
|---|---|---|
| TRANSPORTATION | Bikes and scooters | Rides |
| TRANSPORTATION | Gas, Parking, Tolls, Other transportation | Transit |
| ENTERTAINMENT | TV and movies, Music and audio | Subscriptions. A guess, and people can change it. Plaid has no "subscription" category |
| ENTERTAINMENT | Casinos and gambling, Sporting events, amusement parks and museums, Video games, Other entertainment | Going out |

## Covered from the start

- **Dining out:** Restaurant, Fast food, Vending machines, Other food and drink.
- **Coffee:** Coffee.
- **Groceries:** Groceries.
- **Going out:** Beer, wine and liquor (assumed by Kiro, not decided).
- **Shopping:** the 14 General merchandise categories. Superstores such as Target sell groceries too, so some will be categorized wrong, and people can fix them.
- **Housing:** Rent.
- **Utilities:** the other six Rent and utilities categories.
- **Rides:** Taxis and ride shares.
- **Transit:** Public transit.

## What this affects in the design

- **Income, transfers and credit card payments aren't purchases.** They are left out of the app and every total. This keeps the sum on the Data rules: discretionary + not on your list + needs a category - refunds = everything.
- **Low-confidence or missing categories** show as Needs a category, and the person is asked once.
- **Discretionary until setup is built:** Dining out, Shopping, Going out, Rides, Coffee and Subscriptions. Setup will let people choose.
- **Category colors and shapes:** the design has a color for each of the 13 categories and one for none. `CATEGORY_SHAPES` in `helpers.js` has six named shapes plus one shared `other` shape. Health, Travel and Everything else use `other`. Each added category still needs a text-contrast check.
- **Custom categories** are not in the first version.
