# Plaid categories the app doesn't have

Source: Plaid's personal finance category list (https://plaid.com/documents/transactions-personal-finance-category-taxonomy.csv), 16 primary categories and 104 detailed ones. Compared against the app's ten categories: Dining out, Shopping, Going out, Rides, Coffee, Subscriptions, Housing, Groceries, Utilities, Transit.

This is the full list from Plaid's documentation, not yet from the sandbox pull. Once the pull runs, the sandbox summary will show which of these `user_yuppie` actually uses.

Group names in the right column are only a first guess. Nothing here is decided, and none of it is in the reference design yet.

## No category in the app (11 primary categories, 63 detailed)

| Plaid primary | Detailed categories | Note |
|---|---|---|
| INCOME | Dividends, Interest earned, Retirement pension, Tax refund, Unemployment, Wages, Other income | Money in, not spending |
| TRANSFER_IN | Cash advances and loans, Deposit, Investment and retirement funds, Savings, Account transfer, Other transfer in | Money in, not spending |
| TRANSFER_OUT | Investment and retirement funds, Savings, Withdrawal, Account transfer, Other transfer out | Moving money, not spending |
| LOAN_PAYMENTS | Car payment, Credit card payment, Personal loan payment, Mortgage payment, Student loan payment, Other payment | Debt repayment. Credit card payments double count the purchases already on the card |
| BANK_FEES | ATM fees, Foreign transaction fees, Insufficient funds, Interest charge, Overdraft fees, Other bank fees | |
| HOME_IMPROVEMENT | Furniture, Hardware, Repair and maintenance, Security, Other home improvement | Close to Housing or Shopping |
| MEDICAL | Dental care, Eye care, Nursing care, Pharmacies and supplements, Primary care, Veterinary services, Other medical | Matches the value "Health" |
| PERSONAL_CARE | Gyms and fitness centers, Hair and beauty, Laundry and dry cleaning, Other personal care | |
| GENERAL_SERVICES | Accounting and financial planning, Automotive, Childcare, Consulting and legal, Education, Insurance, Postage and shipping, Storage, Other general services | Education matches the value "Learning" |
| GOVERNMENT_AND_NON_PROFIT | Donations, Government departments and agencies, Tax payment, Other government and non-profit | Donations match the value "Giving" |
| TRAVEL | Flights, Lodging, Rental cars, Other travel | Matches the value "Travel" |

## Partly covered, with an unclear fit (11 detailed)

| Plaid primary | Detailed categories | Why it's unclear |
|---|---|---|
| TRANSPORTATION | Bikes and scooters, Gas, Parking, Tolls, Other transportation | The app has Rides (taxis, ride shares) and Transit (public transit) only |
| ENTERTAINMENT | Casinos and gambling, Music and audio, Sporting events, amusement parks and museums, TV and movies, Video games, Other entertainment | Could be Going out or Subscriptions. Plaid has no "subscription" category, so Subscriptions needs another source such as Plaid's recurring transactions |

## Covered

- **Dining out:** Restaurant, Fast food, Vending machines, Other food and drink.
- **Coffee:** Coffee.
- **Groceries:** Groceries.
- **Going out:** Beer, wine and liquor. Part of Entertainment (see above).
- **Shopping:** the 14 General merchandise categories. Superstores such as Target sell groceries too, so some will be categorized wrong, and people can fix them.
- **Housing:** Rent.
- **Utilities:** the other six Rent and utilities categories.
- **Rides:** Taxis and ride shares.
- **Transit:** Public transit.

## What this affects in the design

- **Income, transfers, loan payments and bank fees aren't purchases.** The Data rules say discretionary + not on your list + needs a category - refunds = everything. These have no place in that sum. They need a decision: hide them, or list them under "Not in the total above" with a reason.
- **Screen 06 offers ten categories.** The design's Home, Good food, Getting around, Health, Entertainment, Technology, Travel, Style, Learning, Friends and family, Giving and Savings values (screen 05) already suggest areas the ten spending categories don't cover.
- **Category colors and shapes:** the design has eleven category colors (ten categories and one for none). `CATEGORY_SHAPES` in `helpers.js` has six named shapes plus one shared `other` shape. Each added category needs a color, a shape and a text-contrast check.
